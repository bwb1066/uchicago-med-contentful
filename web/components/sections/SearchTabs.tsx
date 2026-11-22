"use client";

import Link from "next/link";
import { useState } from "react";
import SearchForm from "../SearchForm";
import type { FormField } from "@/lib/types";

export interface TabForm { id: string; title: string; action: string; submitLabel: string; viewAllLabel?: string; fields: FormField["fields"][] }

export default function SearchTabs({ heading, forms }: { heading?: string; forms: TabForm[] }) {
  const [active, setActive] = useState(0);
  const f = forms[active];
  if (!f) return null;
  return (
    <div className="hero-search">
      {heading && <h2>{heading}</h2>}
      <div className="tabs-list" role="tablist">
        {forms.map((t, i) => (
          <button key={t.id} role="tab" id={`tab-${t.id}`} aria-selected={i === active} aria-controls={`panel-${t.id}`} onClick={() => setActive(i)}>
            {t.title}
          </button>
        ))}
      </div>
      <div role="tabpanel" id={`panel-${f.id}`} aria-labelledby={`tab-${f.id}`}>
        <SearchForm key={f.id} id={f.id} action={f.action} submitLabel={f.submitLabel} fields={f.fields} layout="row" />
        {f.viewAllLabel && <Link className="view-all" href={f.action}>{f.viewAllLabel}</Link>}
      </div>
    </div>
  );
}
