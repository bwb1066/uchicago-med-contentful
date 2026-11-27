"use client";

// Loads the Salesforce Interactions SDK (when Site settings has a beacon URL),
// sends a pageView on every route change and tracks Brand Concierge chat turns.
// Render inside <Suspense> (usePathname/useSearchParams).
import { usePathname, useSearchParams } from "next/navigation";
import { useEffect } from "react";
import { configureTracking, pageType, track } from "@/lib/tracking";
import { setPersona } from "@/lib/persona";

type ConciergeDetail = { role?: string; recommendations?: { url?: string; title?: string }[] };

export default function Tracking({ site, beaconUrl }: { site: string; beaconUrl?: string }) {
  const path = usePathname();
  const params = new URLSearchParams(useSearchParams());
  params.delete("demo"); // the inspector flag is not visitor behavior
  const personaParam = params.get("persona"); // ?persona=<key> sets the demo persona (tracked as personaSelect)
  params.delete("persona");
  const query = params.toString();

  useEffect(() => configureTracking({ site, beaconUrl }), [site, beaconUrl]);

  useEffect(() => {
    track("pageView", { path, query, pageType: pageType(path), referrer: document.referrer || undefined });
  }, [path, query]);

  useEffect(() => {
    if (personaParam) setPersona(personaParam, "url");
  }, [personaParam]);

  useEffect(() => {
    // Chat text can hold health details, so only the turn and the pages recommended are tracked.
    const onTurn = (e: Event) => {
      const d = (e as CustomEvent<ConciergeDetail>).detail || {};
      const recs = (d.recommendations || []).map((r) => r.url || r.title).filter(Boolean);
      track("conciergeTurn", { role: d.role, recommendationCount: recs.length, recommendations: recs.slice(0, 5).join(" | ") });
    };
    document.addEventListener("brand-concierge:message", onTurn);
    return () => document.removeEventListener("brand-concierge:message", onTurn);
  }, []);

  return null;
}
