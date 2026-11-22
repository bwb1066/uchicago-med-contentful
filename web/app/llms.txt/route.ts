// llms.txt (https://llmstxt.org): a Markdown guide to the site for AI agents, generated from Contentful.
import { cacheLife, cacheTag } from "next/cache";
import { getLlmsIndex } from "@/lib/contentful";
import { SITE_URL } from "@/lib/site";

async function body() {
  "use cache";
  cacheTag("contentful");
  cacheLife("hours");
  const { siteName, physicians, locations } = await getLlmsIndex();
  const u = (p: string) => `${SITE_URL}${p}`;
  return [
    `# ${siteName}`,
    "",
    `> ${siteName} academic health system: find doctors and specialists, hospital and clinic locations, and patient resources across Chicago, the suburbs and Northwest Indiana. Content is managed in Contentful.`,
    "",
    "Appointments: 1-888-824-0200. For emergencies call 911. This site does not give medical advice.",
    "",
    "## Main pages",
    "",
    `- [Home](${u("/")}): find care, primary/specialty/urgent care entry points`,
    `- [Find a Doctor](${u("/find-a-physician")}): search doctors by name, specialty, condition, city or ZIP (query params: q, specialty, city, near, online)`,
    `- [Find a Location](${u("/find-a-location")}): search hospitals and clinics by name, type of care, city or ZIP (query params: q, type, city, near)`,
    `- [Site search](${u("/search")}): search doctors, locations and specialties (query param: q)`,
    "",
    "## Doctors",
    "",
    ...physicians.map((p) => `- [${p.name}](${u(`/find-a-physician/physician/${p.slug}`)})${p.specialties ? `: ${p.specialties}` : ""}`),
    "",
    "## Locations",
    "",
    ...locations.map((l) => `- [${l.name}](${u(`/find-a-location/${l.slug}`)})${l.city ? `: ${l.city}` : ""}`),
    "",
  ].join("\n");
}

export async function GET() {
  return new Response(await body(), { headers: { "Content-Type": "text/markdown; charset=utf-8" } });
}
