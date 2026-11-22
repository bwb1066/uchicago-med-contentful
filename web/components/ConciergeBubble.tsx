"use client";

// Brand Concierge trigger: floating sparkle bubble, lower-right corner.
// Lazy-loads the shared multi-tenant widget on first click; the site key
// comes from the Site settings entry in Contentful.
import { useRef } from "react";
import { track } from "@/lib/tracking";

const WIDGET_BASE = "https://bwb1066.github.io/brand-concierge/widget/";
const WIDGET_URL = `${WIDGET_BASE}brand-concierge.js?v=commerce3`;
const SUPABASE_URL = "https://cyjquwhkmzyedkwuaffc.supabase.co";
// Public Supabase anon key for the shared backend (client-exposed by design; access is governed by RLS).
const ANON_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImN5anF1d2hrbXp5ZWRrd3VhZmZjIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzUwNjY4MjcsImV4cCI6MjA5MDY0MjgyN30.GkMBLXBZr9u34m4uI6ZR-2ZniLZD3RkjropjQw058k4";

type Widget = { init: (o: Record<string, unknown>) => void; default: (q?: string) => void };
const importExternal = new Function("u", "return import(u)") as (u: string) => Promise<Widget>;

export default function ConciergeBubble({ siteKey, siteName }: { siteKey: string; siteName: string }) {
  const mod = useRef<Widget | null>(null);
  async function open() {
    track("conciergeOpen");
    if (!mod.current) {
      mod.current = await importExternal(WIDGET_URL);
      mod.current.init({ supabaseUrl: SUPABASE_URL, anonKey: ANON_KEY, siteKey, showTrigger: false, widgetBase: WIDGET_BASE });
    }
    mod.current.default();
  }
  return (
    <button type="button" className="concierge-bubble" aria-label={`Ask AI: ${siteName} concierge`} onClick={open}>
      <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M9.937 15.5A2 2 0 0 0 8.5 14.063l-6.135-1.582a.5.5 0 0 1 0-.962L8.5 9.936A2 2 0 0 0 9.937 8.5l1.582-6.135a.5.5 0 0 1 .963 0L14.063 8.5A2 2 0 0 0 15.5 9.937l6.135 1.581a.5.5 0 0 1 0 .964L15.5 14.063a2 2 0 0 0-1.437 1.437l-1.582 6.135a.5.5 0 0 1-.963 0z" />
        <path d="M20 3v4" /><path d="M22 5h-4" /><path d="M4 17v2" /><path d="M5 18H3" />
      </svg>
      <span className="concierge-label">Ask AI</span>
    </button>
  );
}
