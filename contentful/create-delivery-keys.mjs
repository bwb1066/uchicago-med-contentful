#!/usr/bin/env node
/*
 * Create (or reuse) a Delivery + Preview API key pair and write the Next.js
 * env file: .env.delivery (copy to web/.env.local and Vercel env vars).
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { cma, SPACE_ID, ENV_ID } from './cma.mjs';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const base = `https://api.contentful.com/spaces/${SPACE_ID}`;
const NAME = 'Next.js site';

const list = await cma('GET', `${base}/api_keys`);
const key = list.items.find((k) => k.name === NAME) || await cma('POST', `${base}/api_keys`, {
  body: {
    name: NAME,
    description: 'Delivery + preview for the Next.js front end',
    environments: [{ sys: { type: 'Link', linkType: 'Environment', id: ENV_ID } }],
  },
});
const preview = await cma('GET', `${base}/preview_api_keys/${key.preview_api_key.sys.id}`);

const out = path.join(ROOT, '.env.delivery');
const existing = fs.existsSync(out) ? fs.readFileSync(out, 'utf8') : '';
const secret = existing.match(/CONTENTFUL_PREVIEW_SECRET=(\w+)/)?.[1] || crypto.randomBytes(16).toString('hex');
fs.writeFileSync(out, [
  `CONTENTFUL_SPACE_ID=${SPACE_ID}`,
  `CONTENTFUL_ENVIRONMENT=${ENV_ID}`,
  `CONTENTFUL_ACCESS_TOKEN=${key.accessToken}`,
  `CONTENTFUL_PREVIEW_ACCESS_TOKEN=${preview.accessToken}`,
  `CONTENTFUL_PREVIEW_SECRET=${secret}`,
  '',
].join('\n'), { mode: 0o600 });
console.log(`wrote ${path.relative(process.cwd(), out)} (key ${key.sys.id})`);
