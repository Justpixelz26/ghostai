import { getAddressEncoder, getProgramDerivedAddress, address, type Address } from "@solana/kit";
import { SITE, TREASURY } from "../src/config.js";
import { classify, merge, PUMP, PUMP_AMM, total, type Entry, type RawTx } from "../server/fees.js";
import { isAddress } from "../server/session.js";

const RPC = () => (process.env.SOLANA_RPC_URL ? [process.env.SOLANA_RPC_URL] : ["https://solana-rpc.publicnode.com", "https://api.mainnet.solana.com"]);
const PAGE = 100;
async function rpc<T>(method: string, params: unknown[]): Promise<T> {
  let err: unknown;
  for (const u of RPC()) try {
    const r = await fetch(u, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }), signal: AbortSignal.timeout(9000) });
    const j = (await r.json()) as { result: T; error?: { message: string } };
    if (j.error) throw new Error(j.error.message);
    return j.result;
  } catch (e) { err = e; }
  throw err;
}
const pda = async (program: string, seed: string, who: string) => (await getProgramDerivedAddress({ programAddress: address(program), seeds: [seed, getAddressEncoder().encode(address(who))] }))[0] as Address;
const reply = (b: unknown, age: number) => new Response(JSON.stringify(b), { headers: { "content-type": "application/json", "cache-control": `public, s-maxage=${age}, stale-while-revalidate=${age * 5}` } });

export async function GET() {
  const wallets = [TREASURY.feeWallet, TREASURY.developmentWallet].filter(Boolean);
  if (!SITE.contractAddress || !wallets.length) return reply({ state: "prelaunch" }, 60);
  if (!wallets.every(isAddress) || !isAddress(SITE.contractAddress)) return reply({ state: "error", why: "The treasury settings contain an invalid address." }, 30);
  const uniq = [...new Set(wallets)];
  try {
    const balances = await Promise.all(uniq.map(async (w) => (await rpc<{ value: number }>("getBalance", [w])).value));
    let partial = false;
    const seen = new Set<string>();
    for (const w of uniq) { const s = await rpc<{ signature: string; err: unknown }[]>("getSignaturesForAddress", [w, { limit: PAGE }]); if (s.length === PAGE) partial = true; for (const x of s) if (!x.err) seen.add(x.signature); }
    const entries: Entry[] = [];
    let missed = 0;
    const list = [...seen];
    for (let i = 0; i < list.length; i += 5) await Promise.all(list.slice(i, i + 5).map(async (sig) => {
      try { const t = await rpc<RawTx | null>("getTransaction", [sig, { encoding: "jsonParsed", maxSupportedTransactionVersion: 0 }]); if (t) entries.push(...classify(t, uniq)); else missed++; } catch { missed++; }
    }));
    let claimable: number | null = null;
    try {
      const v = await pda(PUMP, "creator-vault", TREASURY.feeWallet), a = await pda(PUMP_AMM, "creator_vault", TREASURY.feeWallet);
      const [curve, pool, rent] = await Promise.all([rpc<{ value: number }>("getBalance", [v]), rpc<{ value: { account: { data: { parsed: { info: { tokenAmount: { amount: string } } } } } }[] }>("getTokenAccountsByOwner", [a, { mint: "So11111111111111111111111111111111111111112" }, { encoding: "jsonParsed" }]), rpc<number>("getMinimumBalanceForRentExemption", [0])]);
      claimable = Math.max(0, curve.value - rent) + pool.value.reduce((s, x) => s + Number(x.account.data.parsed.info.tokenAmount.amount), 0);
    } catch { /* shown as unavailable */ }
    let solUsd: { price: number; at: number; source: string } | null = null;
    try {
      const p = (await (await fetch("https://api.dexscreener.com/tokens/v1/solana/So11111111111111111111111111111111111111112", { signal: AbortSignal.timeout(6000) })).json()) as { baseToken: { address: string }; quoteToken: { symbol: string }; priceUsd: string; liquidity?: { usd: number } }[];
      const best = p.filter((x) => x.baseToken.address.startsWith("So1111") && /^USD[CT]$/.test(x.quoteToken.symbol)).sort((x, y) => (y.liquidity?.usd ?? 0) - (x.liquidity?.usd ?? 0))[0];
      if (best) solUsd = { price: +best.priceUsd, at: Date.now(), source: "DEX Screener" };
    } catch { /* optional */ }
    const all = merge(entries);
    return reply({ state: "live", at: Date.now(), wallets: uniq, balance: balances.reduce((a, b) => a + b, 0), claimable, claimed: total(all, "creator-fee"), deposits: total(all, "deposit"), spent: total(all, "spend"), partial, missed, entries: all.slice(0, 60), solUsd }, 120);
  } catch (e) { console.error("treasury", (e as Error).message); return reply({ state: "error", why: "Solana did not answer, so no figures are shown." }, 15); }
}
