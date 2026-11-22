"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type ReactNode } from "react";
import Icon from "./Icon";

export interface MenuItem { id: string; label: string; url?: string; icon?: string; variant?: string; children?: MenuItem[] }

const A = ({ item, className }: { item: MenuItem; className?: string }) =>
  item.url?.startsWith("/") ? <Link href={item.url} className={className}>{item.label}</Link> : <a href={item.url} className={className}>{item.label}</a>;

export default function MegaMenu({ items, utility, search }: { items: MenuItem[]; utility: MenuItem[]; search?: ReactNode }) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [open, setOpen] = useState<string | null>(null);
  const ref = useRef<HTMLDivElement>(null);

  // Close menus on link click, outside click and Escape
  const onNavClick = (e: React.MouseEvent) => { if ((e.target as HTMLElement).closest("a")) { setOpen(null); setMobileOpen(false); } };
  useEffect(() => {
    const onDoc = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) setOpen(null); };
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") { setOpen(null); setMobileOpen(false); } };
    document.addEventListener("click", onDoc);
    document.addEventListener("keydown", onKey);
    return () => { document.removeEventListener("click", onDoc); document.removeEventListener("keydown", onKey); };
  }, []);

  return (
    <div ref={ref}>
      <button className="menu-toggle" aria-expanded={mobileOpen} aria-controls="primary-nav" onClick={() => setMobileOpen((v) => !v)}>
        <span className="visually-hidden">{mobileOpen ? "Close menu" : "Open menu"}</span>
        <svg aria-hidden="true" width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
          {mobileOpen ? <path d="M6 6l12 12M18 6L6 18" /> : <path d="M4 7h16M4 12h16M4 17h16" />}
        </svg>
      </button>
      <nav id="primary-nav" className={`primary-nav ${mobileOpen ? "open" : ""}`} aria-label="Main navigation" onClick={onNavClick}>
        {search && <div className="mobile-search">{search}</div>}
        <ul>
          {items.map((top) => {
            const isOpen = open === top.id;
            const leads = (top.children || []).filter((c) => !c.children?.length);
            const groups = (top.children || []).filter((c) => c.children?.length);
            return (
              <li key={top.id}>
                <button className="nav-top" aria-expanded={isOpen} aria-controls={`mega-${top.id}`} onClick={() => setOpen(isOpen ? null : top.id)}>
                  {top.label}
                  <svg className="chev" aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3"><path d="M6 9l6 6 6-6" /></svg>
                </button>
                <div id={`mega-${top.id}`} className={`mega ${isOpen ? "open" : ""}`}>
                  <div className="mega-grid">
                    {leads.length > 0 && (
                      <ul>
                        {leads.map((l) => <li key={l.id} className="mega-lead"><A item={l} /></li>)}
                      </ul>
                    )}
                    {groups.map((g) => (
                      <div key={g.id}>
                        <h3>{g.url ? <A item={g} /> : g.label}</h3>
                        <ul>{g.children!.map((l) => <li key={l.id}><A item={l} /></li>)}</ul>
                      </div>
                    ))}
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
        <div className="mobile-eyebrow">
          {utility.map((u) => (
            <a key={u.id} href={u.url} className={u.variant ? `m-${u.variant}` : undefined}><Icon name={u.icon} />{u.label}</a>
          ))}
        </div>
      </nav>
    </div>
  );
}
