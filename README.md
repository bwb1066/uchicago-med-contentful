# UChicago Medicine — Contentful replica

A replica of [uchicagomedicine.org](https://www.uchicagomedicine.org) running entirely on **Contentful** (content model, entries, images, form submissions) with a **Next.js 16** front end on Vercel.

Live: https://uchicago-med-contentful.vercel.app — pushes to `main` deploy to production via Vercel (project root: `web/`); other branches get preview deployments.

| Path | What |
|---|---|
| `web/` | Next.js App Router site (Cache Components, Draft Mode, Live Preview inspector, revalidation webhook) |
| `contentful/` | Content model + CMA scripts (push model, build/push content, API keys, preview/webhook setup) |
| `scrape/` | Scraper for the source site (page JSON + images) |
| `reference/` | Extracted utility / primary / footer nav |
| `content/build/` | Generated entries + asset list pushed to Contentful |

## Pipeline

```bash
npm install
npm run scrape          # -> content/raw, content/assets (gitignored)
npm run model           # content types + editor interfaces
npm run build-content   # -> content/build/{entries,assets}.json
npm run push-content    # upload assets, upsert + publish entries (idempotent)
node contentful/create-delivery-keys.mjs   # -> .env.delivery
```

Credentials live in `.env.contentful` (CMA token) and `.env.delivery` (CDA/preview keys) — never committed.

## Web

```bash
cd web && npm install
cp ../.env.delivery .env.local   # plus CONTENTFUL_MANAGEMENT_TOKEN and NEXT_PUBLIC_SITE_ORIGIN
npm run dev
```

After a new deployment URL: `node contentful/setup-preview.mjs https://<site>` wires Contentful's "Open preview" and the publish webhook.
