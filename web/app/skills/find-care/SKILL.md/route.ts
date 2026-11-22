// Agent skill (Markdown with YAML frontmatter) teaching AI agents how to find care on this site.
// Advertised in /.well-known/ard.json as application/agent-skills+md.
import { cacheLife, cacheTag } from "next/cache";
import { getFilterOptions } from "@/lib/contentful";
import { SITE_URL } from "@/lib/site";

async function body() {
  "use cache";
  cacheTag("contentful");
  cacheLife("hours");
  const { specialties, cities, locationTypes } = await getFilterOptions();
  return `---
name: find-care-uchicago-medicine
description: Find UChicago Medicine doctors, specialists and locations (hospitals, primary, specialty and urgent care) by name, specialty, condition, city or ZIP. Use when someone asks where to get care, which doctor treats a condition, or which location is near them.
---

# Find care at UChicago Medicine

All search pages are plain GET URLs on ${SITE_URL}. Results are server-rendered HTML; each result links to a detail page.

## Find a doctor

\`${SITE_URL}/find-a-physician?<params>\`

| Param | Meaning |
|---|---|
| \`q\` | Free text: name, specialty or condition (e.g. \`q=diabetes\`) |
| \`specialty\` | Specialty slug (see list below) |
| \`city\` | City of the doctor's primary location |
| \`near\` | City or 5-digit ZIP; limits results to doctors at the nearest locations |
| \`online=on\` | Only doctors with online scheduling |
| \`page\` | Results page, 12 per page |

Doctor profiles: \`${SITE_URL}/find-a-physician/physician/<slug>\` (specialties, location, phone, education, bio).

## Find a location

\`${SITE_URL}/find-a-location?<params>\`: \`q\` (name or service), \`type\` (type of care), \`city\`, \`near\` (city or ZIP; sorts by distance), \`page\`.

Location pages: \`${SITE_URL}/find-a-location/<slug>\` (address, phone, hours, services, doctors there).

## Site search

\`${SITE_URL}/search?q=<text>\` returns matching doctors, locations and specialties together.

## Allowed values

- Specialty slugs: ${specialties.map((s) => `\`${s.value}\` (${s.label})`).join(", ")}
- Types of care: ${locationTypes.map((t) => `\`${t.value}\``).join(", ")}
- Cities: ${cities.map((c) => c.label).join(", ")}

## Rules

- Never give medical advice or diagnoses. For emergencies, tell the person to call 911.
- Appointments: 1-888-824-0200, or MyChart for existing patients.
- A full index of pages is at ${SITE_URL}/llms.txt.
`;
}

export async function GET() {
  return new Response(await body(), { headers: { "Content-Type": "text/markdown; charset=utf-8" } });
}
