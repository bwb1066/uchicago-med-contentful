// Contentful "Content preview" URL target:
//   /api/draft?secret=<CONTENTFUL_PREVIEW_SECRET>&path=/find-a-physician/physician/{entry.fields.slug}
import { draftMode } from "next/headers";
import { redirect } from "next/navigation";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const path = searchParams.get("path") || "/";
  if (searchParams.get("secret") !== process.env.CONTENTFUL_PREVIEW_SECRET) {
    return new Response("Invalid preview secret", { status: 401 });
  }
  // Same-site paths only (no open redirect)
  const safe = path.startsWith("/") && !path.startsWith("//") ? path : "/";
  (await draftMode()).enable();
  redirect(safe);
}
