import type { Agent, WatchEvent } from "./types";
import * as V from "./vault";
/** Wallet watching that continues after the app is closed. The server gets the wallet addresses, the limit, the agent's name and this browser's alert address. Nothing else. */
type Reply = { error?: string; ok?: boolean; why?: string; id?: string; token?: string; checked?: number | null; troubled?: boolean; events?: { signature: string; address: string; sol: number; failed: boolean; at: number }[] };
async function ask(body: object): Promise<Reply> {
  let r: Response;
  try { r = await fetch("/api/watch", { method: "POST", headers: { "content-type": "application/json" }, credentials: "omit", body: JSON.stringify(body), signal: AbortSignal.timeout(20_000) }); } catch { throw new Error("GhostAi did not answer. Check your connection and try again."); }
  const j = (await r.json().catch(() => ({}))) as Reply;
  if (!r.ok) throw new Error(j.error ?? "That did not work. Try again in a minute.");
  return j;
}
let state: Promise<string | null> | undefined;
/** The public alert key, or null while background watching is switched off. */
export const hostedKey = () => (state ??= fetch("/api/watch", { credentials: "omit" }).then((r) => r.json()).then((j) => (j.on ? (j.key as string) : null)).catch(() => { state = undefined; return null; }));

const ios = () => /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
/** Why this browser cannot get alerts, or null when it can. */
export function cannot(): string | null {
  if ("serviceWorker" in navigator && "PushManager" in window && "Notification" in window) return null;
  return ios() ? "On an iPhone or iPad, alerts work only from the Home Screen. In Safari tap Share, then Add to Home Screen, and open GhostAi from its icon. It starts with its own empty vault, so create your watcher there." : "This browser cannot show alerts from closed apps. Chrome, Edge, Firefox and Safari can.";
}
const bytes = (s: string) => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));
const b64 = (b: ArrayBuffer | null) => btoa(String.fromCharCode(...new Uint8Array(b!))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const settings = (a: Agent) => ({ name: a.name, addresses: a.watch?.addresses ?? [], minSol: a.watch?.minSol ?? 1 });

export async function startHosted(a: Agent) {
  const no = cannot(); if (no) throw new Error(no);
  if (!a.watch?.addresses.length) throw new Error("Add a wallet in this agent's settings first.");
  if ((await Notification.requestPermission()) !== "granted") throw new Error("Your browser blocked notifications for this site. Allow them in its site settings, then try again.");
  const key = await hostedKey(); if (!key) throw new Error("Background watching is switched off right now.");
  await navigator.serviceWorker.register("/sw.js");
  const reg = await navigator.serviceWorker.ready;
  let sub = await reg.pushManager.getSubscription();
  // A subscription made for an older key can never receive anything.
  if (sub && b64(sub.options.applicationServerKey) !== key) { await sub.unsubscribe(); sub = null; }
  try { sub ??= await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: bytes(key) }); } catch { throw new Error("This browser refused to set up alerts. Private windows usually do."); }
  const r = await ask({ act: "start", ...settings(a), sub: { endpoint: sub.endpoint, p256dh: b64(sub.getKey("p256dh")), auth: b64(sub.getKey("auth")) } });
  await V.put("agents", { ...((await V.get<Agent>("agents", a.id)) ?? a), hosted: { id: r.id!, token: r.token! } });
}
const without = async (a: Agent) => { const { hosted: _, ...rest } = (await V.get<Agent>("agents", a.id)) ?? a; await V.put("agents", rest); };
export async function stopHosted(a: Agent) { if (!a.hosted) return; await ask({ act: "stop", ...a.hosted }); await without(a); }
/** Called after a watcher is edited. */
export async function changeHosted(a: Agent) {
  if (!a.hosted) return;
  if (!a.watch?.addresses.length) return stopHosted(a);
  if (!(await ask({ act: "change", ...a.hosted, ...settings(a) })).ok) await without(a);
}
/** Brings in what was found while the app was closed. */
export async function readHosted(a: Agent): Promise<{ checked: number | null; troubled: boolean } | null> {
  if (!a.hosted) return null;
  const r = await ask({ act: "read", ...a.hosted });
  if (!r.ok) { await without(a); return null; }
  for (const e of r.events ?? []) {
    const id = `ev:${a.id}:${e.signature}`;
    if (!(await V.get("watch", id))) await V.put("watch", { id, agentId: a.id, address: e.address, signature: e.signature, solChange: Number(e.sol), at: e.at * 1000, seen: false, failed: e.failed } satisfies WatchEvent);
  }
  return { checked: r.checked ? r.checked * 1000 : null, troubled: !!r.troubled };
}
/** Before everything is erased. Without the vault nobody could stop these watches. */
export async function stopAllHosted() { for (const a of await V.all<Agent>("agents").catch(() => [])) if (a.hosted) await ask({ act: "stop", ...a.hosted }).catch(() => {}); }
