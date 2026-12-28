import { useEffect, useState } from "react";
import { Link } from "wouter";
import { balance, explorer, isAddress, signatures, type Sig } from "../lib/solana";
import { confirmed, createAgentWallet, exportKey, prepare, type Prepared } from "../lib/transfer";
import { type Agent, type AgentWallet, type Draft } from "../lib/types";
import * as V from "../lib/vault";
import { useStore, useVault, useWallet } from "./state";
import { ago, Copy, Dialog, Err, useAct } from "./ui";

export function WalletCard({ w }: { w: AgentWallet }) {
  const [b, setB] = useState<number | null | "bad">(null);
  const [tx, setTx] = useState<Sig[]>([]);
  const [show, setShow] = useState(false);
  const load = () => { setB(null); balance(w.address).then(setB).catch(() => setB("bad")); signatures(w.address, 5).then(setTx).catch(() => {}); };
  useEffect(load, [w.address]);
  return (
    <div>
      <Copy text={w.address} label="Wallet address" />
      <p className="tnum mt-3 text-[1.35rem]">{b === null ? "Reading balance…" : b === "bad" ? "Balance unavailable" : `${b.toLocaleString("en-US", { maximumFractionDigits: 6 })} SOL`}</p>
      {!w.backedUp && <p className="mt-2 text-warn">Not backed up. If this browser's data is cleared, this wallet is gone. Back it up before you send anything to it.</p>}
      <div className="mt-4 flex flex-wrap gap-3"><button className="btn btn-side btn-sm" onClick={() => setShow(true)}>Back up private key</button><button className="btn btn-side btn-sm" onClick={load}>Refresh</button><a className="btn btn-text btn-sm" href={explorer("account", w.address)} target="_blank" rel="noopener noreferrer">View on Solscan</a></div>
      {tx.length > 0 && <ul className="rows tnum mt-4">{tx.map((t) => <li key={t.signature} className="flex justify-between gap-4 py-2"><a className="link truncate" href={explorer("tx", t.signature)} target="_blank" rel="noopener noreferrer">{t.signature.slice(0, 16)}…</a><span className="text-soft">{t.err ? "Failed, " : ""}{t.blockTime ? ago(t.blockTime * 1000) : ""}</span></li>)}</ul>}
      <Reveal w={w} open={show} onClose={() => setShow(false)} />
    </div>
  );
}
function Reveal({ w, open, onClose }: { w: AgentWallet; open: boolean; onClose: () => void }) {
  const [pass, setPass] = useState(""), [key, setKey] = useState("");
  const { busy, error, act } = useAct();
  const close = () => { setKey(""); setPass(""); onClose(); };
  return (
    <Dialog open={open} onClose={close} title="Back up private key">
      {!key ? <form className="grid gap-4" onSubmit={(e) => { e.preventDefault(); void act(async () => { await V.confirmPassphrase(pass); setKey(await exportKey(w)); setPass(""); }); }}>
        <p>Anyone who sees this key controls the wallet. Make sure nobody can see your screen.</p>
        <div><label className="label" htmlFor="rp">Vault passphrase</label><input id="rp" type="password" autoComplete="current-password" className="field" value={pass} onChange={(e) => setPass(e.target.value)} /></div><Err>{error}</Err>
        <button className="btn btn-main" disabled={busy || !pass}>{busy ? "Checking…" : "Show the key"}</button>
      </form> : <div className="grid gap-4"><Copy text={key} label="Private key, works in Phantom and Solflare" /><p>Store it in a password manager or on paper. Never paste it into a website or a chat.</p><button className="btn btn-main" onClick={async () => { await V.put("wallets", { ...w, backedUp: true }); close(); }}>I saved it</button></div>}
    </Dialog>
  );
}
export function AgentWalletPanel({ a }: { a: Agent }) {
  const ws = useStore<AgentWallet>("wallets"), drafts = useStore<Draft>("drafts");
  const vault = useVault();
  const { busy, error, act } = useAct();
  const w = ws?.find((x) => x.agentId === a.id);
  const mine = (drafts ?? []).filter((d) => d.agentId === a.id).sort((x, y) => y.at - x.at);
  return (
    <div className="mt-5 grid max-w-2xl gap-8">
      <section><h2 className="sub">{a.name}'s own wallet</h2>
        {w ? <div className="panel mt-3 p-5"><WalletCard w={w} /></div> : <>
          <p className="mt-2 text-soft">Optional. The key is made on this device and stored encrypted. The agent can see the address and prepare transfers, but only you can sign them.</p>
          {vault.mode !== "passphrase" ? <p className="mt-4">A wallet needs a vault passphrase first. <Link className="link" href="/app/vault">Set one in Ghost Vault</Link></p> : <button className="btn btn-main mt-4" disabled={busy} onClick={() => act(async () => { const n = await createAgentWallet(a.id); await V.put("agents", { ...a, walletId: n.id }); })}>Create a wallet</button>}
          <div className="mt-2"><Err>{error}</Err></div></>}
      </section>
      <section><h2 className="sub">Prepared transfers</h2>
        <p className="mt-2 text-soft">Drafts wait here until you review them. {a.tools.includes("prepare_transfer") ? "" : "This agent cannot prepare any, because that tool is off in its settings."}</p>
        <ul className="mt-3 grid gap-4">{mine.map((d) => <li key={d.id}><DraftCard d={d} w={w} /></li>)}</ul>
        <NewDraft agentId={a.id} />
      </section>
    </div>
  );
}
function NewDraft({ agentId }: { agentId: string }) {
  const [to, setTo] = useState(""), [sol, setSol] = useState("");
  const { error, act } = useAct();
  return <details className="mt-4"><summary className="link min-h-11 cursor-pointer py-2">Prepare one yourself</summary><form className="mt-3 grid gap-3" onSubmit={(e) => { e.preventDefault(); void act(async () => { if (!isAddress(to.trim())) throw new Error("Enter a valid Solana address."); if (!(+sol > 0)) throw new Error("Enter an amount above zero."); await V.put("drafts", { id: crypto.randomUUID(), agentId, to: to.trim(), sol: +sol, note: "Prepared by you", status: "waiting", at: Date.now() } satisfies Draft); setTo(""); setSol(""); }); }}><div><label className="label" htmlFor="dt">Send to</label><input id="dt" className="field tnum" value={to} onChange={(e) => setTo(e.target.value)} /></div><div><label className="label" htmlFor="ds">Amount in SOL</label><input id="ds" className="field tnum" inputMode="decimal" value={sol} onChange={(e) => setSol(e.target.value)} /></div><Err>{error}</Err><button className="btn btn-side">Save draft</button></form></details>;
}
function DraftCard({ d, w }: { d: Draft; w?: AgentWallet }) {
  const conn = useWallet();
  const [from, setFrom] = useState<"agent" | "connected">(w ? "agent" : "connected");
  const [p, setP] = useState<Prepared | null>(null), [pass, setPass] = useState(""), [msg, setMsg] = useState("");
  const { busy, error, act } = useAct();
  const review = () => act(async () => { setP(null); setP(await prepare(from === "agent" ? { kind: "agent", wallet: w! } : { kind: "connected" }, d.to, d.sol)); });
  const send = () => act(async () => {
    if (from === "agent") await V.confirmPassphrase(pass);
    // Rebuilt right before sending, so what was shown is what is signed, with a fresh time limit.
    const q = await prepare(from === "agent" ? { kind: "agent", wallet: w! } : { kind: "connected" }, d.to, d.sol);
    if (!q.ok) throw new Error(q.error);
    const sig = await q.send();
    await V.put("drafts", { ...d, status: "sent", signature: sig });
    setPass(""); setP(null); setMsg((await confirmed(sig)) ? "Confirmed on Solana." : "Sent, but not confirmed yet. Check Solscan before you try again.");
  });
  return (
    <div className="panel p-5">
      <p className="tnum text-[1.2rem]">{d.sol} SOL</p><p className="tnum mt-1 break-all">to {d.to}</p><p className="hint mt-1">{d.note}, {ago(d.at)}</p>
      {d.status === "sent" ? <p className="mt-3"><a className="link" href={explorer("tx", d.signature!)} target="_blank" rel="noopener noreferrer">View the transaction</a> {msg}</p> : d.status === "rejected" ? <p className="mt-3 text-soft">You rejected this.</p> : <>
        <div className="mt-4"><label className="label" htmlFor={`f${d.id}`}>Pay from</label><select id={`f${d.id}`} className="field" value={from} onChange={(e) => { setFrom(e.target.value as typeof from); setP(null); }}>{w && <option value="agent">The agent's wallet</option>}<option value="connected">{conn.account ? `Your connected wallet (${conn.account.address.slice(0, 4)}…)` : "Your own wallet (connect it first)"}</option></select></div>
        {p && (p.ok ? <div className="mt-4"><p>Solana accepts this in a test run. Network fee: {p.fee} SOL, paid by the sending wallet. It cannot be undone once sent.</p>{from === "agent" && <div className="mt-3"><label className="label" htmlFor={`p${d.id}`}>Vault passphrase</label><input id={`p${d.id}`} type="password" autoComplete="current-password" className="field" value={pass} onChange={(e) => setPass(e.target.value)} /></div>}</div> : <div className="mt-4"><Err>{p.error}</Err></div>)}
        <div className="mt-3"><Err>{error}</Err></div>
        <div className="mt-4 flex flex-wrap gap-3">{p?.ok ? <button className="btn btn-main" disabled={busy || (from === "agent" && !pass)} onClick={send}>{busy ? "Working…" : `Sign and send ${d.sol} SOL`}</button> : <button className="btn btn-main" disabled={busy || (from === "connected" && !conn.account)} onClick={review}>{busy ? "Checking…" : "Review"}</button>}<button className="btn btn-side" disabled={busy} onClick={() => void V.put("drafts", { ...d, status: "rejected" })}>Reject</button></div>
      </>}
    </div>
  );
}
