import { isAddress, json } from "../server/session.js";
/** Who made a token and what RugCheck noticed about it, cut down from its public report. Nothing about the visitor is passed on or stored. */
const num = (x: unknown) => (typeof x === "number" && isFinite(x) && x >= 0 ? x : null);
const str = (x: unknown, n: number) => (typeof x === "string" ? x.replace(/[\u0000-\u001f<>\u200b-\u200f\u202a-\u202e]/g, " ").trim().slice(0, n) : "");
export function brief(j: any) {
  const pools = (Array.isArray(j?.markets) ? j.markets : []).map((m: any) => m?.lp).filter((l: any) => l && num(l.lpTotalSupply)); // Pools without shares, such as concentrated ones, cannot be locked this way.
  const big = pools.sort((a: any, b: any) => (num(b.quoteUSD) ?? 0) - (num(a.quoteUSD) ?? 0))[0];
  const made = Array.isArray(j?.creatorTokens) ? j.creatorTokens.filter((t: any) => isAddress(t?.mint)) : null;
  return {
    creator: isAddress(j?.creator) ? j.creator : null, made: made ? made.length : null,
    holders: num(j?.totalHolders) || null, rugged: j?.rugged === true, insiders: num(j?.graphInsidersDetected), changeable: typeof j?.tokenMeta?.mutable === "boolean" ? j.tokenMeta.mutable : null,
    launchpad: str(j?.launchpad?.name, 40) || null, locked: big && num(big.lpLockedPct) != null ? Math.min(100, big.lpLockedPct) : null,
    risks: (Array.isArray(j?.risks) ? j.risks : []).slice(0, 10).map((r: any) => ({ name: str(r?.name, 80), about: str(r?.description, 160), level: r?.level === "danger" ? "danger" : "warn" })).filter((r: { name: string }) => r.name),
  };
}
export async function GET(r: Request) {
  const mint = new URL(r.url).searchParams.get("mint");
  if (!isAddress(mint)) return json({ error: "That is not a Solana address." }, 400);
  try {
    const a = await fetch(`https://api.rugcheck.xyz/v1/tokens/${mint}/report`, { headers: { accept: "application/json" }, signal: AbortSignal.timeout(20_000), redirect: "error" });
    if (!a.ok) return json({ error: "RugCheck did not answer." }, 502);
    return json(brief(await a.json()), 200, { "cache-control": "public, s-maxage=300, stale-while-revalidate=900" });
  } catch { return json({ error: "RugCheck did not answer." }, 502); }
}
