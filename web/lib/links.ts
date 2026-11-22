// Pages this replica renders; other uchicagomedicine.org paths link out to the original site.
const LOCAL = [/^\/$/, /^\/find-a-physician(\/|$|\?)/, /^\/find-a-location(\/|$|\?)/, /^\/search(\/|$|\?)/];
const ORIGIN = process.env.NEXT_PUBLIC_SITE_ORIGIN || "https://www.uchicagomedicine.org";

export function href(url?: string) {
  if (!url) return "#";
  if (!url.startsWith("/")) return url;
  return LOCAL.some((r) => r.test(url)) ? url : `${ORIGIN}${url}`;
}

export const isExternal = (url: string) => /^https?:\/\//.test(url);
