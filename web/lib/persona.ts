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

export function setPersona(key: string, source: "demo" | "url" | "chat" | "agent") {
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

// Topic words per persona key, for reading intent from a Brand Chat answer.
const INTENT: Record<string, RegExp> = {
  cancer: /\b(cancers?|oncolog\w*|lymphomas?|leukemias?|myelomas?|tumou?rs?|hematolog\w*|chemotherapy|radiation therapy|bone marrow)\b/gi,
  heart: /\b(heart|cardio\w*|cardiac|arrhythmias?|valve)\b/gi,
  expecting: /\b(pregnan\w*|prenatal|obstetric\w*|childbirth|labor and delivery|maternity|birthing)\b/gi,
};

/**
 * The persona a chat answer points to: the assistant's reply plus the pages it recommended
 * (never the visitor's own words). Needs at least two topic words; most matches wins.
 */
export function personaFromChat(texts: string[]) {
  const all = texts.join(" ");
  let best = "", count = 1;
  for (const [key, re] of Object.entries(INTENT)) {
    const n = all.match(re)?.length || 0;
    if (n > count) { best = key; count = n; }
  }
  return best;
}

/** An automated browser (WebDriver/CDP automation flag) or an AI agent's user agent. */
export function isAgentBrowser() {
  return navigator.webdriver === true
    || /\b(ChatGPT|Claude|Anthropic|Perplexity|OAI-\w+|GPTBot|Operator|HeadlessChrome)\b/i.test(navigator.userAgent);
}
