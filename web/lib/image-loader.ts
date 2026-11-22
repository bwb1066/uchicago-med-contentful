// next/image loader backed by the Contentful Images API (images.ctfassets.net).
export default function contentfulLoader({ src, width, quality }: { src: string; width: number; quality?: number }) {
  const url = new URL(src.startsWith("//") ? `https:${src}` : src);
  if (!url.hostname.endsWith("ctfassets.net")) return src;
  url.searchParams.set("w", String(Math.min(width, 4000)));
  url.searchParams.set("q", String(quality || 75));
  url.searchParams.set("fm", "webp");
  return url.href;
}
