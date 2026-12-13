// Markdown rendition of every page (served at <path>.md and on `Accept: text/markdown`),
// built from the same Contentful entries the HTML pages render — like AEM EDS's per-page .md.
import { BLOCKS, INLINES, MARKS, type Block, type Document, type Inline, type Text } from "@contentful/rich-text-types";
import { getFilterOptions, getLocation, getPage, getPhysician, getPhysiciansAtLocation, searchAll, searchLocations, searchPhysicians, type SearchParams } from "./contentful";
import { href } from "./links";
import { SITE_URL } from "./site";
import type { Asset, Card, Form, Location, Persona, Physician, Section } from "./types";

type Node = Block | Inline | Text;

/** Absolute URL for a link: replicated pages link to their Markdown version, the rest point at the original site. */
const abs = (url?: string) => {
  const h = href(url);
  return h.startsWith("/") ? md(h) : h;
};
const md = (path: string) => `${SITE_URL}${path === "/" ? "/index" : path.replace(/\?.*$/, "")}.md${path.includes("?") ? path.slice(path.indexOf("?")) : ""}`;
const img = (a?: Asset, alt?: string) => {
  const url = a?.fields.file?.url;
  return url ? `![${(alt ?? a?.fields.description ?? a?.fields.title ?? "").replace(/[[\]]/g, "")}](https:${url})` : "";
};
const join = (...blocks: (string | number | false | undefined | null)[]) => blocks.filter(Boolean).join("\n\n");

// ---- Rich Text → Markdown ----
function inline(nodes: Node[]): string {
  return nodes.map((n) => {
    if (n.nodeType === "text") {
      const t = n as Text;
      let s = t.value;
      if (!s.trim()) return s;
      const marks = t.marks.map((m) => m.type);
      if (marks.includes(MARKS.CODE)) s = `\`${s}\``;
      if (marks.includes(MARKS.ITALIC)) s = `_${s}_`;
      if (marks.includes(MARKS.BOLD)) s = `**${s}**`;
      return s;
    }
    const el = n as Inline;
    const text = inline(el.content as Node[]);
    if (el.nodeType === INLINES.HYPERLINK) return `[${text}](${abs(el.data.uri as string)})`;
    if (el.nodeType === INLINES.ASSET_HYPERLINK) return `[${text}](https:${(el.data.target as Asset)?.fields?.file?.url})`;
    return text;
  }).join("").trim()
    // blank lines inside a text node become paragraph breaks, single newlines hard breaks
    .replace(/[ \t]*\n(?:[ \t]*\n)+[ \t]*/g, "\u0000").replace(/[ \t]*\n[ \t]*/g, "  \n").replace(/\u0000/g, "\n\n");
}

function block(n: Node, depth = 0): string {
  const b = n as Block;
  const kids = (b.content || []) as Node[];
  switch (b.nodeType) {
    case BLOCKS.PARAGRAPH: return inline(kids);
    case BLOCKS.HEADING_1: return `# ${inline(kids)}`;
    case BLOCKS.HEADING_2: return `## ${inline(kids)}`;
    case BLOCKS.HEADING_3: return `### ${inline(kids)}`;
    case BLOCKS.HEADING_4: return `#### ${inline(kids)}`;
    case BLOCKS.HEADING_5: return `##### ${inline(kids)}`;
    case BLOCKS.HEADING_6: return `###### ${inline(kids)}`;
    case BLOCKS.HR: return "---";
    case BLOCKS.QUOTE: return kids.map((k) => block(k, depth)).join("\n\n").replace(/^/gm, "> ");
    case BLOCKS.EMBEDDED_ASSET: return img(b.data.target as Asset);
    case BLOCKS.UL_LIST:
    case BLOCKS.OL_LIST: {
      const pad = "  ".repeat(depth);
      return kids.map((li, i) => {
        const bullet = b.nodeType === BLOCKS.OL_LIST ? `${i + 1}.` : "-";
        const parts = ((li as Block).content as Node[]).map((c) =>
          c.nodeType === BLOCKS.UL_LIST || c.nodeType === BLOCKS.OL_LIST ? `\n${block(c, depth + 1)}` : block(c, depth + 1));
        return `${pad}${bullet} ${parts.join(" ").replace(/ \n/g, "\n")}`;
      }).join("\n");
    }
    case BLOCKS.TABLE: {
      const rows = kids.map((r) => ((r as Block).content as Node[]).map((c) =>
        ((c as Block).content as Node[]).map((p) => block(p)).join(" ").replace(/\|/g, "\\|").replace(/\s*\n\s*/g, " ")));
      if (!rows.length) return "";
      const sep = rows[0].map(() => "---");
      return [rows[0], sep, ...rows.slice(1)].map((r) => `| ${r.join(" | ")} |`).join("\n");
    }
    default: return kids.map((k) => block(k, depth)).join("\n\n");
  }
}

export const richText = (doc?: Document) => (doc ? (doc.content as Node[]).map((n) => block(n)).filter(Boolean).join("\n\n") : "");

// ---- pieces shared by pages ----
function formMd(form: Form) {
  const f = form.fields;
  const fields = (f.fields || []).map((x) => x.fields);
  const title = f.title || f.internalName;
  if (f.kind === "submission") {
    return join(`**${title}**${f.intro ? `: ${f.intro}` : ""}`, `Sign up on the web page (fields: ${fields.map((x) => `${x.label}${x.required ? " (required)" : ""}`).join(", ")}).`);
  }
  const action = f.resultsPath || "/";
  return join(
    `**${title}**: search with \`GET ${SITE_URL}${action}\` (or [${action}.md](${md(action)}) for Markdown results).`,
    fields.map((x) => `- \`${x.name}\`: ${x.label}${x.placeholder ? ` (e.g. ${x.placeholder})` : ""}${x.options?.length ? ` — one of ${x.options.join(", ")}` : ""}`).join("\n"),
  );
}

function physicianLine(p: Physician) {
  const f = p.fields;
  const bits = [
    f.specialties?.map((s) => s.fields.name).join(", "),
    f.primaryLocation && `${f.primaryLocation.fields.name}${f.primaryLocation.fields.city ? `, ${f.primaryLocation.fields.city}` : ""}`,
    f.onlineScheduling && "online scheduling",
    f.phone,
  ].filter(Boolean);
  return `- [${f.name}](${md(`/find-a-physician/physician/${f.slug}`)})${bits.length ? `: ${bits.join(" · ")}` : ""}`;
}

function locationLine(l: Location) {
  const f = l.fields;
  const bits = [
    [f.address1, f.city && `${f.city}, ${f.state || ""} ${f.zip || ""}`.trim()].filter(Boolean).join(", "),
    f.locationTypes?.join(", "),
    f.phone,
  ].filter(Boolean);
  return `- [${f.name}](${md(`/find-a-location/${f.slug}`)})${bits.length ? `: ${bits.join(" · ")}` : ""}`;
}

function cardMd(c: Card, level = "###") {
  const f = c.fields;
  return join(
    `${level} ${f.linkUrl ? `[${f.heading}](${abs(f.linkUrl)})` : f.heading}`,
    img(f.image),
    richText(f.body),
    f.linkLabel && f.linkUrl && `[${f.linkLabel}](${abs(f.linkUrl)})`,
  );
}

/** Every persona variant, so agents see what each audience is shown (the HTML page shows one at a time). */
function personaMd(p: Persona) {
  const f = p.fields;
  return join(
    `### ${f.key === "general" ? f.headline : `For ${f.label.toLowerCase()} visitors: ${f.headline}`}`,
    f.intro,
    ...(f.actions || []).map((c) => cardMd(c, "####")),
    f.physicians?.length && join("#### Doctors", f.physicians.map(physicianLine).join("\n")),
    f.locations?.length && join("#### Locations", f.locations.map(locationLine).join("\n")),
  );
}

type DirectoryFields = { title: string; intro?: string; directory: "physicians" | "locations" | "all"; pageSize?: number };

async function directoryMd(f: DirectoryFields, params: SearchParams) {
  if (f.directory === "all") {
    const q = params.q || "";
    const r = await searchAll(q, f.pageSize || 6);
    const enc = encodeURIComponent(q);
    return join(
      `# ${f.title}`,
      `Search with \`?q=\`, e.g. [${SITE_URL}/search.md?q=cardiology](${SITE_URL}/search.md?q=cardiology).`,
      q && `${r.physicians.total + r.locations.total + r.specialties.total} results for "${q}".`,
      r.specialties.items.length > 0 && join("## Specialties", r.specialties.items.map((s) => `- [${s.fields.name}](${md(`/find-a-physician?specialty=${s.fields.slug}`)})`).join("\n")),
      r.physicians.items.length > 0 && join(`## Doctors (${r.physicians.total})`, r.physicians.items.map(physicianLine).join("\n"),
        r.physicians.total > r.physicians.items.length && `[See all ${r.physicians.total} doctors](${md(`/find-a-physician?q=${enc}`)})`),
      r.locations.items.length > 0 && join(`## Locations (${r.locations.total})`, r.locations.items.map(locationLine).join("\n"),
        r.locations.total > r.locations.items.length && `[See all ${r.locations.total} locations](${md(`/find-a-location?q=${enc}`)})`),
    );
  }
  const isDocs = f.directory === "physicians";
  const base = isDocs ? "/find-a-physician" : "/find-a-location";
  const [options, results] = await Promise.all([
    getFilterOptions(),
    isDocs ? searchPhysicians(params, f.pageSize || 12) : searchLocations(params, f.pageSize || 12),
  ]);
  const pages = Math.max(1, Math.ceil(results.total / results.pageSize));
  const pageLink = (n: number) => md(`${base}?${new URLSearchParams(Object.entries({ ...params, page: String(n) }).filter(([, v]) => v) as [string, string][])}`);
  const active = Object.entries(params).filter(([k, v]) => v && k !== "page").map(([k, v]) => `${k}=${v}`);
  const filterDocs = isDocs
    ? [
      "- `q`: name, specialty or condition",
      `- \`specialty\`: one of ${options.specialties.map((s) => s.value).join(", ")}`,
      `- \`city\`: one of ${options.cities.map((c) => c.value).join(", ")}`,
      "- `near`: city or 5-digit ZIP (doctors at the closest locations)",
      "- `online=1`: only doctors with online scheduling",
      "- `page`: result page",
    ]
    : [
      "- `q`: name or keyword",
      `- \`type\`: one of ${options.locationTypes.map((t) => t.value).join(", ")}`,
      `- \`city\`: one of ${options.cities.map((c) => c.value).join(", ")}`,
      "- `near`: city or 5-digit ZIP (sorted by distance)",
      "- `page`: result page",
    ];
  return join(
    `# ${f.title}`,
    f.intro,
    `## Search parameters\n\nAdd query parameters to this URL (${md(base)}?…) or to ${SITE_URL}${base}:\n\n${filterDocs.join("\n")}`,
    `## Results\n\n${results.total} ${isDocs ? "doctors" : "locations"}${active.length ? ` matching ${active.join(", ")}` : ""}${pages > 1 ? ` — page ${results.page} of ${pages}` : ""}.`,
    results.nearNote,
    "matchNote" in results && results.matchNote,
    isDocs ? (results.items as Physician[]).map(physicianLine).join("\n") : (results.items as Location[]).map(locationLine).join("\n"),
    pages > 1 && [results.page > 1 && `[Previous page](${pageLink(results.page - 1)})`, results.page < pages && `[Next page](${pageLink(results.page + 1)})`].filter(Boolean).join(" · "),
  );
}

async function sectionsMd(sections: Section[] = [], params: SearchParams) {
  const out: string[] = [];
  for (const s of sections) {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const f = s.fields as any;
    switch (s.sys.contentType?.sys.id) {
      case "hero":
        out.push(join(
          `# ${f.headlineUrl ? `[${f.headline}](${abs(f.headlineUrl)})` : f.headline}`,
          f.subhead, img(f.image),
          f.ctaLabel && `[${f.ctaLabel}](${abs(f.ctaUrl)})`,
          f.searchForms?.length && join(f.searchHeading ? `## ${f.searchHeading}` : "## Search", ...(f.searchForms as Form[]).map(formMd)),
        ));
        break;
      case "cardGrid":
        out.push(join(f.title && `## ${f.title}`, f.subtitle, ...((f.cards || []) as Card[]).map((c) => cardMd(c, f.title ? "###" : "##"))));
        break;
      case "richTextSection":
        out.push(join(f.title && `## ${f.title}`, richText(f.body)));
        break;
      case "accordion":
      case "tabs":
      case "carousel":
        out.push(join(f.title && `## ${f.title}`, ...((f.items || f.slides || []) as Card[]).map((c) => cardMd(c, f.title ? "###" : "##"))));
        break;
      case "quote":
        out.push(join(`> ${f.quote}`, f.attribution && `— ${f.attribution}`));
        break;
      case "video":
        out.push(join(f.title && `## ${f.title}`, `[Watch the video](${f.url})`));
        break;
      case "banner":
        out.push(join(`## ${f.heading}`, f.body, f.ctaLabel && `[${f.ctaLabel}](${abs(f.ctaUrl)})`));
        break;
      case "formBlock":
        if (f.form) out.push(join(f.title && `## ${f.title}`, f.intro, formMd(f.form)));
        break;
      case "personaSpotlight":
        out.push(join(f.title && `## ${f.title}`, ...((f.personas || []) as Persona[]).map(personaMd)));
        break;
      case "directorySearch":
        out.push(await directoryMd(f, params));
        break;
    }
  }
  return out.filter(Boolean).join("\n\n");
}

const frontmatter = (title: string, url: string, description?: string) =>
  ["---", `title: ${JSON.stringify(title)}`, description && `description: ${JSON.stringify(description)}`, `url: ${url}`, "source: Contentful", "---"].filter(Boolean).join("\n");

// ---- page types ----
async function physicianMd(slug: string) {
  const p = await getPhysician(slug);
  if (!p) return null;
  const f = p.fields;
  const loc = f.primaryLocation;
  const facts: [string, string | undefined][] = [
    ["Medical school", f.medicalEducation], ["Residency", f.residency], ["Fellowship", f.fellowship],
    ["Board certifications", f.boardCertifications], ["Languages", f.languages?.join(", ")], ["Gender", f.gender !== "Unspecified" ? f.gender : undefined],
  ];
  const specs = f.specialties?.map((s) => s.fields.name).join(", ");
  return join(
    frontmatter(f.name, `${SITE_URL}/find-a-physician/physician/${slug}`, `${f.name}${specs ? ` — ${specs}` : ""} at UChicago Medicine.`),
    `# ${f.name}`,
    f.academicTitle,
    img(f.photo, `${f.name} headshot`),
    [
      f.specialties?.length && `- **Specialties:** ${f.specialties.map((s) => `[${s.fields.name}](${md(`/find-a-physician?specialty=${s.fields.slug}`)})`).join(", ")}`,
      f.phone && `- **Appointments:** ${f.phone}`,
      f.acceptingNewPatients && "- Accepting new patients",
      f.onlineScheduling && "- Online scheduling available",
    ].filter(Boolean).join("\n"),
    richText(f.bio),
    f.clinicalInterests?.length && join("## Clinical interests", f.clinicalInterests.map((c) => `- ${c}`).join("\n")),
    loc && join("## Location", `[${loc.fields.name}](${md(`/find-a-location/${loc.fields.slug}`)})  \n${loc.fields.address1 || ""}  \n${loc.fields.city}, ${loc.fields.state} ${loc.fields.zip}`),
    f.otherLocations?.length && join("## Other locations", f.otherLocations.map(locationLine).join("\n")),
    facts.some(([, v]) => v) && join("## Education & background", facts.filter(([, v]) => v).map(([k, v]) => `- **${k}:** ${v!.replace(/\n/g, "; ")}`).join("\n")),
  );
}

async function locationMd(slug: string) {
  const l = await getLocation(slug);
  if (!l) return null;
  const f = l.fields;
  const doctors = await getPhysiciansAtLocation(l.sys.id);
  const address = [f.address1, f.address2, `${f.city || ""}, ${f.state || ""} ${f.zip || ""}`].filter(Boolean).join("  \n");
  return join(
    frontmatter(f.name, `${SITE_URL}/find-a-location/${slug}`, f.summary),
    `# ${f.name}`,
    img(f.image),
    f.summary,
    [
      `- **Address:** ${address.replace(/ {2}\n/g, ", ")}`,
      f.phone && `- **Phone:** ${f.phone}`,
      f.locationTypes?.length && `- **Type of care:** ${f.locationTypes.map((t) => `[${t}](${md(`/find-a-location?type=${encodeURIComponent(t)}`)})`).join(", ")}`,
      f.geo && `- **Directions:** https://www.google.com/maps/dir/?api=1&destination=${f.geo.lat},${f.geo.lon}`,
    ].filter(Boolean).join("\n"),
    f.hours && join("## Hours", f.hours.replace(/\n/g, "  \n")),
    richText(f.body),
    f.services?.length && join("## Services", f.services.map((s) => `- [${s.fields.name}](${md(`/find-a-physician?specialty=${s.fields.slug}`)})`).join("\n")),
    doctors.length > 0 && join("## Doctors at this location", doctors.map(physicianLine).join("\n")),
  );
}

async function pageMd(slug: string, path: string, params: SearchParams) {
  const page = await getPage(slug);
  if (!page) return null;
  const f = page.fields;
  return join(frontmatter(f.seoTitle || f.title, `${SITE_URL}${path}`, f.seoDescription), await sectionsMd(f.sections, params));
}

const KEYS: (keyof SearchParams)[] = ["q", "specialty", "city", "online", "type", "near", "page"];

/** Markdown for a site path ("/", "/find-a-location/hinsdale", …), or null if there is no such page. */
export async function markdownFor(path: string, search: URLSearchParams) {
  const params: SearchParams = Object.fromEntries(KEYS.map((k) => [k, search.get(k)?.slice(0, 200) || undefined]));
  const clean = `/${path.replace(/^\/+|\/+$/g, "")}`;
  let m: RegExpMatchArray | null;
  if (clean === "/" || clean === "/index") return pageMd("home", "/", params);
  if ((m = clean.match(/^\/find-a-physician\/physician\/([\w-]+)$/))) return physicianMd(m[1]);
  if ((m = clean.match(/^\/find-a-location\/([\w-]+)$/))) return locationMd(m[1]);
  return pageMd(clean.slice(1), clean, params);
}

/** Path of the Markdown version of a page, for <link rel="alternate" type="text/markdown">. */
export const markdownPath = (path: string) => (path === "/" ? "/index.md" : `${path}.md`);
