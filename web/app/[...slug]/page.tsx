import { Suspense } from "react";
import PageView, { pageMetadata } from "@/components/PageView";

// Any other Page entry, addressed by its slug (nested slugs use "/").
export async function generateMetadata({ params }: PageProps<"/[...slug]">) {
  return pageMetadata((await params).slug.join("/"));
}

async function Inner({ params }: { params: PageProps<"/[...slug]">["params"] }) {
  const { slug } = await params;
  return <PageView slug={slug.join("/")} />;
}

export default function CatchAll({ params }: PageProps<"/[...slug]">) {
  return <Suspense><Inner params={params} /></Suspense>;
}
