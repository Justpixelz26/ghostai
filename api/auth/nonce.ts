import { host, isAddress, json, message, newNonce, sameSite, saveNonce } from "../../server/session.js";
export async function POST(r: Request) {
  if (!sameSite(r)) return json({ error: "Wrong site." }, 403);
  const { address } = (await r.json().catch(() => ({}))) as { address?: unknown };
  if (!isAddress(address)) return json({ error: "That is not a Solana address." }, 400);
  const nonce = newNonce();
  const msg = message(host(r), address, nonce, new Date());
  try {
    const ok = await saveNonce(nonce, address, msg, r.headers.get("x-real-ip") ?? "");
    if (!ok) return json({ error: "Too many sign-in attempts. Wait five minutes." }, 429);
  } catch (e) { console.error("nonce", (e as Error).message); return json({ error: "Sign-in is unavailable right now. Everything else works without it." }, 503); }
  return json({ nonce, message: msg });
}
