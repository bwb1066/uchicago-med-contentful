"use client";

// Sends one event when a page/section renders (e.g. physicianView, search).
import { useEffect } from "react";
import { track, type EventType, type TrackFields } from "@/lib/tracking";

export default function TrackView({ event, fields }: { event: EventType; fields: TrackFields }) {
  const key = JSON.stringify(fields);
  useEffect(() => {
    // Next tick, so the layout's pageView for this route is logged first (child effects run before parent ones).
    const t = setTimeout(() => track(event, JSON.parse(key)));
    return () => clearTimeout(t);
  }, [event, key]);
  return null;
}
