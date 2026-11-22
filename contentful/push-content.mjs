#!/usr/bin/env node
/*
 * Upload + publish assets, then upsert + publish entries from content/build/.
 * Re-runnable: published assets are skipped; entries whose fields are unchanged
 * and already published are skipped.
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { cma, upsert, publish, SPACE_ID } from './cma.mjs';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const BUILD = path.join(ROOT, 'content/build');
const ASSET_DIR = path.join(ROOT, 'content/assets');
const MAX_BYTES = 2_000_000; // shrink anything bigger before upload
const CONCURRENCY = 3;
const sleep = (ms) => new Promise((r) => { setTimeout(r, ms); });

async function pool(items, fn, n = CONCURRENCY) {
  let i = 0;
  await Promise.all(Array.from({ length: n }, async () => {
    while (i < items.length) { const item = items[i]; i += 1; await fn(item); }
  }));
}

function prepareFile(file) {
  const src = path.join(ASSET_DIR, file);
  if (fs.statSync(src).size <= MAX_BYTES || !/\.(jpe?g|png)$/i.test(file)) return { file: src, name: file };
  // macOS sips: cap the long edge at 2400px; big PNG photos become JPEG
  const isPng = /\.png$/i.test(file);
  const name = isPng ? file.replace(/\.png$/i, '.jpg') : file;
  const out = path.join(os.tmpdir(), `ctf-${name}`);
  execFileSync('sips', ['-Z', '2400', ...(isPng ? ['-s', 'format', 'jpeg', '-s', 'formatOptions', '80'] : []), src, '--out', out], { stdio: 'ignore' });
  return { file: out, name, converted: isPng };
}

// ---- assets ----
const assets = JSON.parse(fs.readFileSync(path.join(BUILD, 'assets.json'), 'utf8'));
let uploaded = 0;
await pool(assets, async (a) => {
  const cur = await cma('GET', `/assets/${a.id}`);
  if (cur?.sys.publishedVersion && cur.fields.file) return;
  const { file, name, converted } = prepareFile(a.file);
  const up = await cma('POST', `https://upload.contentful.com/spaces/${SPACE_ID}/uploads`, {
    raw: true, body: fs.readFileSync(file), headers: { 'Content-Type': 'application/octet-stream' },
  });
  const saved = await upsert('assets', a.id, {
    fields: {
      title: { 'en-US': a.title },
      description: { 'en-US': a.description },
      file: {
        'en-US': {
          contentType: converted ? 'image/jpeg' : a.contentType,
          fileName: name,
          uploadFrom: { sys: { type: 'Link', linkType: 'Upload', id: up.sys.id } },
        },
      },
    },
  });
  await cma('PUT', `/assets/${a.id}/files/en-US/process`, { headers: { 'X-Contentful-Version': saved.sys.version } });
  let processed;
  for (let t = 0; t < 30; t += 1) {
    await sleep(1000);
    processed = await cma('GET', `/assets/${a.id}`);
    if (processed.fields.file?.['en-US']?.url) break;
  }
  if (!processed.fields.file?.['en-US']?.url) throw new Error(`asset ${a.id} (${a.file}) never finished processing`);
  await publish('assets', processed);
  uploaded += 1;
  if (uploaded % 20 === 0) console.log(`  assets uploaded: ${uploaded}`);
});
console.log(`assets: ${uploaded} uploaded, ${assets.length - uploaded} already published`);

// ---- entries ----
const entries = JSON.parse(fs.readFileSync(path.join(BUILD, 'entries.json'), 'utf8'));
let written = 0; let skipped = 0;
const toPublish = [];
await pool(entries, async (e) => {
  const cur = await cma('GET', `/entries/${e.id}`);
  const same = cur && JSON.stringify(cur.fields) === JSON.stringify(e.fields);
  if (same && cur.sys.publishedVersion === cur.sys.version - 1) { skipped += 1; return; }
  const saved = same ? cur : await upsert('entries', e.id, { fields: e.fields }, { 'X-Contentful-Content-Type': e.contentType });
  toPublish.push(saved);
  written += 1;
});
console.log(`entries: ${written} written, ${skipped} unchanged`);

let published = 0;
await pool(toPublish, async (saved) => {
  await publish('entries', saved);
  published += 1;
});
console.log(`entries: ${published} published`);
