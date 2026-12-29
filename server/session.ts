import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { ed25519 } from "@noble/curves/ed25519.js";
import { base58 } from "@scure/base";

export const NONCE_SECONDS = 300;
export const SESSION_SECONDS = 7 * 86400;
export const COOKIE = "__Host-ghostai";
export const json = (body: unknown, status = 200, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", "cache-control": "no-store", ...headers } });
export const isAddress = (s: unknown): s is string => { if (typeof s !== "string" || s.length > 44) return false; try { return base58.decode(s).length === 32; } catch { return false; } };

export function message(host: string, address: string, nonce: string, issued: Date) {
  const exp = new Date(+issued + NONCE_SECONDS * 1000);
  return `${host} wants you to sign in with your Solana account:\n${address}\n\nSign in to GhostAi. This does not send a transaction or cost anything.\n\nURI: https://${host}\nVersion: 1\nChain ID: mainnet\nNonce: ${nonce}\nIssued At: ${issued.toISOString()}\nExpiration Time: ${exp.toISOString()}`;
}
export const newNonce = () => randomBytes(16).toString("hex");
export function signatureOk(address: string, msg: string, signature: string) {
  try { const s = base58.decode(signature); return s.length === 64 && ed25519.verify(s, new TextEncoder().encode(msg), base58.decode(address), { zip215: false }); } catch { return false; }
}

export const secret = () => { const s = process.env.SESSION_SECRET; if (!s || s.length < 32) throw new Error("SESSION_SECRET is not set"); return s; };
const mac = (s: string) => createHmac("sha256", secret()).update(s).digest("base64url");
export function issue(address: string, now = Date.now()) { const p = `${address}.${Math.floor(now / 1000) + SESSION_SECONDS}`; return `${p}.${mac(p)}`; }
export function read(cookieHeader: string | null, now = Date.now()): string | null {
  const v = cookieHeader?.split(/;\s*/).find((c) => c.startsWith(COOKIE + "="))?.slice(COOKIE.length + 1);
  const [address, exp, sig] = v?.split(".") ?? [];
  if (!address || !exp || !sig) return null;
  const good = Buffer.from(mac(`${address}.${exp}`)), got = Buffer.from(sig);
  if (good.length !== got.length || !timingSafeEqual(good, got) || Number(exp) * 1000 < now) return null;
  return address;
}
export const setCookie = (v: string, age: number) => `${COOKIE}=${v}; Path=/; Max-Age=${age}; HttpOnly; Secure; SameSite=Strict`;
export const sameSite = (r: Request) => { const o = r.headers.get("origin"); return !!o && new URL(o).host === (r.headers.get("x-forwarded-host") ?? r.headers.get("host") ?? new URL(r.url).host); };
export const host = (r: Request) => r.headers.get("x-forwarded-host") ?? r.headers.get("host") ?? new URL(r.url).host;

/** The nonce table lives in a private schema. These two functions are its only door, and both need the server's own secret. */
export async function call(fn: string, args: Record<string, unknown>) {
  const url = process.env.SUPABASE_URL, key = process.env.SUPABASE_PUBLISHABLE_KEY, db = process.env.GHOST_DB_SECRET;
  if (!url || !key || !db) throw new Error("Sign-in storage is not configured");
  const r = await fetch(`${url}/rest/v1/rpc/${fn}`, { method: "POST", headers: { apikey: key, "content-type": "application/json" }, body: JSON.stringify({ p_secret: db, ...args }), signal: AbortSignal.timeout(8000) });
  if (!r.ok) throw new Error(`storage ${r.status}`);
  return r.json();
}
export const ipHash = (ip: string) => createHmac("sha256", secret()).update(ip).digest("hex").slice(0, 24);
export const saveNonce = (nonce: string, address: string, msg: string, ip: string) => call("ghostai_issue_nonce", { p_nonce: nonce, p_address: address, p_message: msg, p_ip: ipHash(ip) }) as Promise<boolean>;
/** Returns the stored message once. A second call with the same nonce gets nothing. */
export const useNonce = (nonce: string, address: string) => call("ghostai_use_nonce", { p_nonce: nonce, p_address: address }) as Promise<string | null>;
