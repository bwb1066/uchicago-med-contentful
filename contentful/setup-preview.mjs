#!/usr/bin/env node
/*
 * After the site is deployed: point Contentful's "Open preview" button at the
 * site's Draft Mode route, and add a publish webhook that revalidates the cache.
 *
 * Usage: node contentful/setup-preview.mjs https://your-site.vercel.app
 */
import fs from 'node:fs';
import path from 'node:path';
import { cma, SPACE_ID } from './cma.mjs';

const site = (process.argv[2] || '').replace(/\/$/, '');
if (!/^https:\/\//.test(site)) { console.error('usage: setup-preview.mjs https://your-site.example'); process.exit(1); }
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const secret = fs.readFileSync(path.join(ROOT, '.env.delivery'), 'utf8').match(/CONTENTFUL_PREVIEW_SECRET=(\w+)/)[1];
const base = `https://api.contentful.com/spaces/${SPACE_ID}`;
const draft = (p) => `${site}/api/draft?secret=${secret}&path=${p}`;

// Content type -> preview path (slug tokens are filled in by Contentful)
const PATHS = {
  page: '/{entry.fields.slug}', // the catch-all route renders any Page by slug (incl. /home)
  physician: '/find-a-physician/physician/{entry.fields.slug}',
  location: '/find-a-location/{entry.fields.slug}',
  hero: '/', cardGrid: '/', siteSettings: '/', navigation: '/', navItem: '/',
};
const configurations = Object.entries(PATHS).map(([contentType, p]) => ({
  contentType, enabled: true, url: draft(p),
}));

const NAME = 'Next.js site';
const envs = await cma('GET', `${base}/preview_environments`);
const existing = envs.items.find((e) => e.name === NAME);
const body = { name: NAME, description: `Draft Mode preview on ${site}`, configurations };
if (existing) {
  await cma('PUT', `${base}/preview_environments/${existing.sys.id}`, { body, headers: { 'X-Contentful-Version': existing.sys.version } });
} else {
  await cma('POST', `${base}/preview_environments`, { body });
}
console.log(`✓ content preview -> ${site}`);

const hooks = await cma('GET', `${base}/webhook_definitions`);
const hook = hooks.items.find((h) => h.name === 'Revalidate Next.js');
const hookBody = {
  name: 'Revalidate Next.js',
  url: `${site}/api/revalidate`,
  topics: ['Entry.publish', 'Entry.unpublish', 'Asset.publish', 'Asset.unpublish'],
  headers: [{ key: 'x-revalidate-secret', value: secret, secret: true }],
};
if (hook) {
  await cma('PUT', `${base}/webhook_definitions/${hook.sys.id}`, { body: hookBody, headers: { 'X-Contentful-Version': hook.sys.version } });
} else {
  await cma('POST', `${base}/webhook_definitions`, { body: hookBody });
}
console.log(`✓ webhook -> ${site}/api/revalidate`);
