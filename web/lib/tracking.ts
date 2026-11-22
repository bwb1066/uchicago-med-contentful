// Behavioral tracking to Salesforce Data Cloud via the Salesforce Interactions SDK.
// Inert until Site settings has a beacon URL: events are still captured in an
// in-memory log so the ?demo panel shows exactly what would be sent.
// Client-only (call from effects / event handlers).

/** Every event this site sends. Keep in sync with the Data Cloud website connector schema. */
export const EVENT_TYPES = {
  pageView: "Any page (path, pageType, query)",
  physicianView: "Doctor profile viewed",
  locationView: "Location page viewed",
  search: "Directory or site search run",
  formSubmit: "Submission form sent (form id only, never the fields)",
  conciergeOpen: "Brand Concierge opened",
  conciergeTurn: "Concierge chat turn (role + recommended pages, never the chat text)",
} as const;
export type EventType = keyof typeof EVENT_TYPES;

export type TrackFields = Record<string, string | number | boolean | undefined>;
export type Status = "captured" | "queued" | "sent" | "opted-out";
export interface TrackedEvent { id: number; at: string; eventType: EventType; payload: object; status: Status }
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
  const clean = Object.fromEntries(Object.entries(fields).filter(([, v]) => v !== undefined && v !== ""));
  const e: TrackedEvent = {
    id: nextId++, at: new Date().toISOString(), eventType,
    payload: { interaction: { name: eventType, eventType, site, ...clean } },
    status: sdk === "loading" ? "queued" : sdk === "opted-out" ? "opted-out" : "captured",
  };
  if (sdk === "ready") send(e);
  log.push(e);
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
