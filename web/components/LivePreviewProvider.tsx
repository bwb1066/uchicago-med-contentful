"use client";

import { useEffect } from "react";
import { ContentfulLivePreview } from "@contentful/live-preview";
import { useRouter } from "next/navigation";

// Inspector mode (click-to-edit outlines) + refresh the server render when an
// editor saves, so the Contentful preview pane follows edits.
export default function LivePreviewProvider() {
  const router = useRouter();
  useEffect(() => {
    ContentfulLivePreview.init({ locale: "en-US", enableInspectorMode: true, enableLiveUpdates: true });
    const unsub = ContentfulLivePreview.subscribe("save", { callback: () => router.refresh() });
    return () => { unsub?.(); };
  }, [router]);
  return null;
}
