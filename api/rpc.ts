import { json, sameSite } from "../server/session.js";
/**
 * Passes approved Solana requests to a node when the visitor's browser is refused by the free public ones.
 * It adds nothing about the visitor and stores nothing. A signed transaction can only be passed on as it is.
 */
const OK = new Set(["getAccountInfo", "getBalance", "getLatestBlockhash", "getMultipleAccounts", "getSignatureStatuses", "getSignaturesForAddress", "getTokenAccountsByOwner", "getTransaction", "sendTransaction", "simulateTransaction"]);
const nodes = () => (process.env.SOLANA_RPC_URL ? [process.env.SOLANA_RPC_URL] : ["https://solana-rpc.publicnode.com", "https://api.mainnet.solana.com"]);
const hits = new Map<string, { n: number; at: number }>();
function busy(ip: string) {
  const now = Date.now(), h = hits.get(ip);
  if (hits.size > 5000) hits.clear();
  if (!h || now - h.at > 60_000) { hits.set(ip, { n: 1, at: now }); return false; }
  return ++h.n > 90;
}
export async function POST(r: Request) {
  if (!sameSite(r)) return json({ error: { message: "Wrong site." } }, 403);
  if (busy(r.headers.get("x-real-ip") ?? "")) return json({ error: { message: "Too many requests. Wait a minute." } }, 429);
  const text = await r.text();
  if (text.length > 8000) return json({ error: { message: "That request is too large." } }, 413);
  let b: { method?: unknown; params?: unknown } | null;
  try { b = JSON.parse(text); } catch { b = null; }
  if (!b || typeof b.method !== "string" || !OK.has(b.method) || !Array.isArray(b.params)) return json({ error: { message: "That request is not allowed." } }, 400);
  const body = JSON.stringify({ jsonrpc: "2.0", id: 1, method: b.method, params: b.params });
  for (const u of nodes()) try {
    const a = await fetch(u, { method: "POST", headers: { "content-type": "application/json" }, body, signal: AbortSignal.timeout(9000), redirect: "error" });
    const j = (await a.json()) as { result?: unknown; error?: { code?: number; message?: string } };
    if (a.ok && ("result" in j || (j.error && j.error.code !== 403 && j.error.code !== 429))) return json("result" in j ? { result: j.result } : { error: { message: String(j.error?.message).slice(0, 300) } });
    console.error("rpc", new URL(u).hostname, a.status);
  } catch (e) { console.error("rpc", new URL(u).hostname, (e as Error).name); }
  return json({ error: { message: "No Solana node answered." } }, 502);
}
