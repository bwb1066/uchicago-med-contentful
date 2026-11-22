// Markdown version of any page. Reached via next.config rewrites:
// /find-a-location/hinsdale.md, /index.md, or any page URL requested with `Accept: text/markdown`.
import type { NextRequest } from "next/server";
import { markdownFor } from "@/lib/markdown";

export async function GET(req: NextRequest, { params }: RouteContext<"/markdown/[[...path]]">) {
  const { path = [] } = await params;
  const body = await markdownFor(path.join("/"), req.nextUrl.searchParams);
  if (body === null) return new Response("# Not found\n", { status: 404, headers: { "Content-Type": "text/markdown; charset=utf-8" } });
  return new Response(`${body}\n`, {
    headers: { "Content-Type": "text/markdown; charset=utf-8", Vary: "Accept", "X-Robots-Tag": "noindex" },
  });
}
