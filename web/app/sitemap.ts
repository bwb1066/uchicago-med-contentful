import type { MetadataRoute } from "next";
import { getAllSlugs } from "@/lib/contentful";
import { SITE_URL } from "@/lib/site";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [physicians, locations] = await Promise.all([getAllSlugs("physician"), getAllSlugs("location")]);
  return [
    { url: `${SITE_URL}/`, priority: 1 },
    { url: `${SITE_URL}/find-a-physician`, priority: 0.9 },
    { url: `${SITE_URL}/find-a-location`, priority: 0.9 },
    ...physicians.map((s) => ({ url: `${SITE_URL}/find-a-physician/physician/${s}`, priority: 0.6 })),
    ...locations.map((s) => ({ url: `${SITE_URL}/find-a-location/${s}`, priority: 0.7 })),
  ];
}
