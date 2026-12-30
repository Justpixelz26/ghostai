import { TEMPLATES } from "./templates";
import { TOOLS } from "./tools";
import { uid, type Agent, type PermClass } from "./types";
/** An agent as a link. Everything sits after the #, which browsers never send to a server. Wallets, notes, keys, history and watched addresses are never included. */
type Card = { v: 1; n: string; i: string; o: string; t: string[]; k?: string; l: [number, number, number] };
const enc = (s: string) => btoa(String.fromCharCode(...new TextEncoder().encode(s))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const dec = (s: string) => new TextDecoder("utf-8", { fatal: true }).decode(Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0)));
export const cardOf = (a: Agent) => enc(JSON.stringify({ v: 1, n: a.name, i: a.instructions, o: a.objective, t: a.tools, k: a.template, l: [a.limits.steps, a.limits.minutes, a.limits.runsPerDay] } satisfies Card));
export const shareLink = (a: Agent, origin: string) => `${origin}/app/agents/add#${cardOf(a)}`;
const text = (x: unknown, max: number) => (typeof x === "string" ? x.replace(/[\u0000-\u0008\u000b-\u001f\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g, "").slice(0, max) : "");
const num = (x: unknown, lo: number, hi: number, or: number) => (typeof x === "number" && isFinite(x) ? Math.min(hi, Math.max(lo, Math.round(x))) : or);
/** Reads a shared agent. It arrives with every permission on "ask", and it can never arrive with transfers on. */
export function readShared(hash: string): Agent | null {
  let c: Partial<Card>;
  try { if (hash.length > 24_000) return null; c = JSON.parse(dec(hash.replace(/^#/, ""))); } catch { return null; }
  if (!c || typeof c !== "object" || c.v !== 1) return null;
  const name = text(c.n, 50).replace(/\n/g, " ").trim(), want = Array.isArray(c.t) ? c.t : [];
  if (!name) return null;
  const tools = TOOLS.filter((t) => t.cls !== "transfer" && want.includes(t.name)).map((t) => t.name), l = Array.isArray(c.l) ? c.l : [];
  const k = TEMPLATES.find((t) => t.key === c.k)?.key;
  const perms = Object.fromEntries((["market", "chain", "web", "memory", "transfer"] as PermClass[]).map((p) => [p, p === "transfer" ? "off" : "ask"])) as Agent["perms"];
  return {
    id: uid(), name, template: k, instructions: text(c.i, 3000), objective: text(c.o, 800), ref: { mode: "local", model: "" }, tools, perms, memory: { enabled: true, keepDays: 90 }, schedule: null,
    limits: { steps: num(l[0], 1, 15, 6), minutes: num(l[1], 1, 60, 10), runsPerDay: num(l[2], 1, 500, 100) }, paused: false, created: Date.now(), ...(k === "watcher" ? { watch: { addresses: [], minSol: 1 } } : {}),
  };
}
