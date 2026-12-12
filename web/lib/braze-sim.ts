// Simulated Braze Banner decisions for demos without an editable Braze workspace
// (?braze=on turns it on for the session, ?braze=off turns it off; live keys always win).
// It stands in for one Banner campaign on the "Recommended for you" placement:
// - a visitor with a demo persona is in that persona's segment (demo_persona = <key>)
//   and gets its spotlight;
// - a general visitor gets Intelligent Selection: Thompson sampling over every spotlight,
//   learning from the impressions and clicks counted here (kept in localStorage so the
//   learning carries across demo runs; "Reset learning" in ?demo clears it).
// Nothing is sent anywhere. Client-only.

const FLAG = "braze_sim";
const STATS = "braze_sim_stats";
export const SIM_PLACEMENT = "home-recommended (simulated)";

export type SimStats = Record<string, { impressions: number; clicks: number }>;

/** Reads (and applies) ?braze=on / ?braze=off. */
export function simRequested() {
  try {
    const p = new URLSearchParams(location.search).get("braze");
    if (p === "on") sessionStorage.setItem(FLAG, "1");
    if (p === "off") sessionStorage.removeItem(FLAG);
    return sessionStorage.getItem(FLAG) === "1";
  } catch {
    return new URLSearchParams(location.search).get("braze") === "on";
  }
}

export function getSimStats(): SimStats {
  try {
    return JSON.parse(localStorage.getItem(STATS) || "{}");
  } catch {
    return {};
  }
}
function saveSimStats(s: SimStats) {
  try { localStorage.setItem(STATS, JSON.stringify(s)); } catch { /* storage blocked: learning lasts until reload */ }
}
export function resetSimStats() {
  try { localStorage.removeItem(STATS); } catch { /* nothing stored */ }
}
export function countSim(key: string, what: "impressions" | "clicks") {
  const s = getSimStats();
  s[key] ??= { impressions: 0, clicks: 0 };
  s[key][what]++;
  saveSimStats(s);
}

// Gamma(shape) by Marsaglia–Tsang; Beta(a, b) = X / (X + Y).
function gaussian() {
  let u = 0;
  while (!u) u = Math.random();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * Math.random());
}
function gamma(shape: number): number {
  if (shape < 1) return gamma(shape + 1) * Math.random() ** (1 / shape);
  const d = shape - 1 / 3, c = 1 / Math.sqrt(9 * d);
  for (;;) {
    let x, v;
    do { x = gaussian(); v = 1 + c * x; } while (v <= 0);
    v = v ** 3;
    const u = Math.random();
    if (Math.log(u) < 0.5 * x * x + d - d * v + d * Math.log(v)) return d * v;
  }
}
const beta = (a: number, b: number) => { const x = gamma(a); return x / (x + gamma(b)); };

/** One Banner decision for this visitor, with the reason the ?demo panel shows. */
export function simDecide(persona: string, spotlights: string[]) {
  if (persona && persona !== "general" && spotlights.includes(persona)) {
    return { spotlight: persona, detail: { rule: `segment demo_persona = ${persona}`, spotlight: persona } };
  }
  const stats = getSimStats();
  const draws = spotlights.map((key) => {
    const { impressions = 0, clicks = 0 } = stats[key] || {};
    const c = Math.min(clicks, impressions);
    return { key, impressions, clicks: c, sample: beta(c + 1, impressions - c + 1) };
  });
  draws.sort((a, b) => b.sample - a.sample);
  return {
    spotlight: draws[0]?.key || "general",
    detail: {
      rule: "Intelligent Selection (Thompson sampling)",
      spotlight: draws[0]?.key,
      draws: Object.fromEntries(draws.map((d) => [d.key, `${d.sample.toFixed(3)} (${d.clicks}/${d.impressions} clicks)`])),
    },
  };
}
