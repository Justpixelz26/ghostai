import { SHARED } from "../src/config.js";
import { call, ipHash, json, read, sameSite } from "../server/session.js";
/**
 * Free private AI, paid for by the project.
 * The browser encrypts message text to NEAR's verified hardware. This relay adds the project's key and enforces limits. It never sees or logs the text.
 */
const UP = "https://cloud-api.near.ai/v1/";
const MAX_BODY = 240_000;
const PRICE = { in: 0.08, out: 0.5 }; // micro-dollars per token, near.ai/pricing, 28 Dec 2026
const PASS = ["content-type", "accept", "x-signing-algo", "x-client-pub-key", "x-model-pub-key", "x-encryption-version", "x-encrypt-all-fields", "x-no-aliasing", "x-key-mode"];
const HEX = /^[0-9a-f]{96,}$/i;
const no = (message: string, status: number, code = "refused") => json({ error: { message, code, type: "ghostai" } }, status);
const cap = () => Math.round((Number(process.env.NEAR_MONTHLY_CAP_USD) || 15) * 1e6);
const ledger = (act: string, address: string, r: Request, cost = 0) =>
  call("ghostai_near", { p_act: act, p_address: address, p_ip: ipHash(r.headers.get("x-real-ip") ?? ""), p_terms: SHARED.terms, p_cost: cost, p_day: SHARED.perDay, p_cap: cap() }) as Promise<{ ok: boolean; why?: string; agreed?: boolean; used?: number; open?: boolean }>;

/** The most this request can cost. Encrypted text is hex, so real token counts are always lower. */
export const ceiling = (bytes: number, maxTokens: number) => Math.ceil((bytes / 2) * PRICE.in + maxTokens * PRICE.out);
/** Returns why a chat request is refused, or null when it stays inside the allowance and its text is encrypted. */
export function check(b: any): string | null {
  if (!b || typeof b !== "object" || Array.isArray(b)) return "The request was not readable.";
  const known = ["model", "messages", "stream", "stream_options", "temperature", "top_p", "max_tokens"];
  if (Object.keys(b).some((k) => !known.includes(k))) return "The allowance does not support that option.";
  if (b.model !== SHARED.model) return "The allowance covers one model.";
  if (!Number.isInteger(b.max_tokens) || b.max_tokens < 1 || b.max_tokens > SHARED.maxTokens) return "That answer length is over the allowance.";
  if (!Array.isArray(b.messages) || !b.messages.length || b.messages.length > 60) return "That chat is too long for the allowance.";
  for (const m of b.messages) if (!m || !["system", "user", "assistant"].includes(m.role) || typeof m.content !== "string" || !HEX.test(m.content) || Object.keys(m).some((k) => k !== "role" && k !== "content")) return "Only encrypted messages are accepted.";
  return null;
}
/** Asks NEAR for one word now and then, so the app never offers an allowance whose key or credit has run out. */
let known = { ok: false, until: 0 };
async function works(key: string) {
  if (Date.now() < known.until) return known.ok;
  let ok = false;
  try {
    const a = await fetch(UP + "chat/completions", { method: "POST", headers: { authorization: `Bearer ${key}`, "content-type": "application/json" }, body: JSON.stringify({ model: SHARED.model, max_tokens: 1, messages: [{ role: "user", content: "Hi" }] }), signal: AbortSignal.timeout(15_000), redirect: "error" });
    ok = a.ok;
    if (!ok) console.error("near check", a.status, (await a.text()).slice(0, 200));
  } catch (e) { console.error("near check", (e as Error).name); }
  known = { ok, until: Date.now() + (ok ? 30 : 1) * 60_000 };
  return ok;
}
async function handle(r: Request) {
  // The second name is how the key was first saved in Vercel. Secrets there cannot be renamed.
  const key = process.env.NEARAI_API_KEY || process.env.MEARAI_API_KEY, u = new URL(r.url), i = u.pathname.indexOf("/api/near/v1/");
  const address = (() => { try { return read(r.headers.get("cookie")); } catch { return null; } })();
  if (r.method !== "GET" && !sameSite(r)) return no("Wrong site.", 403);
  if (i < 0) {
    if (!key) return json({ on: false });
    if (r.method === "POST") {
      if (!address) return no("Sign in with your wallet first.", 401);
      const b = (await r.json().catch(() => null)) as { agree?: unknown } | null;
      if (b?.agree !== SHARED.terms) return no("Those terms have changed. Reload the page.", 400);
      await ledger("accept", address, r);
      return json({ ok: true });
    }
    const s = await ledger("status", address ?? "none", r);
    return json({ on: !!s.open && (await works(key)), signedIn: !!address, agreed: !!address && !!s.agreed, used: address ? s.used : 0, perDay: SHARED.perDay });
  }
  if (!key) return no("The allowance is switched off.", 503);
  if (!address) return no("Sign in with your wallet first.", 401);
  let path = "";
  try { path = decodeURIComponent(u.pathname.slice(i + 13)); } catch { return no("Not found.", 404); }
  const headers = new Headers({ authorization: `Bearer ${key}` });
  for (const h of PASS) { const v = r.headers.get(h); if (v) headers.set(h, v); }
  let to = "", body: string | undefined;
  if (r.method === "GET") {
    const sig = /^signature\/([\w.:-]{1,120})$/.exec(path);
    if (path === `model/${SHARED.model}`) to = `model/${encodeURIComponent(SHARED.model)}`;
    else if (path === "attestation/report") { const m = u.searchParams.get("model"); if (m && m !== SHARED.model) return no("Not found.", 404); to = path; }
    else if (sig) to = `signature/${encodeURIComponent(sig[1])}`;
    else return no("Not found.", 404);
    const q = new URLSearchParams();
    for (const [k, v] of u.searchParams) if (/^[\w-]{1,40}$/.test(k) && v.length < 600 && !/key|token|secret/i.test(k)) q.append(k, v);
    if (q.size) to += `?${q}`;
  } else if (r.method === "POST" && path === "chat/completions") {
    body = await r.text();
    if (body.length > MAX_BODY) return no("That chat is too long for the allowance.", 413);
    if (r.headers.get("x-encryption-version") !== "3" || !r.headers.get("x-client-pub-key")) return no("Only encrypted messages are accepted.", 400);
    let b: any; try { b = JSON.parse(body); } catch { b = null; }
    const why = check(b); if (why) return no(why, 400);
    const t = await ledger("take", address, r, ceiling(body.length, b.max_tokens));
    if (!t.ok) return t.why === "day" ? no("You have used today's free messages. They start again at midnight UTC.", 429, "day") : t.why === "terms" ? no("Accept the terms for the allowance first.", 403, "terms") : no("This month's free budget is used up.", 429, "month");
    to = path;
  } else return no("Not found.", 404);
  const a = await fetch(UP + to, { method: r.method, headers, body, signal: r.signal, redirect: "error" });
  if (a.status === 401 || a.status === 402) { console.error("near relay", a.status); return no("The free allowance is not available right now.", 503); }
  const out = new Headers({ "cache-control": "no-store" });
  for (const h of ["content-type", "x-generation-id"]) { const v = a.headers.get(h); if (v) out.set(h, v); }
  return new Response(a.body, { status: a.status, headers: out });
}
const safe = async (r: Request) => { try { return await handle(r); } catch (e) { console.error("near", (e as Error).name); return no("The free allowance did not answer.", 502); } };
export { safe as GET, safe as POST };
