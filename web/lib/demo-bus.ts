// Mirrors every tracked event and Braze call to the other tabs of this site (BroadcastChannel,
// same browser and origin only), so a ?demo panel in one tab can show what an AI agent is
// doing in another tab that has no panel to click on. Client-only.

export type BusKind = "sf" | "braze";
export interface RemoteEntry<T = unknown> { tab: string; persona: string; kind: BusKind; entry: T }

const TAB = Math.random().toString(36).slice(2, 7);
const remote: RemoteEntry[] = [];
const listeners = new Set<() => void>();
let channel: BroadcastChannel | null | undefined;
let version = 0;

function open() {
  if (channel === undefined) {
    channel = typeof BroadcastChannel === "undefined" ? null : new BroadcastChannel("ucm-demo");
    channel?.addEventListener("message", (m: MessageEvent<RemoteEntry>) => {
      remote.push(m.data);
      if (remote.length > 400) remote.shift();
      version++;
      listeners.forEach((fn) => fn());
    });
  }
  return channel;
}

function tabPersona() {
  try {
    return sessionStorage.getItem("ucm_persona") || "general";
  } catch {
    return "general";
  }
}

/** Called for each new event / Braze call in this tab. */
export function broadcast(kind: BusKind, entry: object) {
  try {
    open()?.postMessage({ tab: TAB, persona: tabPersona(), kind, entry });
  } catch {
    // a closed or unsupported channel never breaks tracking
  }
}

export const getRemote = () => remote;
export const getRemoteVersion = () => version;
export const subscribeRemote = (fn: () => void) => { open(); listeners.add(fn); return () => { listeners.delete(fn); }; };
