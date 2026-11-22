"use client";

// ?demo inspector: lists every tracked event and its Salesforce Interactions payload,
// whether or not the SDK is configured. ?demo turns it on for the session, ?demo=off hides it.
import { useEffect, useState, useSyncExternalStore } from "react";
import { EVENTS, getLog, getSdkState, getVersion, subscribe, type SdkState } from "@/lib/tracking";

const FLAG = "sf_demo";
const STATE_LABEL: Record<SdkState, string> = {
  off: "Not connected: events are captured here only",
  loading: "Loading Salesforce Interactions SDK…",
  ready: "Connected: events are sent to Data Cloud",
  "opted-out": "Visitor opted out (Global Privacy Control): nothing is sent",
  error: "SDK failed to load: events are captured here only",
};

function useDemoFlag() {
  const [on, setOn] = useState(false);
  useEffect(() => {
    const p = new URLSearchParams(location.search).get("demo");
    try {
      if (p === "off") sessionStorage.removeItem(FLAG);
      else if (p !== null) sessionStorage.setItem(FLAG, "1");
      // eslint-disable-next-line react-hooks/set-state-in-effect -- reads browser-only state after hydration
      setOn(p !== null ? p !== "off" : sessionStorage.getItem(FLAG) === "1");
    } catch {
      setOn(p !== null && p !== "off");
    }
  }, []);
  return on;
}

export default function DemoPanel() {
  const on = useDemoFlag();
  const [open, setOpen] = useState(true);
  const version = useSyncExternalStore(subscribe, getVersion, () => 0);
  if (!on) return null;
  const log = getLog();
  const state = getSdkState();
  return (
    <aside className={`sf-demo ${open ? "open" : ""}`} aria-label="Tracking inspector" data-version={version}>
      <button type="button" className="sf-demo-toggle" onClick={() => setOpen(!open)} aria-expanded={open}>
        Data Cloud events <span className="sf-demo-count">{log.length}</span>
      </button>
      {open && (
        <div className="sf-demo-body">
          <p className={`sf-demo-state ${state}`}>{STATE_LABEL[state]}</p>
          {log.length === 0 && <p className="muted">No events yet.</p>}
          <ol reversed>
            {[...log].reverse().map((e) => (
              <li key={e.id}>
                <details>
                  <summary>
                    <strong>{e.eventType}</strong> <span className={`sf-demo-status ${e.status}`}>{e.status}</span>
                    {e.undeclared.length > 0 && <span className="sf-demo-status warn">schema</span>}
                    <span className="muted"> {e.at.slice(11, 19)}</span>
                  </summary>
                  <p className="muted">{EVENTS[e.eventType].description}</p>
                  {e.undeclared.length > 0 && <p className="form-message err">Not in the Data Cloud schema (dropped): {e.undeclared.join(", ")}</p>}
                  <pre>{JSON.stringify(e.payload, null, 2)}</pre>
                </details>
              </li>
            ))}
          </ol>
        </div>
      )}
    </aside>
  );
}
