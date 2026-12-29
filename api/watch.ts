import { createHash, randomBytes } from "node:crypto";
import { push, pushHost, vapid } from "../server/push.js";
import { call, ipHash, isAddress, json, sameSite } from "../server/session.js";
/** Starts, changes, reads and stops a wallet watch that continues after the app is closed. No account: whoever holds the token controls the watch. */
const db = (act: string, args: Record<string, unknown>) => call("ghostai_watch", { p_act: act, p_args: args }) as Promise<{ ok: boolean; why?: string; id?: string }>;
const hash = (t: string) => createHash("sha256").update(t).digest("hex");
const KEY = /^[\w-]{20,120}={0,2}$/;
const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
/** Returns the cleaned settings of a watch, or a sentence saying what is wrong. */
export function clean(b: any): { name: string; addresses: string[]; min_sol: number } | string {
  const a = [...new Set(Array.isArray(b?.addresses) ? b.addresses : [])];
  if (!a.length) return "Add a wallet to watch first.";
  if (a.length > 5) return "Watch up to 5 wallets.";
  if (!a.every(isAddress)) return "One of those is not a Solana address.";
  const min = Number(b.minSol);
  if (!Number.isFinite(min) || min < 0 || min > 1e6) return "The smallest move to report is out of range.";
  const name = typeof b.name === "string" ? b.name.replace(/[\u0000-\u001f\u200b-\u200f\u202a-\u202e]/g, "").trim().slice(0, 50) : "";
  return { name: name || "Ghost Watcher", addresses: a as string[], min_sol: min };
}
/** Answers with the public alert key only when the storage behind it works, so the app never offers a switch that cannot do anything. */
export async function GET() { try { await db("get", { id: "00000000-0000-4000-8000-000000000000", token: "" }); return json({ on: true, key: vapid().publicKey }); } catch { return json({ on: false }); } }
export async function POST(r: Request) {
  if (!sameSite(r)) return json({ error: "Wrong site." }, 403);
  const t = await r.text();
  let b: any; try { b = t.length < 6000 ? JSON.parse(t) : null; } catch { b = null; }
  if (!b || typeof b !== "object") return json({ error: "The request was not readable." }, 400);
  try {
    if (b.act === "start") {
      const c = clean(b); if (typeof c === "string") return json({ error: c }, 400);
      const s = b.sub;
      if (!pushHost(s?.endpoint) || !KEY.test(s.p256dh ?? "") || !KEY.test(s.auth ?? "")) return json({ error: "This browser's alert address was not accepted." }, 400);
      const sub = { endpoint: s.endpoint, p256dh: s.p256dh, auth: s.auth }, token = randomBytes(24).toString("base64url");
      const a = await db("add", { ...c, ...sub, token: hash(token), ip: ipHash(r.headers.get("x-real-ip") ?? "") });
      if (!a.ok) return json({ error: a.why === "full" ? "Every free watching place is taken right now. Your agent still works while the app is open." : "You already have 5 watchers running in the background. Stop one first." }, 429);
      const sent = await push(sub, { title: c.name, body: `Watching ${c.addresses.length === 1 ? "1 wallet" : `${c.addresses.length} wallets`}. You can close GhostAi now.`, url: "/app/agents" });
      if (sent !== "ok") { await db("del", { id: a.id, token: hash(token) }); return json({ error: "A test alert could not be sent to this browser, so nothing was started. Try again in a minute." }, 502); }
      return json({ id: a.id, token });
    }
    if (typeof b.id !== "string" || !UUID.test(b.id) || typeof b.token !== "string" || b.token.length > 80) return json({ error: "Not found." }, 404);
    const who = { id: b.id, token: hash(b.token) };
    if (b.act === "change") { const c = clean(b); if (typeof c === "string") return json({ error: c }, 400); return json(await db("set", { ...who, ...c })); }
    if (b.act === "read") return json(await db("get", who));
    if (b.act === "stop") return json(await db("del", who));
    return json({ error: "Not found." }, 404);
  } catch (e) { console.error("watch", (e as Error).message); return json({ error: "Watching is unavailable right now. Your agent still works while the app is open." }, 503); }
}
