"use client";

// Loads the Salesforce Interactions SDK (when Site settings has a beacon URL) and the Braze
// Web SDK (when it has a Braze API key + endpoint),
// sends a pageView on every route change and tracks Brand Chat turns.
// Render inside <Suspense> (usePathname/useSearchParams).
import { usePathname, useSearchParams } from "next/navigation";
import { useEffect } from "react";
import { configureTracking, pageType, track } from "@/lib/tracking";
import { getPersona, isAgentBrowser, personaFromChat, setPersona } from "@/lib/persona";
import { configureBraze } from "@/lib/braze";

type ConciergeDetail = { role?: string; text?: string; recommendations?: { url?: string; title?: string; reason?: string }[] };

type BrazeConfig = { apiKey?: string; endpoint?: string; placement?: string };

export default function Tracking({ site, beaconUrl, braze = {} }: { site: string; beaconUrl?: string; braze?: BrazeConfig }) {
  const path = usePathname();
  const params = new URLSearchParams(useSearchParams());
  params.delete("demo"); // the inspector and Braze simulation flags are not visitor behavior
  params.delete("braze");
  const personaParam = params.get("persona"); // ?persona=<key> sets the demo persona (tracked as personaSelect)
  params.delete("persona");
  const query = params.toString();

  useEffect(() => configureTracking({ site, beaconUrl }), [site, beaconUrl]);
  const { apiKey, endpoint, placement } = braze;
  useEffect(() => { configureBraze({ apiKey, endpoint, placement, persona: getPersona }); }, [apiKey, endpoint, placement]);

  useEffect(() => {
    track("pageView", { path, query, pageType: pageType(path), referrer: document.referrer || undefined });
  }, [path, query]);

  useEffect(() => {
    if (personaParam) setPersona(personaParam, "url");
    // A general visitor driven by an AI agent / automated browser becomes the Personal Agent persona.
    else if (!getPersona() && isAgentBrowser()) setPersona("agent", "agent");
  }, [personaParam]);

  useEffect(() => {
    // Chat text can hold health details, so only the turn and the pages recommended are tracked.
    const onTurn = (e: Event) => {
      const d = (e as CustomEvent<ConciergeDetail>).detail || {};
      const recs = (d.recommendations || []).map((r) => r.url || r.title).filter(Boolean);
      track("conciergeTurn", { role: d.role, recommendationCount: recs.length, recommendations: recs.slice(0, 5).join(" | ") });
      // A general visitor whose answer is about cancer, heart care or pregnancy moves into that
      // persona (only the persona key is tracked). A persona picked in ?demo is never overridden.
      if (d.role === "assistant" && !getPersona()) {
        const inferred = personaFromChat([d.text || "", ...(d.recommendations || []).flatMap((r) => [r.url || "", r.title || "", r.reason || ""])]);
        if (inferred) setPersona(inferred, "chat");
      }
    };
    document.addEventListener("brand-chat:message", onTurn);
    return () => document.removeEventListener("brand-chat:message", onTurn);
  }, []);

  return null;
}
