// Agentic Resource Discovery manifest (https://agenticresourcediscovery.org/spec/).
import { SITE_HOST, SITE_URL } from "@/lib/site";

export function GET() {
  const manifest = {
    entries: [
      {
        "@context": "https://agenticresourcediscovery.org/context/v1",
        identifier: `urn:air:${SITE_HOST}:skills:find-care`,
        displayName: "Find care at UChicago Medicine",
        type: "application/agent-skills+md",
        url: `${SITE_URL}/skills/find-care/SKILL.md`,
        description: "Agent skill: search UChicago Medicine doctors and locations by name, specialty, condition, city or ZIP using the site's search URLs.",
        capabilities: ["FindDoctor", "FindLocation", "SiteSearch"],
        tags: ["healthcare", "find-a-doctor", "locations"],
        representativeQueries: [
          "find a cardiologist near Hyde Park",
          "which UChicago Medicine locations offer urgent care",
          "search for an orthopaedic surgeon in Chicago",
        ],
      },
    ],
  };
  return Response.json(manifest, { headers: { "Access-Control-Allow-Origin": "*" } });
}
