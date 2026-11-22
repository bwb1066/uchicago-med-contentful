import { draftMode } from "next/headers";
import { redirect } from "next/navigation";
import LivePreviewProvider from "./LivePreviewProvider";

async function exitPreview() {
  "use server";
  (await draftMode()).disable();
  redirect("/");
}

/** Banner + Contentful Live Preview inspector mode, only while Draft Mode is on. */
export default async function Preview() {
  const { isEnabled } = await draftMode();
  if (!isEnabled) return null;
  return (
    <>
      <aside className="preview-banner" role="status">
        Previewing unpublished Contentful content.
        <form action={exitPreview}><button type="submit">Exit preview</button></form>
      </aside>
      <LivePreviewProvider />
    </>
  );
}
