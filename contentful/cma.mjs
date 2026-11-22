/*
 * Minimal Content Management API client (fetch + retry on 429/5xx).
 * Reads CONTENTFUL_SPACE_ID / CONTENTFUL_MANAGEMENT_TOKEN / CONTENTFUL_ENVIRONMENT
 * from .env.contentful at the project root.
 */
import path from 'node:path';
import dotenv from 'dotenv';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
dotenv.config({ path: path.join(ROOT, '.env.contentful'), quiet: true });

const { CONTENTFUL_SPACE_ID: SPACE, CONTENTFUL_MANAGEMENT_TOKEN: TOKEN } = process.env;
const ENV = process.env.CONTENTFUL_ENVIRONMENT || 'master';
if (!SPACE || !TOKEN) throw new Error('Missing CONTENTFUL_SPACE_ID / CONTENTFUL_MANAGEMENT_TOKEN in .env.contentful');

export const SPACE_ID = SPACE;
export const ENV_ID = ENV;
export const BASE = `https://api.contentful.com/spaces/${SPACE}/environments/${ENV}`;
const sleep = (ms) => new Promise((r) => { setTimeout(r, ms); });

export async function cma(method, url, { body, headers = {}, raw } = {}) {
  const full = url.startsWith('http') ? url : `${BASE}${url}`;
  for (let attempt = 1; ; attempt += 1) {
    const res = await fetch(full, {
      method,
      headers: {
        Authorization: `Bearer ${TOKEN}`,
        ...(body && !raw ? { 'Content-Type': 'application/vnd.contentful.management.v1+json' } : {}),
        ...headers,
      },
      body: raw ? body : body && JSON.stringify(body),
    });
    if ((res.status === 429 || res.status >= 500) && attempt < 8) {
      const reset = Number(res.headers.get('x-contentful-ratelimit-reset')) || attempt;
      await sleep(reset * 1000 + 200);
      continue;
    }
    const txt = await res.text();
    const data = txt ? JSON.parse(txt) : null;
    if (res.status === 404 && method === 'GET') return null;
    if (!res.ok) {
      const err = new Error(`${method} ${full} -> ${res.status}: ${JSON.stringify(data?.details || data?.message || data).slice(0, 800)}`);
      err.status = res.status;
      throw err;
    }
    return data;
  }
}

/** PUT an entity by id, creating or updating (uses current version when it exists). */
export async function upsert(collection, id, payload, extraHeaders = {}) {
  const cur = await cma('GET', `/${collection}/${id}`);
  const headers = { ...extraHeaders };
  if (cur) headers['X-Contentful-Version'] = cur.sys.version;
  return cma('PUT', `/${collection}/${id}`, { body: payload, headers });
}

export async function publish(collection, entity) {
  return cma('PUT', `/${collection}/${entity.sys.id}/published`, { headers: { 'X-Contentful-Version': entity.sys.version } });
}
