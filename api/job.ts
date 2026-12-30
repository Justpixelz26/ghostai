import { createHash, randomBytes } from "node:crypto";
import { ledger, nearKey } from "../server/near.js";
import { push, pushHost, vapid } from "../server/push.js";
import { LOOKS, type Task } from "../server/research.js";
import { goodPub, lock } from "../server/sealed.js";
import { call, ipHash, json, read, sameSite } from "../server/session.js";
/** Starts, reads and stops an AI agent that writes one report a day while the app is closed. Starting needs a wallet sign-in, because it uses that wallet's free allowance. */
const db = (act: string, args: Record<string, unknown>) => call("ghostai_job", { p_act: act, p_args: args }) as Promise<{ ok: boolean; why?: string; id?: string }>;
const hash = (t: string) => createHash("sha256").update(t).digest("hex");
const KEY = /^[\w-]{20,120}={0,2}$/, UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
const text = (x: unknown, max: number) => (typeof x === "string" ? x.replace(/[\u0000-\u0008\u000b-\u001f\u200b-\u200f\u202a-\u202e]/g, "").trim().slice(0, max) : "");
export function task(b: any): Task | string {
  const goal = text(b?.goal, 800);
  if (!goal) return "Write what it should do each day first.";
  return { name: text(b.name, 50).replace(/\n/g, " ") || "Your agent", instructions: text(b.instructions, 3000), goal, tools: [...new Set((Array.isArray(b.tools) ? b.tools : []).filter((t: unknown) => typeof t === "string" && Object.hasOwn(LOOKS, t)))] as string[] };
}
export async function GET() { try { if (!nearKey()) return json({ on: false }); await db("get", { id: "00000000-0000-4000-8000-000000000000", token: "" }); return json({ on: true, key: vapid().publicKey, tools: Object.keys(LOOKS) }); } catch { return json({ on: false }); } }
export async function POST(r: Request) {
  if (!sameSite(r)) return json({ error: "Wrong site." }, 403);
  const raw = await r.text();
  let b: any; try { b = raw.length < 12_000 ? JSON.parse(raw) : null; } catch { b = null; }
  if (!b || typeof b !== "object") return json({ error: "The request was not readable." }, 400);
  try {
    const address = read(r.headers.get("cookie"));
    if (b.act === "clear") { if (!address) return json({ error: "Sign in with your wallet first." }, 401); return json(await db("clear", { address })); }
    if (b.act === "start") {
      if (!nearKey()) return json({ error: "The free allowance is switched off." }, 503);
      if (!address) return json({ error: "Sign in with your wallet first.", why: "sign" }, 401);
      const s = await ledger("status", address, ipHash(r.headers.get("x-real-ip") ?? ""));
      if (!s.agreed) return json({ error: "Agree to the terms for the free allowance first. They are in the model picker, under NEAR AI.", why: "terms" }, 403);
      if (!s.open) return json({ error: "This month's free budget is used up." }, 429);
      const t = task(b); if (typeof t === "string") return json({ error: t }, 400);
      const u = b.sub;
      if (!goodPub(b.pub) || (u && (!pushHost(u.endpoint) || !KEY.test(u.p256dh ?? "") || !KEY.test(u.auth ?? "")))) return json({ error: "This browser's alert address was not accepted." }, 400);
      const sub = u ? { endpoint: u.endpoint, p256dh: u.p256dh, auth: u.auth } : null, token = randomBytes(24).toString("base64url");
      const a = await db("add", { address, ...sub, pub: b.pub, token: hash(token), task: lock(t) });
      if (!a.ok) return json(a.why === "full" ? { error: "Every free place for background agents is taken right now. Your agent still works while the app is open." } : { error: "Another agent of yours already works in the background. Stop that one first.", why: "one" }, 429);
      const sent = !sub ? "ok" : await push(sub, { title: t.name, body: "Working in the background. You can close GhostAi. The first report comes in a few minutes.", url: "/app/agents" });
      if (sent !== "ok") { await db("del", { id: a.id, token: hash(token) }); return json({ error: "A test alert could not be sent to this browser, so nothing was started. Try again in a minute." }, 502); }
      return json({ id: a.id, token });
    }
    if (typeof b.id !== "string" || !UUID.test(b.id) || typeof b.token !== "string" || b.token.length > 80) return json({ error: "Not found." }, 404);
    const who = { id: b.id, token: hash(b.token) };
    if (b.act === "change") { const t = task(b); if (typeof t === "string") return json({ error: t }, 400); return json(await db("set", { ...who, task: lock(t) })); }
    if (b.act === "read") return json(await db("get", who));
    if (b.act === "stop") return json(await db("del", who));
    return json({ error: "Not found." }, 404);
  } catch (e) { console.error("job", (e as Error).message); return json({ error: "Background agents are unavailable right now. Your agent still works while the app is open." }, 503); }
}
