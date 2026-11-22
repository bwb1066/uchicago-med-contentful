// Contentful webhook target (publish/unpublish of entries + assets):
//   POST /api/revalidate  with header  x-revalidate-secret: <CONTENTFUL_PREVIEW_SECRET>
import { revalidateTag } from "next/cache";

export async function POST(request: Request) {
  if (request.headers.get("x-revalidate-secret") !== process.env.CONTENTFUL_PREVIEW_SECRET) {
    return Response.json({ ok: false }, { status: 401 });
  }
  revalidateTag("contentful", "max");
  return Response.json({ ok: true, revalidated: "contentful" });
}
