// The visitor's demo persona (a Contentful persona key; "" = general). Client-only.
// Set from the ?demo panel or a ?persona=<key> link, kept for the browser session,
// and read by persona-aware sections through useSyncExternalStore.
import { track } from "./tracking";

const KEY = "ucm_persona";
const listeners = new Set<() => void>();
let current: string | undefined;

function read() {
  try {
    return sessionStorage.getItem(KEY) || "";
  } catch {
    return "";
  }
}

export const getPersona = () => (current ??= read());
/** Server render and hydration always show the general view. */
export const getServerPersona = () => "";
export const subscribePersona = (fn: () => void) => { listeners.add(fn); return () => { listeners.delete(fn); }; };

export function setPersona(key: string, source: "demo" | "url") {
  const next = key === "general" ? "" : key;
  if (next === getPersona()) return;
  current = next;
  try {
    if (next) sessionStorage.setItem(KEY, next);
    else sessionStorage.removeItem(KEY);
  } catch {
    // storage blocked: the persona still applies until the page is reloaded
  }
  listeners.forEach((fn) => fn());
  track("personaSelect", { persona: next || "general", source });
  // Visit alerts (VisitBeacon) report this as a block event.
  document.dispatchEvent(new CustomEvent("beacon:event", { detail: { label: `Persona: ${next || "general"}` } }));
}
