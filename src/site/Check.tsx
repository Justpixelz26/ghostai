import { useState } from "react";
import { SAVED, type Reading } from "../lib/saved";
import type { ToolResult } from "../lib/tools";
type View = { name: string; symbol?: string; when: string; live: boolean; rows: [string, string, ("ok" | "warn")?][]; flags: string[]; links: { name: string; url: string }[] };

const fromSaved = (r: Reading): View => ({
  name: r.name, symbol: r.symbol, live: false, when: `Saved reading from ${r.taken}`,
  rows: ([["Can create more tokens", r.mint ? `Yes, ${r.mint} can` : "No", r.mint ? "warn" : "ok"], ["Can freeze holders", r.freeze ? `Yes, ${r.freeze} can` : "No", r.freeze ? "warn" : "ok"], ["Largest holder", r.largest], ["Ten largest holders", r.ten], ["Price", r.price && `${r.price} (${r.change} today)`], ["Liquidity, all pools", r.liquidity], ["Volume, 24 hours", r.volume], ["Trading since", r.since]] as [string, string | undefined, ("ok" | "warn")?][]).filter((x): x is [string, string, ("ok" | "warn")?] => !!x[1]),
  flags: [r.mint && "More tokens can still be created.", r.freeze && "Holder accounts can be frozen."].filter(Boolean) as string[],
  links: [{ name: r.price ? "DEX Screener" : "Solscan", url: r.link }],
});
const fromLive = (m: ToolResult | null, s: ToolResult | null): View => {
  const mr = (m?.data as { rows?: [string, string][] } | undefined)?.rows ?? [], sr = (s?.data as { rows?: [string, string][] } | undefined)?.rows ?? [], pick = (k: string) => mr.find((r) => r[0] === k);
  return { name: pick("Token")?.[1] ?? "This token", live: true, when: `Read live at ${new Date().toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}`,
    rows: [...sr.filter(([k]) => k !== "Supply").map(([k, v]) => [k, v, /^Can /.test(k) ? (v === "No" ? "ok" : "warn") : undefined] as [string, string, ("ok" | "warn")?]), ...["Price", "Liquidity, all pools", "Volume, 24 hours", "Oldest pool"].map(pick).filter((x): x is [string, string] => !!x)],
    flags: (s?.data as { flags?: string[] } | undefined)?.flags ?? [], links: [...(s?.sources ?? []), ...(m?.sources ?? [])].map((x) => ({ name: x.name, url: x.url })) };
};
/** The app's own token check, on the front page. It asks nobody until the button is pressed. */
export function TokenCheck() {
  const [addr, setAddr] = useState(SAVED[0].address), [v, setV] = useState<View>(fromSaved(SAVED[0])), [busy, setBusy] = useState(false), [note, setNote] = useState("");
  const pick = (r: Reading) => { setAddr(r.address); setV(fromSaved(r)); setNote(""); };
  const go = async () => {
    setBusy(true); setNote("");
    try {
      const { toolByName } = await import("../lib/tools"), { isAddress } = await import("../lib/solana");
      const a = addr.trim();
      if (!isAddress(a)) { setNote("That is not a Solana address. Copy the token's contract address and paste it here."); return; }
      const run = (n: string) => toolByName(n)!.run({ address: a }, { signal: AbortSignal.timeout(12000) } as never).catch(() => null);
      const [m, s] = await Promise.all([run("token_market"), run("token_safety")]);
      if (m || s) { setV(fromLive(m, s)); if (!s) setNote("Solana's public endpoint did not answer, so this shows market data only."); return; }
      const old = SAVED.find((r) => r.address === a);
      if (old) setV(fromSaved(old));
      setNote(old ? "The live sources did not answer. This is the saved reading." : "The live sources did not answer. Try again in a moment.");
    } finally { setBusy(false); }
  };
  return (
    <div className="tc">
      <form onSubmit={(e) => { e.preventDefault(); void go(); }}><label htmlFor="ca">Check a token</label><div className="tc-in"><input id="ca" value={addr} spellCheck={false} autoComplete="off" placeholder="Token contract address" onFocus={(e) => e.target.select()} onChange={(e) => setAddr(e.target.value)} /><button className="btn btn-main" disabled={busy || !addr.trim()}>{busy ? "Checking" : "Check"}</button></div></form>
      <div className="tc-pick"><span>Or try</span>{SAVED.map((r) => <button key={r.symbol} aria-pressed={addr === r.address} onClick={() => pick(r)}>{r.symbol}</button>)}</div>
      <div className="tc-out" aria-live="polite" aria-busy={busy}>
        <div className="tc-h"><b>{v.name}{v.symbol && <span> {v.symbol}</span>}</b><small className={v.live ? "text-good" : ""}>{v.when}</small></div>
        <dl>{v.rows.map(([k, x, c]) => <div key={k}><dt>{k}</dt><dd className={c}>{x}</dd></div>)}</dl>
        <p className="tc-sum">{v.flags.length ? `${v.flags.length} thing${v.flags.length > 1 ? "s" : ""} to know: ${v.flags.join(" ")}` : "Nobody can mint more or freeze holders. That does not make it a good buy."}</p>
        {note && <p className="tc-note" role="status">{note}</p>}
        <p className="tc-src">{v.links.map((l) => <a key={l.url} href={l.url} target="_blank" rel="noopener noreferrer">{l.name}</a>)}</p>
      </div>
    </div>
  );
}
