/** Server-side Solana reads for wallet watching. */
export const nodes = () => (process.env.SOLANA_RPC_URL ? [process.env.SOLANA_RPC_URL] : ["https://solana-rpc.publicnode.com", "https://api.mainnet.solana.com"]);
export async function rpc<T>(method: string, params: unknown[]): Promise<T> {
  let why = "no answer";
  for (const u of nodes()) try {
    const r = await fetch(u, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }), signal: AbortSignal.timeout(8000), redirect: "error" });
    const j = (await r.json()) as { result?: T; error?: { message?: string } };
    if (r.ok && "result" in j) return j.result as T;
    why = `${r.status} ${j.error?.message ?? ""}`;
  } catch (e) { why = (e as Error).name; }
  throw new Error(why.slice(0, 200));
}
type Sig = { signature: string; blockTime: number | null };
type Tx = { meta: { preBalances: number[]; postBalances: number[]; err: unknown } | null; transaction: { message: { accountKeys: { pubkey: string }[] } } } | null;
export type Move = { address: string; signature: string; sol: number; failed: boolean; at: number };
const PAGE = 20;
/** What moved in a wallet since `seen`. Stops at the first transaction it cannot read, so the next check picks up from there. */
export async function moves(address: string, seen: string | undefined, min: number, get: typeof rpc = rpc): Promise<{ seen?: string; found: Move[] }> {
  const sigs = await get<Sig[]>("getSignaturesForAddress", [address, { limit: seen ? PAGE : 1, commitment: "finalized", ...(seen ? { until: seen } : {}) }]);
  if (!seen) return { seen: sigs[0]?.signature, found: [] };
  const found: Move[] = [];
  let at = seen;
  for (const s of sigs.reverse()) {
    let t: Tx;
    try { t = await get<Tx>("getTransaction", [s.signature, { encoding: "jsonParsed", maxSupportedTransactionVersion: 1, commitment: "finalized" }]); } catch (e) {
      // A type of transaction this code does not know yet is passed over. Waiting for it would block the watch for good.
      if (/not supported/.test((e as Error).message)) { at = s.signature; continue; }
      if (at === seen) throw e;
      break;
    }
    at = s.signature;
    const i = t?.meta ? t.transaction.message.accountKeys.findIndex((k) => k.pubkey === address) : -1;
    if (i < 0) continue;
    const sol = (t!.meta!.postBalances[i] - t!.meta!.preBalances[i]) / 1e9;
    if (sol && Math.abs(sol) >= min) found.push({ address, signature: s.signature, sol, failed: !!t!.meta!.err, at: s.blockTime ?? Math.floor(Date.now() / 1000) });
  }
  return { seen: at, found };
}
const short = (a: string) => `${a.slice(0, 4)}…${a.slice(-4)}`;
export const line = (m: Move) => `${short(m.address)} ${m.sol > 0 ? "received" : "spent"} ${Math.abs(m.sol).toLocaleString("en-US", { maximumFractionDigits: 4 })} SOL${m.failed ? " (failed)" : ""}`;
