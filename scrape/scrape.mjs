#!/usr/bin/env node
/*
 * Scrape uchicagomedicine.org page data + images for the Contentful replica.
 *
 * The site is Sitecore JSS on Next.js, so every page ships its full layout as
 * __NEXT_DATA__ JSON. We save that JSON (raw/) and download every image it
 * references (assets/), writing assets/manifest.json for the Contentful import.
 *
 * Usage: node scrape/scrape.mjs [--per-specialty 4]
 */
import fs from 'node:fs';
import path from 'node:path';

const ORIGIN = 'https://www.uchicagomedicine.org';
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../content');
const RAW = path.join(ROOT, 'raw');
const ASSETS = path.join(ROOT, 'assets');
const UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120 Safari/537.36';
const PER_SPECIALTY = Number(process.argv[process.argv.indexOf('--per-specialty') + 1]) || 4;
const MAX_PHYSICIAN_FETCHES = 2200;
const CONCURRENCY = 4;

// Specialties surfaced in the Find a Doctor mega menu (taxonomy "Tag Display Name" values).
const SPECIALTIES = [
  'Family Medicine', 'Internal Medicine', 'Pediatrics', 'Hematology and Oncology (Cancer)',
  'Cardiology (Heart Care)', 'Endocrinology', 'Gastroenterology', 'Neurology', 'Neurosurgery',
  'Obstetrics and Gynecology (OB/GYN)', 'Orthopaedic Surgery', 'Otolaryngology (ENT)',
  'Transplant', 'Vascular Surgery',
];
const NO_PHOTO = /no-photo/;

fs.rmSync(path.join(RAW, 'physicians'), { recursive: true, force: true });
for (const d of [RAW, path.join(RAW, 'physicians'), path.join(RAW, 'locations'), ASSETS]) {
  fs.mkdirSync(d, { recursive: true });
}

const sleep = (ms) => new Promise((r) => { setTimeout(r, ms); });

async function get(url, as = 'text', tries = 3) {
  for (let i = 1; ; i += 1) {
    try {
      const res = await fetch(url, { headers: { 'User-Agent': UA } });
      if (!res.ok) throw new Error(`${res.status} ${url}`);
      return as === 'buffer' ? { buf: Buffer.from(await res.arrayBuffer()), type: res.headers.get('content-type') } : res.text();
    } catch (e) {
      if (i >= tries) throw e;
      await sleep(1000 * i);
    }
  }
}

async function pageData(pathname) {
  const html = await get(ORIGIN + pathname);
  const m = html.match(/<script id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/);
  if (!m) throw new Error(`no __NEXT_DATA__ on ${pathname}`);
  return JSON.parse(m[1]).props.pageProps.layoutData.sitecore;
}

async function pool(items, fn, n = CONCURRENCY) {
  const out = [];
  let i = 0;
  await Promise.all(Array.from({ length: n }, async () => {
    while (i < items.length) {
      const idx = i; i += 1;
      out[idx] = await fn(items[idx], idx);
    }
  }));
  return out;
}

const save = (rel, data) => fs.writeFileSync(path.join(RAW, rel), JSON.stringify(data, null, 1));
const slug = (p) => p.split('/').filter(Boolean).pop();

// 1. Sitemap -> physician + location URLs
const sitemap = await get(`${ORIGIN}/sitemap.xml`);
const urls = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => new URL(m[1]).pathname);
const physicianPaths = urls.filter((p) => /^\/find-a-physician\/physician\/[^/]+$/.test(p));
const locationPaths = urls.filter((p) => /^\/find-a-location\/[^/]+$/.test(p));
console.log(`sitemap: ${urls.length} urls, ${physicianPaths.length} physicians, ${locationPaths.length} locations`);

// 2. Core pages
for (const [file, p] of [['home.json', '/'], ['find-a-physician.json', '/find-a-physician'], ['find-a-location.json', '/find-a-location']]) {
  save(file, await pageData(p));
  console.log(`saved ${file}`);
}

// 3. Locations (all top-level location pages)
const locResults = await pool(locationPaths, async (p) => {
  try {
    const d = await pageData(p);
    save(`locations/${slug(p)}.json`, d);
    return p;
  } catch (e) { console.warn(`  location failed: ${p} (${e.message})`); return null; }
});
console.log(`locations: ${locResults.filter(Boolean).length}/${locationPaths.length}`);

// 4. Physician sample: fill PER_SPECIALTY slots per nav specialty, photo required
const quota = Object.fromEntries(SPECIALTIES.map((s) => [s, 0]));
const chosen = [];
let fetched = 0;
const full = () => SPECIALTIES.every((s) => quota[s] >= PER_SPECIALTY);
for (let i = 0; i < physicianPaths.length && !full() && fetched < MAX_PHYSICIAN_FETCHES; i += CONCURRENCY) {
  const batch = physicianPaths.slice(i, i + CONCURRENCY);
  const res = await Promise.all(batch.map(async (p) => {
    try { return { p, d: await pageData(p) }; } catch { return null; }
  }));
  fetched += batch.length;
  for (const r of res.filter(Boolean)) {
    const f = r.d.route.fields;
    if (NO_PHOTO.test(f['Profile Image']?.value?.src || 'no-photo')) continue;
    const specs = (f.Specialties || []).map((s) => s.fields?.['Tag Display Name']?.value || s.name);
    const open = specs.find((s) => quota[s] !== undefined && quota[s] < PER_SPECIALTY);
    if (!open) continue;
    specs.forEach((s) => { if (quota[s] !== undefined) quota[s] += 1; });
    chosen.push(r.p);
    save(`physicians/${slug(r.p)}.json`, r.d);
  }
}
console.log(`physicians: ${chosen.length} chosen from ${fetched} fetched`);
console.log(Object.entries(quota).map(([k, v]) => `  ${v}/${PER_SPECIALTY} ${k}`).join('\n'));

// 5. Images: every edge.sitecorecloud.io media URL referenced in the saved JSON
const images = new Map(); // canonical src -> { alt, width, height, usedBy:Set }
function collect(o, file) {
  if (!o || typeof o !== 'object') return;
  if (typeof o.src === 'string' && o.src.includes('sitecorecloud.io')) {
    const src = o.src.split('?')[0];
    const cur = images.get(src) || { alt: '', usedBy: new Set() };
    if (o.alt && !cur.alt) cur.alt = o.alt;
    cur.usedBy.add(file);
    images.set(src, cur);
  }
  // Location Images etc. are item refs: { url: 'https://edge...jpg', fields: { Alt } }
  if (typeof o.url === 'string' && /sitecorecloud\.io\/.*\.(jpe?g|png|gif|webp|svg)$/i.test(o.url.split('?')[0])) {
    const src = o.url.split('?')[0];
    const cur = images.get(src) || { alt: '', usedBy: new Set() };
    cur.alt ||= o.fields?.Alt?.value || o.fields?.alt?.value || '';
    cur.usedBy.add(file);
    images.set(src, cur);
  }
  Object.values(o).forEach((v) => collect(v, file));
}
const rawFiles = ['home.json', 'find-a-physician.json', 'find-a-location.json',
  ...fs.readdirSync(path.join(RAW, 'locations')).map((f) => `locations/${f}`),
  ...fs.readdirSync(path.join(RAW, 'physicians')).map((f) => `physicians/${f}`)];
for (const f of rawFiles) collect(JSON.parse(fs.readFileSync(path.join(RAW, f), 'utf8')), f);
// Strings embedded in rich text (Body Content etc.) and image srcs not wrapped in objects
for (const f of rawFiles) {
  const txt = fs.readFileSync(path.join(RAW, f), 'utf8');
  for (const m of txt.matchAll(/https:\/\/edge\.sitecorecloud\.io\/[^"'\s\\)]+?\.(?:jpe?g|png|gif|webp|svg)/gi)) {
    const cur = images.get(m[0]) || { alt: '', usedBy: new Set() };
    cur.usedBy.add(f);
    images.set(m[0], cur);
  }
}
console.log(`images referenced: ${images.size}`);

const mime = (n) => ({ jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', gif: 'image/gif', webp: 'image/webp', svg: 'image/svg+xml' })[n.split('.').pop()];
const manifest = [];
const usedNames = new Set();
await pool([...images.entries()], async ([src, meta]) => {
  const base = decodeURIComponent(src.split('/').pop()).toLowerCase().replace(/[^a-z0-9.-]+/g, '-');
  let name = base;
  for (let n = 2; usedNames.has(name); n += 1) name = base.replace(/(\.[a-z0-9]+)$/, `-${n}$1`);
  usedNames.add(name);
  try {
    const dest = path.join(ASSETS, name);
    const { buf, type } = fs.existsSync(dest)
      ? { buf: fs.readFileSync(dest), type: mime(name) }
      : await get(src, 'buffer');
    fs.writeFileSync(dest, buf);
    manifest.push({
      file: name,
      sourceUrl: src,
      title: name.replace(/\.[a-z0-9]+$/, '').replace(/-/g, ' '),
      alt: meta.alt,
      contentType: type,
      bytes: buf.length,
      usedBy: [...meta.usedBy].sort(),
    });
  } catch (e) { console.warn(`  image failed: ${src} (${e.message})`); }
});
manifest.sort((a, b) => a.file.localeCompare(b.file));
fs.writeFileSync(path.join(ASSETS, 'manifest.json'), JSON.stringify(manifest, null, 1));
const mb = (manifest.reduce((s, m) => s + m.bytes, 0) / 1e6).toFixed(1);
console.log(`downloaded ${manifest.length}/${images.size} images (${mb} MB) -> content/assets/`);

// Drop images left over from earlier runs that nothing references anymore.
const keep = new Set([...manifest.map((m) => m.file), 'manifest.json']);
const stale = fs.readdirSync(ASSETS).filter((f) => !keep.has(f));
stale.forEach((f) => fs.rmSync(path.join(ASSETS, f)));
if (stale.length) console.log(`removed ${stale.length} stale image(s)`);
