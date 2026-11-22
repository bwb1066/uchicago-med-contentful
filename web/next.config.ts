import type { NextConfig } from "next";

// Paths that are never pages (no Markdown version).
const NOT_PAGES = "api/|_next/|markdown|skills/|llms\\.txt|robots\\.txt|sitemap\\.xml|\\.well-known/|favicon";
const WANTS_MD = [{ type: "header" as const, key: "accept", value: ".*text/markdown.*" }];

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  images: {
    // Contentful's Images API does the resizing/format conversion (see lib/image-loader.ts)
    loader: "custom",
    loaderFile: "./lib/image-loader.ts",
  },
  // Every page has a Markdown version (app/markdown): <path>.md, /index.md for home,
  // or the page URL itself when the client sends `Accept: text/markdown`.
  async rewrites() {
    return {
      beforeFiles: [
        { source: `/:path((?!${NOT_PAGES}).+)\\.md`, destination: "/markdown/:path" },
        { source: "/", has: WANTS_MD, destination: "/markdown" },
        { source: `/:path((?!${NOT_PAGES}).+)`, has: WANTS_MD, destination: "/markdown/:path" },
      ],
      afterFiles: [],
      fallback: [],
    };
  },
};

export default nextConfig;
