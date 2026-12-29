import { base58 } from "@scure/base";
import { settings } from "./inference";
import { NetError } from "./net";

/** Free public endpoints, no key. Tried in order. */
export const RPCS = ["https://solana-rpc.publicnode.com"];
/** Our own relay, used when the public endpoint refuses this browser. Tests have no page, so no relay. */
const RELAY = typeof location === "undefined" ? [] : [`${location.origin}/api/rpc`];
/** The only keyless endpoint known to answer "largest holders". */
const HOLDER_RPCS = ["https://rpc.magicblock.app/mainnet", ...RPCS];
export const isAddress = (s: unknown): s is string => { if (typeof s !== "string" || s.length < 32 || s.length > 44) return false; try { return base58.decode(s).length === 32; } catch { return false; } };
let last = "";
export const lastRpc = () => (RELAY.includes(last) ? "through GhostAi" : new URL(last || RPCS[0]).hostname);
export async function rpc<T>(method: string, params: unknown[], signal?: AbortSignal): Promise<T> {
  const own = (await settings()).rpc;
  const list = own ? [own] : method === "getTokenLargestAccounts" ? HOLDER_RPCS : [...RPCS, ...RELAY];
  let err: Error | null = null;
  for (const url of list) {
    try {
      const t = AbortSignal.timeout(15_000);
      const r = await fetch(url, { method: "POST", headers: { "content-type": "application/json" }, credentials: "omit", referrerPolicy: "same-origin", body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }), signal: signal ? AbortSignal.any([signal, t]) : t });
      const j = await r.json();
      if (j.error) throw new Error(j.error.message);
      if (!r.ok) throw new Error(`error ${r.status}`);
      last = url;
      return j.result as T;
    } catch (e) { if (signal?.aborted) throw e; err = new NetError(`Solana data is unavailable right now (${new URL(url).hostname}: ${(e as Error).message}).`); }
  }
  throw err!;
}
export const SOL = 1e9;
export const balance = async (a: string, s?: AbortSignal) => (await rpc<{ value: number }>("getBalance", [a, { commitment: "confirmed" }], s)).value / SOL;
export type Sig = { signature: string; blockTime: number | null; err: unknown; slot: number };
export const signatures = (a: string, limit = 20, until?: string, s?: AbortSignal) => rpc<Sig[]>("getSignaturesForAddress", [a, { limit, commitment: "confirmed", ...(until ? { until } : {}) }], s);
type Tx = { meta: { preBalances: number[]; postBalances: number[]; err: unknown; preTokenBalances?: TB[]; postTokenBalances?: TB[] } | null; transaction: { message: { accountKeys: { pubkey: string }[] } }; blockTime: number | null } | null;
type TB = { accountIndex: number; mint: string; owner?: string; uiTokenAmount: { uiAmount: number | null } };
export async function change(sig: string, address: string, s?: AbortSignal) {
  const t = await rpc<Tx>("getTransaction", [sig, { encoding: "jsonParsed", maxSupportedTransactionVersion: 1, commitment: "confirmed" }], s);
  if (!t?.meta) return null;
  const i = t.transaction.message.accountKeys.findIndex((k) => k.pubkey === address);
  const tokens: Record<string, number> = {};
  for (const b of t.meta.postTokenBalances ?? []) if (b.owner === address) tokens[b.mint] = (tokens[b.mint] ?? 0) + (b.uiTokenAmount.uiAmount ?? 0);
  for (const b of t.meta.preTokenBalances ?? []) if (b.owner === address) tokens[b.mint] = (tokens[b.mint] ?? 0) - (b.uiTokenAmount.uiAmount ?? 0);
  return { sol: i < 0 ? 0 : (t.meta.postBalances[i] - t.meta.preBalances[i]) / SOL, tokens: Object.entries(tokens).filter(([, v]) => Math.abs(v) > 1e-9).map(([mint, amount]) => ({ mint, amount })), failed: !!t.meta.err, time: t.blockTime };
}
export const explorer = (kind: "tx" | "account" | "token", id: string) => `https://solscan.io/${kind}/${id}`;
