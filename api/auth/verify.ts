import { isAddress, issue, json, sameSite, SESSION_SECONDS, setCookie, signatureOk, useNonce } from "../../server/session.js";
export async function POST(r: Request) {
  if (!sameSite(r)) return json({ error: "Wrong site." }, 403);
  const b = (await r.json().catch(() => ({}))) as { address?: unknown; nonce?: unknown; signature?: unknown };
  if (!isAddress(b.address) || typeof b.nonce !== "string" || !/^[0-9a-f]{32}$/.test(b.nonce) || typeof b.signature !== "string" || b.signature.length > 100) return json({ error: "The sign-in request was incomplete." }, 400);
  let msg: string | null;
  try { msg = await useNonce(b.nonce, b.address); } catch (e) { console.error("verify", (e as Error).message); return json({ error: "Sign-in is unavailable right now." }, 503); }
  if (!msg) return json({ error: "That sign-in request expired or was already used. Start again." }, 401);
  if (!signatureOk(b.address, msg, b.signature)) return json({ error: "The signature does not match this wallet." }, 401);
  return json({ address: b.address }, 200, { "set-cookie": setCookie(issue(b.address), SESSION_SECONDS) });
}
