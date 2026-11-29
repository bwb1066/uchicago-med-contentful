"use client";

// Visit alerts: a few anonymous events to the visit-alerts Cloudflare Worker
// (~/Documents/work/visit-alerts), which pushes them to the owner's phone (Pushover).
// Only on the production host, never under automation, so previews and localhost stay quiet.
//
//   view    a page was visible for 3s (first page) or opened by client navigation
//   click   a .btn link or submit button, mailto/tel, or a link leaving the site
//   event   anything dispatched as `beacon:event` { label } (persona switches)
//   prompt  a concierge user prompt; the text is never sent (it can hold health details)
//   leave   the page was hidden/closed
// Render inside <Suspense> (usePathname).
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";

const ENDPOINT = "https://visit-alerts.bwb1066.workers.dev/e";
const VISIBLE_MS = 3000;

function send(type: string, data: Record<string, string> = {}) {
  const body = JSON.stringify({ type, path: location.pathname, title: document.title, ...data });
  try {
    navigator.sendBeacon(ENDPOINT, new Blob([body], { type: "text/plain" }));
  } catch {
    // never break the page
  }
}

function label(el: Element) {
  const a = el as HTMLAnchorElement;
  return (el.textContent || el.getAttribute("aria-label") || el.getAttribute("title") || "").trim() || a.href || "button";
}

function onClick(e: MouseEvent) {
  const t = e.target as Element | null;
  const submit = t?.closest?.('button[type="submit"], button.btn');
  if (submit) return send("click", { label: label(submit) });
  const a = t?.closest?.("a[href]") as HTMLAnchorElement | null;
  if (!a) return;
  const url = new URL(a.href, location.href);
  const leaves = !/^https?:$/.test(url.protocol) || url.host !== location.host;
  if (leaves || a.matches(".btn, [class*='btn-']")) send("click", { label: label(a) });
}

export default function VisitBeacon({ host }: { host: string }) {
  const path = usePathname();
  const started = useRef(false);
  const enabled = typeof window !== "undefined" && location.host === host && !host.startsWith("localhost") && !navigator.webdriver;

  // First page: wait until it has been visible for 3s (drops link scanners and previews),
  // then start listening.
  useEffect(() => {
    if (!enabled) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const cleanups: (() => void)[] = [];
    const on = (target: Document | Window, type: string, fn: (e: Event) => void, opts?: AddEventListenerOptions) => {
      target.addEventListener(type, fn, opts);
      cleanups.push(() => target.removeEventListener(type, fn, opts));
    };
    const start = () => {
      document.removeEventListener("visibilitychange", check);
      started.current = true;
      send("view");
      on(document, "click", onClick as (e: Event) => void, { capture: true });
      on(document, "beacon:event", (e) => {
        const l = (e as CustomEvent<{ label?: string }>).detail?.label;
        if (l) send("event", { label: l });
      });
      on(document, "brand-concierge:message", (e) => {
        if ((e as CustomEvent<{ role?: string }>).detail?.role === "user") send("prompt");
      });
      on(window, "pagehide", () => send("leave"));
    };
    function check() {
      clearTimeout(timer);
      if (document.visibilityState === "visible") timer = setTimeout(start, VISIBLE_MS);
    }
    document.addEventListener("visibilitychange", check);
    check();
    return () => {
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", check);
      cleanups.forEach((fn) => fn());
    };
  }, [enabled]);

  // Later pages (client-side navigation): report once the new title has rendered.
  useEffect(() => {
    if (!enabled || !started.current) return;
    const t = setTimeout(() => send("view"), 500);
    return () => clearTimeout(t);
  }, [enabled, path]);

  return null;
}
