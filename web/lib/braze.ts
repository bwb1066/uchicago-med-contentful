// Braze Web SDK: the second destination for the tracking event catalog (lib/tracking.ts
// calls brazeTrack for every event) and the "Recommended for you" Banner placement, where
// a Braze campaign (BrazeAI Intelligent Selection across variants) picks which Contentful
// persona spotlight to show by setting the Banner's `spotlight` property to a persona key.
// Inert until Site settings has a Braze API key + SDK endpoint: calls are still captured
// in an in-memory log so the ?demo panel shows exactly what would be sent. Without keys,
// ?braze=on simulates the Banner campaign (lib/braze-sim.ts), clearly labeled. Client-only.
import type { Banner, BannersEvent } from "@braze/web-sdk";
import { countSim, simDecide, simRequested, SIM_PLACEMENT } from "./braze-sim";
import { broadcast } from "./demo-bus";

type Braze = typeof import("@braze/web-sdk");
export type BrazeState = "off" | "loading" | "ready" | "simulated" | "opted-out" | "error";
export type BrazeStatus = "captured" | "sent" | "simulated" | "opted-out";
export interface BrazeCall { id: number; at: string; kind: "event" | "attribute" | "banner"; name: string; detail: object; status: BrazeStatus }
/** What the Banner placement decided: a persona key, Braze's control group, or nothing yet. */
export type BrazePick = { spotlight: string; bannerId: string; simulated?: true } | { control: true; bannerId: string } | null;

/** Catalog events Braze doesn't get: page views would spend data points without driving a decision. */
const SKIP = new Set(["pageView"]);
/** Custom user attribute that Banner campaigns can target. */
export const PERSONA_ATTRIBUTE = "demo_persona";

const log: BrazeCall[] = [];
const listeners = new Set<() => void>();
let braze: Braze | undefined;
let state: BrazeState = "off";
let placement = "";
let banner: Banner | undefined;
let pick: BrazePick = null;
let pending = false; // a persona switch is waiting on a fresh Banner decision
let spotlights: string[] = []; // persona keys the section can show (simulation variants)
let getPersonaKey: () => string = () => "";
let simRun = 0;
let nextId = 1;
let version = 0;

const notify = () => { version++; listeners.forEach((fn) => fn()); };
export const getBrazeVersion = () => version;
export const subscribeBraze = (fn: () => void) => { listeners.add(fn); return () => { listeners.delete(fn); }; };
export const getBrazeLog = () => log;
export const getBrazeState = () => state;
/** The Banner's current pick, or null while a refresh is pending (sections then use the persona rule). */
export const getBrazePick = () => (pending ? null : pick);
export const getPlacement = () => placement;

function record(kind: BrazeCall["kind"], name: string, detail: object, sent: boolean) {
  const call: BrazeCall = {
    id: nextId++, at: new Date().toISOString(), kind, name, detail,
    status: state === "opted-out" ? "opted-out" : state === "simulated" ? "simulated" : sent ? "sent" : "captured",
  };
  log.push(call);
  broadcast("braze", call);
  if (log.length > 200) log.shift();
  notify();
}

/** Called by track() with the cleaned fields of every catalog event. */
export function brazeTrack(eventType: string, fields: Record<string, string | number | undefined>) {
  if (SKIP.has(eventType)) return;
  record("event", eventType, fields, state === "ready" && braze!.logCustomEvent(eventType, fields));
  if (eventType === "personaSelect") {
    const persona = String(fields.persona || "general");
    record("attribute", PERSONA_ATTRIBUTE, { value: persona },
      state === "ready" && !!braze!.getUser()?.setCustomUserAttribute(PERSONA_ATTRIBUTE, persona));
    refreshBanner();
  }
}

function readBanner(b: Banner | undefined) {
  banner = b;
  const spotlight = b && !b.isControl ? b.getStringProperty("spotlight") : null;
  pick = !b ? null : b.isControl ? { control: true, bannerId: b.id } : spotlight ? { spotlight, bannerId: b.id } : null;
  record("banner", "decision", b
    ? { placement, bannerId: b.id, control: b.isControl, spotlight: spotlight ?? (b.isControl ? undefined : "(no spotlight property)") }
    : { placement, result: "no banner for this visitor" }, true);
}

function refreshBanner() {
  if (state === "simulated") return simRefresh();
  if (state !== "ready" || !placement) return;
  pending = true;
  notify();
  const done = () => { pending = false; notify(); };
  braze!.requestBannersRefresh([placement], done, () => {
    record("banner", "refresh failed", { placement }, false);
    done();
  });
}

/** A simulated decision, after a short pause like a real refresh. */
function simRefresh() {
  if (!spotlights.length) return;
  const run = ++simRun;
  pending = true;
  notify();
  setTimeout(() => {
    if (run !== simRun) return;
    const d = simDecide(getPersonaKey(), spotlights);
    pick = { spotlight: d.spotlight, bannerId: `sim-${run}`, simulated: true };
    pending = false;
    record("banner", "decision", { placement: SIM_PLACEMENT, ...d.detail }, false);
  }, 350);
}

/** The persona keys the "Recommended for you" section can show; the first call starts the simulation. */
export function registerSpotlights(keys: string[]) {
  const first = !spotlights.length;
  spotlights = keys;
  if (first && state === "simulated") simRefresh();
}

/** The spotlight Braze picked was shown / clicked (so Intelligent Selection learns from it). */
export function logPickImpression() {
  if (state === "simulated" && pick && "spotlight" in pick) { countSim(pick.spotlight, "impressions"); notify(); }
  if (state === "ready" && placement && banner) braze!.logBannerImpressions([placement]);
}
export function logPickClick() {
  if (state === "simulated" && pick && "spotlight" in pick) { countSim(pick.spotlight, "clicks"); notify(); }
  if (state === "ready" && banner) braze!.logBannerClick(banner);
}

/** Learning counts changed (reset from the ?demo panel). */
export const notifyBraze = notify;

/** Load + initialize the SDK once. Global Privacy Control signals opt the visitor out. */
export async function configureBraze(opts: { apiKey?: string; endpoint?: string; placement?: string; persona: () => string }) {
  if (state !== "off") return;
  getPersonaKey = opts.persona;
  if (!opts.apiKey || !opts.endpoint) {
    if (simRequested()) {
      state = "simulated";
      placement = SIM_PLACEMENT;
      record("attribute", PERSONA_ATTRIBUTE, { value: opts.persona() || "general" }, false);
      simRefresh();
    }
    return;
  }
  if (navigator.globalPrivacyControl === true) { state = "opted-out"; notify(); return; }
  state = "loading";
  placement = opts.placement || "";
  notify();
  try {
    braze = await import("@braze/web-sdk");
    if (!braze.initialize(opts.apiKey, { baseUrl: opts.endpoint, enableLogging: location.search.includes("demo") })) throw new Error("init");
    if (placement) {
      braze.subscribeToBannersEvents((e: BannersEvent) => {
        if (e.type === "CACHE_REPLAY" || e.type === "DATA_UPDATED" || e.type === "CACHE_LOAD") readBanner(e.cacheSnapshot.banners[placement]);
      });
    }
    braze.getUser()?.setCustomUserAttribute(PERSONA_ATTRIBUTE, opts.persona() || "general");
    braze.openSession();
    state = "ready";
    refreshBanner();
  } catch {
    state = "error";
  }
  notify();
}
