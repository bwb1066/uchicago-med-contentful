// Absolute origin of this deployment (Vercel sets VERCEL_PROJECT_PRODUCTION_URL; override with SITE_URL).
export const SITE_URL = (
  process.env.SITE_URL
  || (process.env.VERCEL_PROJECT_PRODUCTION_URL && `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`)
  || "http://localhost:3000"
).replace(/\/$/, "");

export const SITE_HOST = new URL(SITE_URL).host;
