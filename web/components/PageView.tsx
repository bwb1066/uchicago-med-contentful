import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Sections from "./sections/Sections";
import { getPage } from "@/lib/contentful";

type RawParams = Record<string, string | string[] | undefined>;

export async function pageMetadata(slug: string): Promise<Metadata> {
  const page = await getPage(slug);
  if (!page) return {};
  const og = page.fields.ogImage?.fields.file?.url;
  return {
    title: slug === "home" ? { absolute: page.fields.seoTitle || page.fields.title } : page.fields.seoTitle?.replace(/ - UChicago Medicine$/, "") || page.fields.title,
    description: page.fields.seoDescription,
    openGraph: og ? { images: [`https:${og}`] } : undefined,
  };
}

export default async function PageView({ slug, searchParams }: { slug: string; searchParams?: Promise<RawParams> }) {
  const page = await getPage(slug);
  if (!page) notFound();
  return <Sections sections={page.fields.sections} searchParams={searchParams} />;
}
