"use client";

// Shows one persona panel (all panels are server-rendered; the server and first paint show
// "general"). When the Braze Banner placement picks a spotlight (its `spotlight` property is a
// persona key), that panel wins and impressions/clicks go back to Braze; otherwise, and for
// Braze's control group, the visitor's demo persona decides.
import { useEffect, useSyncExternalStore, type ReactNode } from "react";
import { getPersona, getServerPersona, subscribePersona } from "@/lib/persona";
import { getBrazePick, logPickClick, logPickImpression, registerSpotlights, subscribeBraze } from "@/lib/braze";

type Props = { title?: string; personas: { key: string; label: string }[]; panels: ReactNode[] };

export default function PersonaPanels({ title, personas, panels }: Props) {
  const persona = useSyncExternalStore(subscribePersona, getPersona, getServerPersona);
  const pick = useSyncExternalStore(subscribeBraze, getBrazePick, () => null);
  const keys = personas.map((p) => p.key);
  const brazeIndex = pick && "spotlight" in pick ? keys.indexOf(pick.spotlight) : -1;
  let i = brazeIndex >= 0 ? brazeIndex : keys.indexOf(persona || "general");
  if (i < 0) i = Math.max(0, keys.indexOf("general"));
  const active = personas[i];
  const byBraze = brazeIndex >= 0;

  const keyList = keys.join(",");
  useEffect(() => registerSpotlights(keyList.split(",")), [keyList]);
  const simulated = byBraze && "simulated" in pick! && !!pick.simulated;
  const bannerId = byBraze ? pick!.bannerId : "";
  useEffect(() => { if (bannerId) logPickImpression(); }, [bannerId]);

  return (
    <section className="section persona-spotlight" data-persona={active?.key} data-picked-by={byBraze ? "braze" : "persona"}>
      <div className="container">
        {title && (
          <p className="persona-eyebrow">
            {title}
            {active && active.key !== "general" && <span className="persona-chip">For: {active.label}</span>}
            {byBraze && <span className="persona-chip braze">Picked by Braze{simulated ? " · simulated" : ""}</span>}
          </p>
        )}
        {panels.map((panel, j) => (
          <div
            key={keys[j]} className="persona-panel" hidden={j !== i} aria-live={j === i ? "polite" : undefined}
            onClickCapture={byBraze && j === i ? (e) => { if ((e.target as Element).closest("a")) logPickClick(); } : undefined}
          >
            {panel}
          </div>
        ))}
      </div>
    </section>
  );
}
