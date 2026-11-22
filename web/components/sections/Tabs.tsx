"use client";

import { useState, type ReactNode } from "react";

/** Client shell for the Tabs and Carousel sections; panels are server-rendered. */
export default function TabsShell({ title, labels, panels, carousel }: { title?: string; labels: string[]; panels: ReactNode[]; carousel?: boolean }) {
  const [i, setI] = useState(0);
  const n = panels.length;
  return (
    <section className="section">
      <div className="container">
        {title && <h2>{title}</h2>}
        {!carousel && (
          <div className="tabs-list" role="tablist">
            {labels.map((l, k) => <button key={l + k} role="tab" aria-selected={k === i} onClick={() => setI(k)}>{l}</button>)}
          </div>
        )}
        <div role={carousel ? "group" : "tabpanel"} aria-roledescription={carousel ? "carousel" : undefined}>{panels[i]}</div>
        {carousel && n > 1 && (
          <div className="pager">
            <button className="btn btn-outline" onClick={() => setI((i - 1 + n) % n)} aria-label="Previous slide">←</button>
            <span className="muted">{i + 1} / {n}</span>
            <button className="btn btn-outline" onClick={() => setI((i + 1) % n)} aria-label="Next slide">→</button>
          </div>
        )}
      </div>
    </section>
  );
}
