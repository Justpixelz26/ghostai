import Contract from "./Contract";
import { useEffect, useState } from "react";
import { ACTIVE_COSTS, EXPENSES, ROADMAP, SITE, TARGETS } from "../config";
import { explorer } from "../lib/solana";

type T = { state: "prelaunch" } | { state: "error"; why: string } | { state: "live"; at: number; wallets: string[]; balance: number; claimable: number | null; claimed: number; deposits: number; spent: number; partial: boolean; missed: number; entries: { id: string; signature: string; at: number | null; kind: "creator-fee" | "deposit" | "spend"; lamports: number; note: string }[]; solUsd: { price: number; at: number; source: string } | null };
const KIND = { "creator-fee": "Creator fee claimed", deposit: "Other deposit", spend: "Spent" };
export default function Treasury() {
  const [t, setT] = useState<T | null>(null);
  useEffect(() => { void fetch("/api/treasury").then((r) => { if (!r.ok) throw 0; return r.json(); }).then(setT).catch(() => setT(SITE.contractAddress ? { state: "error", why: "The treasury data did not load, so no figures are shown." } : { state: "prelaunch" })); }, []);
  const sol = (l: number) => `${(l / 1e9).toLocaleString("en-US", { maximumFractionDigits: 4 })} SOL`;
  const usd = (l: number) => (t?.state === "live" && t.solUsd ? `about $${((l / 1e9) * t.solUsd.price).toLocaleString("en-US", { maximumFractionDigits: 0 })}` : "");
  const off = EXPENSES.reduce((s, e) => s + e.usd, 0), monthly = ACTIVE_COSTS.reduce((s, c) => s + c.usdPerMonth, 0);
  return (
    <div className="page">
      <h1 className="title">Development Treasury</h1>
      <p className="mt-2 max-w-prose text-soft">Creator fees are meant to pay for {SITE.name}'s development and infrastructure. More funding allows more features. It does not promise dates or say anything about the token's price.</p>
      <section className="panel mt-6 p-5" aria-live="polite">
        {!t ? <p role="status">Reading Solana…</p> : t.state === "prelaunch" && SITE.contractAddress ? <><Contract /><p className="mt-3 max-w-prose text-soft">This is the only {SITE.name} token. No treasury wallet has been published yet, so there are no fee figures to show. Once one is, this page reads it from Solana and links every transaction.</p></>
          : t.state === "prelaunch" ? <><h2 className="sub">The token has not launched</h2><p className="mt-2 max-w-prose text-soft">There is no contract address, no treasury wallet and no revenue yet. Once they exist, this page reads them from Solana and links every transaction. If someone offers you a {SITE.name} token now, it is not ours.</p></>
          : t.state === "error" ? <><h2 className="sub">Figures unavailable</h2><p className="mt-2">{t.why}</p></> : <>
            <Contract />
            <dl className="rows tnum mt-4 max-w-xl">{([["Creator fees claimed", t.claimed], ["Creator fees waiting to be claimed", t.claimable], ["Other deposits", t.deposits], ["Spent from the wallets", t.spent], ["Balance now", t.balance]] as [string, number | null][]).map(([k, v]) => <div key={k} className="flex flex-wrap justify-between gap-x-4 py-2.5"><dt>{k}</dt><dd>{v === null ? "Unavailable" : <>{sol(v)} <span className="text-soft">{usd(v)}</span></>}</dd></div>)}</dl>
            <p className="hint mt-3">Read at {new Date(t.at).toLocaleString()}.{t.solUsd ? ` Dollar values use ${t.solUsd.source} at that time.` : " Dollar values are unavailable."}{t.partial ? " Covers the latest 100 transactions of each wallet, not the full history." : ""}{t.missed ? ` ${t.missed} transactions could not be read.` : ""}</p>
          </>}
      </section>
      {t?.state === "live" && <section className="mt-10"><h2 className="sub">Transactions</h2>{t.entries.length ? <ul className="rows tnum mt-2">{t.entries.map((e) => <li key={e.id} className="flex flex-wrap justify-between gap-x-6 gap-y-1 py-2.5"><span>{KIND[e.kind]}</span><span>{sol(e.lamports)} <a className="link ml-3 text-soft" href={explorer("tx", e.signature)} target="_blank" rel="noopener noreferrer">{e.at ? new Date(e.at).toLocaleDateString() : "View"}</a></span></li>)}</ul> : <p className="mt-2 text-soft">No transactions yet.</p>}</section>}
      <section className="mt-10"><h2 className="sub">Roadmap</h2>
        <ol className="rows mt-2">{ROADMAP.map((r, i) => <li key={r.name} className="grid gap-x-8 gap-y-1 py-5 md:grid-cols-[12rem_1fr]"><div><h3 className="font-semibold">Phase {i + 1}: {r.name}</h3><p className={r.status === "Available" ? "text-good" : "text-soft"}>{r.status}</p></div><div><p>{r.summary}</p><p className="mt-1.5 text-soft">{r.items.join(". ")}.</p>{i > 0 && (() => { const g = TARGETS.filter((x) => x.phase === i + 1); return <p className="hint mt-1.5">{g.length ? g.map((x) => `${x.what}: $${x.usdPerMonth} a month (${x.source})`).join(". ") : "No funding target yet. One is set only from a real quote."}</p>; })()}</div></li>)}</ol></section>
      <section className="mt-10 max-w-xl"><h2 className="sub">Running costs</h2><ul className="rows tnum mt-2">{ACTIVE_COSTS.map((c) => <li key={c.what} className="flex justify-between gap-6 py-2.5"><span>{c.what}</span><span>${c.usdPerMonth}</span></li>)}<li className="flex justify-between gap-6 py-2.5 font-semibold"><span>Each month</span><span>${monthly}</span></li></ul>
        <h2 className="sub mt-8">Paid outside Solana</h2>{EXPENSES.length ? <ul className="rows tnum mt-2">{EXPENSES.map((e) => <li key={e.date + e.what} className="flex justify-between gap-6 py-2.5"><span>{e.date}, {e.what} {e.receipt && <a className="link" href={e.receipt} target="_blank" rel="noopener noreferrer">Receipt</a>}</span><span>${e.usd}</span></li>)}<li className="py-2.5 text-right font-semibold">${off}</li></ul> : <p className="mt-2 text-soft">Nothing yet. Card and invoice payments are listed here by hand, separate from on-chain data.</p>}</section>
    </div>
  );
}
