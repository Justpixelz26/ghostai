import { isAddress, json } from "../server/session.js";
/** The largest holders of a token, cut down from RugCheck's public report. Free Solana endpoints refuse this question. Nothing about the visitor is passed on or stored. */
type Holder = { address?: unknown; owner?: unknown; pct?: unknown };
export async function GET(r: Request) {
  const mint = new URL(r.url).searchParams.get("mint");
  if (!isAddress(mint)) return json({ error: "That is not a Solana address." }, 400);
  try {
    const a = await fetch(`https://api.rugcheck.xyz/v1/tokens/${mint}/report`, { headers: { accept: "application/json" }, signal: AbortSignal.timeout(12_000), redirect: "error" });
    if (!a.ok) return json({ error: "RugCheck did not answer." }, 502);
    const top = ((await a.json()) as { topHolders?: Holder[] | null }).topHolders;
    if (!Array.isArray(top) || !top.length) return json({ error: "RugCheck has no holder list for this token." }, 404);
    const holders = top.slice(0, 20).filter((h) => isAddress(h.address) && isAddress(h.owner) && typeof h.pct === "number" && h.pct >= 0 && h.pct <= 100).map((h) => ({ owner: h.owner, account: h.address, pct: h.pct }));
    if (!holders.length) return json({ error: "RugCheck has no holder list for this token." }, 404);
    return json({ holders }, 200, { "cache-control": "public, s-maxage=120, stale-while-revalidate=600" });
  } catch { return json({ error: "RugCheck did not answer." }, 502); }
}
