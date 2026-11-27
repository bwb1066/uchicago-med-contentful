"use client";

// Shows the panel for the visitor's current persona (all panels are server-rendered;
// the server and first paint show "general").
import { useSyncExternalStore, type ReactNode } from "react";
import { getPersona, getServerPersona, subscribePersona } from "@/lib/persona";

type Props = { title?: string; personas: { key: string; label: string }[]; panels: ReactNode[] };

export default function PersonaPanels({ title, personas, panels }: Props) {
  const persona = useSyncExternalStore(subscribePersona, getPersona, getServerPersona);
  const keys = personas.map((p) => p.key);
  let i = keys.indexOf(persona || "general");
  if (i < 0) i = Math.max(0, keys.indexOf("general"));
  const active = personas[i];
  return (
    <section className="section persona-spotlight" data-persona={active?.key}>
      <div className="container">
        {title && (
          <p className="persona-eyebrow">
            {title}
            {active && active.key !== "general" && <span className="persona-chip">For: {active.label}</span>}
          </p>
        )}
        {panels.map((panel, j) => (
          <div key={keys[j]} className="persona-panel" hidden={j !== i} aria-live={j === i ? "polite" : undefined}>
            {panel}
          </div>
        ))}
      </div>
    </section>
  );
}
