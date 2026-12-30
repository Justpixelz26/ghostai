import { redact } from "./guard";
import { newReader, openReport } from "./sealed";
import type { Agent, Run, WatchEvent } from "./types";
import * as V from "./vault";
/** Wallet watching that continues after the app is closed. The server gets the wallet addresses, the limit, the agent's name and this browser's alert address. Nothing else. */
type Reply = { error?: string; ok?: boolean; why?: string; id?: string; token?: string; checked?: number | null; troubled?: boolean; events?: { signature: string; address: string; sol: number; failed: boolean; at: number }[] };
async function ask(body: object, path = "watch"): Promise<any> {
  let r: Response;
  try { r = await fetch(`/api/${path}`, { method: "POST", headers: { "content-type": "application/json" }, credentials: path === "watch" ? "omit" : "same-origin", body: JSON.stringify(body), signal: AbortSignal.timeout(20_000) }); } catch { throw new Error("GhostAi did not answer. Check your connection and try again."); }
  const j = (await r.json().catch(() => ({}))) as Reply;
  if (!r.ok) throw Object.assign(new Error(j.error ?? "That did not work. Try again in a minute."), { why: j.why });
  return j;
}
let state: Promise<string | null> | undefined;
/** The public alert key, or null while background watching is switched off. */
export const hostedKey = () => (state ??= fetch("/api/watch", { credentials: "omit" }).then((r) => r.json()).then((j) => (j.on ? (j.key as string) : null)).catch(() => { state = undefined; return null; }));

const ios = () => /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
/** Why this browser cannot get alerts, or null when it can. */
export function cannot(): string | null {
  if ("serviceWorker" in navigator && "PushManager" in window && "Notification" in window) return null;
  return ios() ? "On an iPhone or iPad, alerts work only from the Home Screen. In Safari tap Share, then Add to Home Screen, and open GhostAi from its icon. It starts with its own empty vault, so create your agent there." : "This browser cannot show alerts from closed apps. Chrome, Edge, Firefox and Safari can.";
}
const bytes = (s: string) => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));
const b64 = (b: ArrayBuffer | null) => btoa(String.fromCharCode(...new Uint8Array(b!))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const settings = (a: Agent) => ({ name: a.name, addresses: a.watch?.addresses ?? [], minSol: a.watch?.minSol ?? 1 });

async function subscribe(key: string) {
  const no = cannot(); if (no) throw new Error(no);
  if ((await Notification.requestPermission()) !== "granted") throw new Error("Your browser blocked notifications for this site. Allow them in its site settings, then try again.");
  await navigator.serviceWorker.register("/sw.js");
  const reg = await navigator.serviceWorker.ready;
  let sub = await reg.pushManager.getSubscription();
  // A subscription made for an older key can never receive anything.
  if (sub && b64(sub.options.applicationServerKey) !== key) { await sub.unsubscribe(); sub = null; }
  try { sub ??= await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: bytes(key) }); } catch { throw new Error("This browser refused to set up alerts. Private windows usually do."); }
  return { endpoint: sub.endpoint, p256dh: b64(sub.getKey("p256dh")), auth: b64(sub.getKey("auth")) };
}
export async function startHosted(a: Agent) {
  if (!a.watch?.addresses.length) throw new Error("Add a wallet in this agent's settings first.");
  const key = await hostedKey(); if (!key) throw new Error("Background watching is switched off right now.");
  const r = await ask({ act: "start", ...settings(a), sub: await subscribe(key) });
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
export async function stopAllHosted() { for (const a of await V.all<Agent>("agents").catch(() => [])) { if (a.hosted) await ask({ act: "stop", ...a.hosted }).catch(() => {}); if (a.job) await ask({ act: "stop", id: a.job.id, token: a.job.token }, "job").catch(() => {}); } }

/* ---------- AI agents that write a daily report after the app is closed ---------- */
export type JobInfo = { on: boolean; key?: string; tools?: string[] };
let jobs: Promise<JobInfo> | undefined;
export const jobInfo = () => (jobs ??= fetch("/api/job").then((r) => r.json() as Promise<JobInfo>).catch(() => { jobs = undefined; return { on: false }; }));
/** The server may only look up what this agent is already allowed to do without asking. */
export async function closedTools(a: Agent) { const { toolByName } = await import("./tools"); return a.tools.filter((n) => { const t = toolByName(n); return t && a.perms[t.cls] === "allow"; }); }
const taskOf = async (a: Agent, goal: string) => ({ name: a.name, instructions: redact(a.instructions).text, goal: redact(goal).text, tools: await closedTools(a) });
/** Returns a sentence when it runs without alerts. */
export async function startJob(a: Agent, goal: string): Promise<string> {
  const i = await jobInfo(); if (!i.on || !i.key) throw new Error("Background agents are switched off right now.");
  let sub = null, note = "";
  try { sub = await subscribe(i.key); } catch { note = "This browser cannot show alerts, so open GhostAi to read the reports."; }
  const k = await newReader(), r = await ask({ act: "start", ...(await taskOf(a, goal)), pub: k.pub, sub }, "job");
  await V.put("agents", { ...((await V.get<Agent>("agents", a.id)) ?? a), job: { id: r.id, token: r.token, key: k.key, goal } });
  return note;
}
const jobless = async (a: Agent) => { const { job: _, ...rest } = (await V.get<Agent>("agents", a.id)) ?? a; await V.put("agents", rest); };
export async function stopJob(a: Agent) { if (!a.job) return; await ask({ act: "stop", id: a.job.id, token: a.job.token }, "job"); await jobless(a); }
/** Stops the one this wallet started in another browser. */
export const clearJob = () => ask({ act: "clear" }, "job");
export async function changeJob(a: Agent) { if (a.job && !(await ask({ act: "change", id: a.job.id, token: a.job.token, ...(await taskOf(a, a.job.goal)) }, "job")).ok) await jobless(a); }
export type JobState = { next: number | null; troubled: boolean; count: number };
/** Brings in reports written while the app was closed and shows them with the agent's other work. */
export async function readJob(a: Agent): Promise<JobState | null> {
  if (!a.job) return null;
  const r = await ask({ act: "read", id: a.job.id, token: a.job.token }, "job");
  if (!r.ok) { await jobless(a); return null; }
  const list = (r.reports ?? []) as { id: string; at: number; body: string }[], old = new Set((await V.get<{ id: string; ids: string[] }>("watch", `jobs:${a.id}`))?.ids ?? []);
  for (const x of list) if (!old.has(x.id)) {
    const d = await openReport(a.job.key, x.body).catch(() => null), at = x.at * 1000;
    if (d) await V.put("runs", {
      id: `job:${x.id}`, agentId: a.id, goal: d.goal, trigger: "schedule", status: "done", answer: d.answer, ref: { mode: "near", model: "z-ai/glm-5.3-flash" }, started: at, ended: at,
      steps: d.found.map((f) => ({ kind: "tool" as const, tool: f.tool, input: { q: f.q }, status: f.ok ? ("ok" as const) : ("error" as const), output: f.text, sources: [{ name: f.name, url: f.url, at }], at })),
      processing: d.found.length || d.answer ? { kind: "external", why: "Written while GhostAi was closed. Our server sent this task to NEAR AI Cloud, so it could read the task and the report while working. It then encrypted the report to this browser and kept no readable copy." } : undefined,
    } satisfies Run);
  }
  // Remembered by number, so a report you delete does not come back.
  await V.put("watch", { id: `jobs:${a.id}`, agentId: a.id, ids: list.map((x) => x.id) });
  return { next: r.next ? r.next * 1000 : null, troubled: !!r.troubled, count: list.length };
}
