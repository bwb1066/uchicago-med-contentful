// Behavioral tracking to Salesforce Data Cloud via the Salesforce Interactions SDK.
// Inert until Site settings has a beacon URL: events are still captured in an
// in-memory log so the ?demo panel shows exactly what would be sent.
// Client-only (call from effects / event handlers). Every event also goes to Braze (lib/braze.ts).
import { brazeTrack } from "./braze";
import { broadcast } from "./demo-bus";

/**
 * Every event this site sends and its fields: the single source for both track() and the
 * Data Cloud website connector schema (`npm run sf-schema` → salesforce/web-connector-schema.json).
 * Data Cloud only accepts Text / Number / DateTime, so booleans are sent as "true"/"false".
 * After the schema is uploaded, fields can be added but never renamed, retyped or removed.
 */
export const EVENTS = {
  pageView: { label: "Page view", description: "Any page (path, pageType, query)",
    fields: { path: "Text", query: "Text", pageType: "Text", referrer: "Text" } },
  physicianView: { label: "Physician view", description: "Doctor profile viewed",
    fields: { physicianSlug: "Text", physicianName: "Text", specialties: "Text", locationSlug: "Text", onlineScheduling: "Text" } },
  locationView: { label: "Location view", description: "Location page viewed",
    fields: { locationSlug: "Text", locationName: "Text", city: "Text", locationTypes: "Text" } },
  search: { label: "Search", description: "Directory or site search run",
    fields: { directory: "Text", q: "Text", specialty: "Text", city: "Text", type: "Text", near: "Text", online: "Text", page: "Text", resultCount: "Number" } },
  formSubmit: { label: "Form submit", description: "Submission form sent (form id only, never the fields)",
    fields: { formId: "Text" } },
  conciergeOpen: { label: "Concierge open", description: "Brand Chat opened", fields: {} },
  conciergeTurn: { label: "Concierge turn", description: "Concierge chat turn (role + recommended pages)",
    fields: { role: "Text", recommendationCount: "Number", recommendations: "Text" } },
  personaSelect: { label: "Persona select", description: "Demo persona switched (?demo panel or ?persona= link)",
    fields: { persona: "Text", source: "Text" } },
} as const satisfies Record<string, { label: string; description: string; fields: Record<string, "Text" | "Number"> }>;
export type EventType = keyof typeof EVENTS;
/** Sent on every event, besides what the SDK adds itself (deviceId, eventId, dateTime, sessionId, source*). */
export const COMMON_FIELDS = { site: "Text" } as const;

export type TrackFields = Record<string, string | number | boolean | undefined>;
export type Status = "captured" | "queued" | "sent" | "opted-out";
export interface TrackedEvent { id: number; at: string; eventType: EventType; payload: object; status: Status; undeclared: string[] }
export type SdkState = "off" | "loading" | "ready" | "opted-out" | "error";

type SFI = {
  init(o: object): Promise<void>;
  sendEvent(o: object): unknown;
  ConsentPurpose: { Tracking: string };
  ConsentStatus: { OptIn: string; OptOut: string };
};
declare global {
  interface Window { SalesforceInteractions?: SFI }
  interface Navigator { globalPrivacyControl?: boolean }
}

const log: TrackedEvent[] = [];
const listeners = new Set<() => void>();
let sdk: SdkState = "off";
let site = "";
let nextId = 1;
let version = 0;

const notify = () => { version++; listeners.forEach((fn) => fn()); };
/** Changes whenever the log or SDK state does (useSyncExternalStore snapshot). */
export const getVersion = () => version;
export const subscribe = (fn: () => void) => { listeners.add(fn); return () => { listeners.delete(fn); }; };
export const getLog = () => log;
export const getSdkState = () => sdk;

function send(e: TrackedEvent) {
  try {
    window.SalesforceInteractions!.sendEvent(e.payload);
    e.status = "sent";
  } catch {
    e.status = "captured";
  }
}

/** Load + init the SDK once. Global Privacy Control signals opt the visitor out. */
export function configureTracking(opts: { site: string; beaconUrl?: string }) {
  site = opts.site;
  if (!opts.beaconUrl || sdk !== "off") return;
  sdk = "loading";
  notify();
  const script = document.createElement("script");
  script.src = opts.beaconUrl;
  script.async = true;
  script.onload = async () => {
    const SI = window.SalesforceInteractions;
    if (!SI) { sdk = "error"; notify(); return; }
    const optOut = navigator.globalPrivacyControl === true;
    try {
      await SI.init({
        consents: [{ provider: site, purpose: SI.ConsentPurpose.Tracking, status: optOut ? SI.ConsentStatus.OptOut : SI.ConsentStatus.OptIn }],
      });
      sdk = optOut ? "opted-out" : "ready";
    } catch {
      sdk = "error";
    }
    log.filter((e) => e.status === "queued").forEach((e) => (sdk === "ready" ? send(e) : (e.status = sdk === "opted-out" ? "opted-out" : "captured")));
    notify();
  };
  script.onerror = () => {
    sdk = "error";
    log.filter((e) => e.status === "queued").forEach((e) => (e.status = "captured"));
    notify();
  };
  document.head.appendChild(script);
}

/** Send one interaction. Undefined/empty fields are dropped; `site` is added to every event. */
export function track(eventType: EventType, fields: TrackFields = {}) {
  const clean = Object.fromEntries(Object.entries(fields)
    .filter(([, v]) => v !== undefined && v !== "")
    .map(([k, v]) => [k, typeof v === "boolean" ? String(v) : v]));
  // Fields missing from the schema are dropped by Data Cloud; flag them in ?demo.
  const declared: Record<string, string> = EVENTS[eventType].fields;
  const undeclared = Object.keys(clean).filter((k) => !(k in declared));
  const e: TrackedEvent = {
    id: nextId++, at: new Date().toISOString(), eventType,
    payload: { interaction: { name: eventType, eventType, site, ...clean } },
    status: sdk === "loading" ? "queued" : sdk === "opted-out" ? "opted-out" : "captured",
    undeclared,
  };
  if (sdk === "ready") send(e);
  brazeTrack(eventType, clean);
  log.push(e);
  broadcast("sf", e);
  if (log.length > 200) log.shift();
  notify();
}

/** Coarse page type from a path, for pageView events. */
export function pageType(path: string) {
  if (path === "/") return "home";
  if (path.startsWith("/find-a-physician/physician/")) return "physicianProfile";
  if (path.startsWith("/find-a-physician")) return "physicianDirectory";
  if (path.startsWith("/find-a-location/")) return "locationProfile";
  if (path.startsWith("/find-a-location")) return "locationDirectory";
  if (path.startsWith("/search")) return "search";
  return "other";
}
