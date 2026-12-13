// Contentful data layer. Every reader is a 'use cache' function tagged
// "contentful" (revalidated by the /api/revalidate webhook). In Draft Mode the
// cache is bypassed and reads go to the Preview API instead of the Delivery API.
import { createClient, type ContentfulClientApi } from "contentful";
import { cacheLife, cacheTag } from "next/cache";
import { draftMode } from "next/headers";
import type { Location, Page, Persona, PersonaOption, Physician, SiteSettings, Specialty } from "./types";

const space = process.env.CONTENTFUL_SPACE_ID!;
const environment = process.env.CONTENTFUL_ENVIRONMENT || "master";

let delivery: ContentfulClientApi<undefined> | undefined;
let preview: ContentfulClientApi<undefined> | undefined;

async function client() {
  const { isEnabled } = await draftMode();
  if (isEnabled) {
    preview ??= createClient({ space, environment, accessToken: process.env.CONTENTFUL_PREVIEW_ACCESS_TOKEN!, host: "preview.contentful.com" });
    return preview.withoutUnresolvableLinks;
  }
  delivery ??= createClient({ space, environment, accessToken: process.env.CONTENTFUL_ACCESS_TOKEN! });
  return delivery.withoutUnresolvableLinks;
}

function tag() {
  cacheTag("contentful");
  cacheLife("minutes");
}

type Query = Record<string, string | number | boolean | undefined>;
async function entries<T>(query: Query): Promise<{ items: T[]; total: number }> {
  const c = await client();
  const res = await c.getEntries(Object.fromEntries(Object.entries(query).filter(([, v]) => v !== undefined && v !== "")));
  return { items: res.items as unknown as T[], total: res.total };
}

export async function getSiteSettings() {
  "use cache";
  tag();
  const { items } = await entries<SiteSettings>({ content_type: "siteSettings", include: 4, limit: 1 });
  return items[0];
}

export async function getPage(slug: string) {
  "use cache";
  tag();
  const { items } = await entries<Page>({ content_type: "page", "fields.slug": slug, include: 4, limit: 1 });
  return items[0];
}

/** Personas for the ?demo switcher: "general" first, then by label. */
export async function getPersonas(): Promise<PersonaOption[]> {
  "use cache";
  tag();
  const { items } = await entries<Persona>({ content_type: "persona", select: "fields.key,fields.label,fields.note", order: "fields.label", limit: 50 });
  return items
    .map((p) => ({ key: p.fields.key, label: p.fields.label, note: p.fields.note }))
    .sort((a, b) => Number(b.key === "general") - Number(a.key === "general"));
}

export async function getPhysician(slug: string) {
  "use cache";
  tag();
  const { items } = await entries<Physician>({ content_type: "physician", "fields.slug": slug, include: 2, limit: 1 });
  return items[0];
}

export async function getLocation(slug: string) {
  "use cache";
  tag();
  const { items } = await entries<Location>({ content_type: "location", "fields.slug": slug, include: 2, limit: 1 });
  return items[0];
}

export async function getPhysiciansAtLocation(locationId: string) {
  "use cache";
  tag();
  const { items } = await entries<Physician>({
    content_type: "physician", "fields.primaryLocation.sys.id": locationId, order: "fields.lastName", limit: 24, include: 1,
  });
  return items;
}

export async function getAllSlugs(contentType: "physician" | "location" | "page") {
  "use cache";
  tag();
  const { items } = await entries<{ fields: { slug: string } }>({ content_type: contentType, select: "fields.slug", limit: 1000 });
  return items.map((i) => i.fields.slug);
}

/** Lightweight lists for llms.txt. */
export async function getLlmsIndex() {
  "use cache";
  tag();
  const [settings, docs, locs] = await Promise.all([
    getSiteSettings(),
    entries<Physician>({ content_type: "physician", order: "fields.lastName", limit: 1000, include: 1, select: "fields.name,fields.slug,fields.specialties" }),
    entries<Location>({ content_type: "location", order: "fields.name", limit: 1000, select: "fields.name,fields.slug,fields.city" }),
  ]);
  return {
    siteName: settings?.fields.siteName || "UChicago Medicine",
    physicians: docs.items.map((p) => ({ name: p.fields.name, slug: p.fields.slug, specialties: p.fields.specialties?.map((s) => s.fields.name).join(", ") })),
    locations: locs.items.map((l) => ({ name: l.fields.name, slug: l.fields.slug, city: l.fields.city })),
  };
}

// ---- select options (driven by content + content model) ----
export async function getFilterOptions() {
  "use cache";
  tag();
  const c = await client();
  const [specs, locs, locationType] = await Promise.all([
    entries<Specialty>({ content_type: "specialty", "fields.featured": true, order: "fields.name", limit: 100 }),
    entries<Location>({ content_type: "location", select: "fields.city", limit: 1000 }),
    c.getContentType("location"),
  ]);
  const typesField = locationType.fields.find((f) => f.id === "locationTypes");
  const locationTypes = (typesField?.items?.validations?.find((v) => v.in)?.in as string[]) || [];
  const cities = [...new Set(locs.items.map((l) => l.fields.city).filter(Boolean) as string[])].sort();
  return {
    specialties: specs.items.map((s) => ({ value: s.fields.slug, label: s.fields.name })),
    cities: cities.map((c2) => ({ value: c2, label: c2 })),
    locationTypes: locationTypes.map((t) => ({ value: t, label: t })),
  };
}

// ---- search ----
export interface SearchParams { q?: string; specialty?: string; city?: string; online?: string; type?: string; near?: string; page?: string }

/** Resolve "City or ZIP" text to a point using our own location entries (no external geocoder). */
async function resolveNear(near: string) {
  const { items } = await entries<Location>({ content_type: "location", select: "fields.zip,fields.city,fields.geo", limit: 1000 });
  const withGeo = items.filter((l) => l.fields.geo);
  const text = near.trim().toLowerCase();
  if (/^\d{5}$/.test(text)) {
    const n = Number(text);
    const best = withGeo.reduce<Location | undefined>((b, l) => {
      const d = Math.abs(Number(l.fields.zip?.slice(0, 5)) - n);
      return !b || d < Math.abs(Number(b.fields.zip?.slice(0, 5)) - n) ? l : b;
    }, undefined);
    return best?.fields.geo;
  }
  const inCity = withGeo.filter((l) => l.fields.city?.toLowerCase() === text);
  if (!inCity.length) return undefined;
  return {
    lat: inCity.reduce((s, l) => s + l.fields.geo!.lat, 0) / inCity.length,
    lon: inCity.reduce((s, l) => s + l.fields.geo!.lon, 0) / inCity.length,
  };
}

export async function searchPhysicians(p: SearchParams, pageSize = 12) {
  "use cache";
  tag();
  const page = Math.max(1, Number(p.page) || 1);
  const query: Query = {
    content_type: "physician", include: 2, limit: pageSize, skip: (page - 1) * pageSize, order: "fields.lastName",
    query: p.q, "fields.onlineScheduling": p.online ? true : undefined,
  };
  if (p.specialty) {
    const { items } = await entries<Specialty>({ content_type: "specialty", "fields.slug": p.specialty, limit: 1 });
    query["fields.specialties.sys.id"] = items[0]?.sys.id || "none";
  }
  if (p.city) {
    query["fields.primaryLocation.sys.contentType.sys.id"] = "location";
    query["fields.primaryLocation.fields.city"] = p.city;
  }
  let nearNote: string | undefined;
  if (p.near) {
    const point = await resolveNear(p.near);
    if (point) {
      const { items } = await entries<Location>({ content_type: "location", "fields.geo[near]": `${point.lat},${point.lon}`, select: "sys.id", limit: 6 });
      query["fields.primaryLocation.sys.id[in]"] = items.map((l) => l.sys.id).join(",");
    } else nearNote = `We couldn't find "${p.near}", so results aren't filtered by distance.`;
  }
  const res = await entries<Physician>(query);
  // No doctor matches the words (e.g. "NHL"): show doctors in the specialties whose name or
  // "Conditions treated" match instead, and say so.
  if (p.q && !res.total && !p.specialty) {
    const { items: specs } = await entries<Specialty>({ content_type: "specialty", query: p.q, select: "sys.id,fields.name", limit: 10 });
    if (specs.length) {
      const fallback = await entries<Physician>({ ...query, query: undefined, "fields.specialties.sys.id[in]": specs.map((s) => s.sys.id).join(",") });
      if (fallback.total) {
        const names = specs.map((s) => s.fields.name).join(", ");
        return { ...fallback, page, pageSize, nearNote, matchNote: `No doctors matched "${p.q}" directly, so these are doctors in ${names}, the ${specs.length > 1 ? "specialties" : "specialty"} that ${specs.length > 1 ? "treat" : "treats"} it.` };
      }
    }
  }
  return { ...res, page, pageSize, nearNote, matchNote: undefined as string | undefined };
}

/** Site search: doctors, locations and specialties matching q (grouped). */
export async function searchAll(q: string, perGroup = 6) {
  "use cache";
  tag();
  if (!q.trim()) return { physicians: { items: [], total: 0 }, locations: { items: [], total: 0 }, specialties: { items: [], total: 0 } };
  const [physicians, locations, specialties] = await Promise.all([
    entries<Physician>({ content_type: "physician", query: q, include: 2, limit: perGroup }),
    entries<Location>({ content_type: "location", query: q, include: 1, limit: perGroup }),
    entries<Specialty>({ content_type: "specialty", query: q, order: "fields.name", limit: 12 }),
  ]);
  return { physicians, locations, specialties };
}

export async function searchLocations(p: SearchParams, pageSize = 12) {
  "use cache";
  tag();
  const page = Math.max(1, Number(p.page) || 1);
  const query: Query = {
    content_type: "location", include: 1, limit: pageSize, skip: (page - 1) * pageSize,
    query: p.q, "fields.locationTypes": p.type, "fields.city": p.city, order: "fields.name",
  };
  let nearNote: string | undefined;
  if (p.near) {
    const point = await resolveNear(p.near);
    if (point) {
      delete query.order; // [near] orders by distance
      query["fields.geo[near]"] = `${point.lat},${point.lon}`;
    } else nearNote = `We couldn't find "${p.near}", so results aren't sorted by distance.`;
  }
  const res = await entries<Location>(query);
  return { ...res, page, pageSize, nearNote };
}
