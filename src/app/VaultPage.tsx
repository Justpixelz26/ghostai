import { useEffect, useState } from "react";
import { Link } from "wouter";
import type { Agent, AgentWallet, Memory } from "../lib/types";
import { stopAllHosted } from "../lib/hosted";
import * as V from "../lib/vault";
import { useStore, useVault } from "./state";
import { Confirm, Copy, Dialog, Err, save, useAct } from "./ui";
import { WalletCard } from "./AgentWallet";
import { WalletButton } from "./WalletButton";

const NAMES: Record<V.Store, string> = { conversations: "Chats", agents: "Agents", memories: "Agent notes", runs: "Agent history", wallets: "Agent wallets", drafts: "Prepared transfers", watch: "Watched activity", settings: "Settings" };
export default function VaultPage() {
  const v = useVault();
  const agents = useStore<Agent>("agents"), mem = useStore<Memory>("memories"), ws = useStore<AgentWallet>("wallets");
  const [n, setN] = useState<Partial<Record<V.Store, number>>>({});
  const [pass, setPass] = useState(false), [code, setCode] = useState("");
  useEffect(() => { const f = () => void Promise.all(V.STORES.map(async (s) => [s, await V.count(s)] as const)).then((x) => setN(Object.fromEntries(x))); f(); const u = V.STORES.map((s) => V.subscribeStore(s, f)); return () => u.forEach((x) => x()); }, []);
  return (
    <div className="page">
      <h1 className="title">Ghost Vault</h1>
      <section className="panel mt-6 p-5">
        <h2 className="sub">{v.mode === "passphrase" ? "Locked with your passphrase" : "Encrypted, without a passphrase yet"}</h2>
        <p className="mt-2 max-w-prose text-soft">{v.mode === "passphrase" ? "Everything below is encrypted with a key that only your passphrase or recovery code can open. It is not stored anywhere else, so nobody can reset it for you." : "Everything is encrypted with a key kept in this browser. Anyone who can use this browser can open it. A passphrase closes that gap, and agent wallets need one."}</p>
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <button className={`btn ${v.mode === "passphrase" ? "btn-side" : "btn-main"}`} onClick={() => setPass(true)}>{v.mode === "passphrase" ? "Change passphrase" : "Set a passphrase"}</button>
          {v.mode === "passphrase" && <><button className="btn btn-side" onClick={() => V.lock()}>Lock now</button><label className="flex items-center gap-2">Lock after <select className="field !w-auto" value={v.idleMinutes} onChange={(e) => void V.setIdle(+e.target.value)}>{[5, 15, 30, 60, 0].map((m) => <option key={m} value={m}>{m ? `${m} minutes` : "never"}</option>)}</select></label></>}
        </div>
      </section>
      <section className="mt-10"><h2 className="sub">What is stored</h2><p className="mt-1 text-soft">All of it is on this device. GhostAi has no copy. {agents?.some((a) => a.hosted) && "The exception is a watcher you left running in the background: we hold its wallet addresses and recent alerts until you stop it."}{agents?.some((a) => a.job) && " An agent that writes a daily report also has its task and its last two weeks of reports on our server, encrypted."}</p>
        <dl className="rows tnum mt-3 max-w-xl">{V.STORES.map((s) => <div key={s} className="flex items-center justify-between gap-4 py-2.5"><dt>{NAMES[s]}</dt><dd className="flex items-center gap-4"><span>{n[s] ?? 0}</span>{["conversations", "runs", "watch"].includes(s) && !!n[s] && <Confirm className="btn btn-text btn-sm" label="Delete" yes={`Delete ${NAMES[s].toLowerCase()}`} ask={`This removes ${n[s]} saved items from this device.`} onYes={async () => { for (const r of await V.raw(s)) await V.del(s, r.id); }} />}</dd></div>)}</dl></section>
      <section className="mt-10"><h2 className="sub">Agent memory</h2>{agents?.length ? <ul className="rows mt-2 max-w-xl">{agents.map((a) => <li key={a.id} className="flex justify-between gap-4 py-2.5"><Link className="link" href={`/app/agents/${a.id}`}>{a.name}</Link><span className="tnum text-soft">{(mem ?? []).filter((m) => m.agentId === a.id).length} notes</span></li>)}</ul> : <p className="mt-2 text-soft">Agents you create keep their notes here, each separate from the others.</p>}</section>
      <section className="mt-10"><h2 className="sub">Wallets</h2><p className="mb-4 mt-1 max-w-prose text-soft">Your own wallet stays in Phantom, Solflare or another wallet app. Agent wallets are made here.</p><WalletButton className="btn btn-side" />
        {ws?.map((w) => <div key={w.id} className="panel mt-4 max-w-2xl p-5"><p className="mb-3 font-semibold">{agents?.find((a) => a.id === w.agentId)?.name ?? "Deleted agent"}</p><WalletCard w={w} />{!agents?.some((a) => a.id === w.agentId) && <div className="mt-4"><Confirm label="Delete this wallet" yes="Delete this wallet" ask="Its key is erased. Any SOL or tokens in it are lost unless you backed up the key." onYes={() => V.del("wallets", w.id)} /></div>}</div>)}</section>
      <Move />
      <section className="mt-12 border-t border-line pt-6"><h2 className="sub">Erase everything</h2><p className="mt-1 max-w-prose text-soft">Deletes every chat, agent, note, key and downloaded model in this browser.</p><div className="mt-4"><Confirm className="btn btn-bad" label="Erase everything" yes="Erase everything" ask={`This cannot be undone.${ws?.some((w) => !w.backedUp) ? " An agent wallet has not been backed up. Anything in it will be lost." : ""}`} onYes={async () => { await stopAllHosted(); await V.eraseAll(); location.href = "/"; }} /></div></section>
      <SetPass open={pass} onClose={() => setPass(false)} onCode={(c) => { setPass(false); setCode(c); }} />
      <Dialog open={!!code} onClose={() => setCode("")} title="Save your recovery code"><p>This opens your vault if you forget the passphrase. It is shown once.</p><div className="mt-4"><Copy text={code} label="Recovery code" /></div><button className="btn btn-main mt-5" onClick={() => setCode("")}>I saved it</button></Dialog>
    </div>
  );
}
function SetPass({ open, onClose, onCode }: { open: boolean; onClose: () => void; onCode: (c: string) => void }) {
  const [a, setA] = useState(""), [b, setB] = useState(""), [old, setOld] = useState("");
  const v = useVault();
  const { busy, error, act } = useAct();
  return <Dialog open={open} onClose={onClose} title={v.mode === "passphrase" ? "Change passphrase" : "Set a passphrase"}><form className="grid gap-4" onSubmit={(e) => { e.preventDefault(); void act(async () => { if (a !== b) throw new Error("The two passphrases are different."); if (v.mode === "passphrase") await V.confirmPassphrase(old); const c = await V.setPassphrase(a); setA(""); setB(""); setOld(""); onCode(c); }); }}>
    {v.mode === "passphrase" && <div><label className="label" htmlFor="p0">Current passphrase</label><input id="p0" type="password" autoComplete="current-password" className="field" value={old} onChange={(e) => setOld(e.target.value)} /></div>}
    <div><label className="label" htmlFor="p1">New passphrase</label><input id="p1" type="password" autoComplete="new-password" className="field" value={a} onChange={(e) => setA(e.target.value)} /><p className="hint mt-1">At least 10 characters. Four or five random words work well.</p></div>
    <div><label className="label" htmlFor="p2">Type it again</label><input id="p2" type="password" autoComplete="new-password" className="field" value={b} onChange={(e) => setB(e.target.value)} /></div>
    <Err>{error}</Err><button className="btn btn-main" disabled={busy || !a}>{busy ? "Encrypting…" : "Save passphrase"}</button>
  </form></Dialog>;
}
function Move() {
  const [p, setP] = useState(""), [f, setF] = useState<File | null>(null), [q, setQ] = useState(""), [done, setDone] = useState("");
  const out = useAct(), inn = useAct();
  return <section className="mt-10"><h2 className="sub">Take a copy or bring one in</h2><p className="mt-1 max-w-prose text-soft">The file is encrypted with a passphrase you choose for it. Agent wallet keys and saved service keys are left out.</p>
    <div className="mt-4 grid max-w-3xl gap-8 md:grid-cols-2">
      <form className="grid content-start gap-3" onSubmit={(e) => { e.preventDefault(); void out.act(async () => { save("ghostai-backup.json", await V.exportAll(p)); setP(""); }); }}><div><label className="label" htmlFor="xp">Passphrase for the file</label><input id="xp" type="password" autoComplete="new-password" className="field" value={p} onChange={(e) => setP(e.target.value)} /></div><Err>{out.error}</Err><button className="btn btn-side" disabled={out.busy || !p}>{out.busy ? "Encrypting…" : "Export"}</button></form>
      <form className="grid content-start gap-3" onSubmit={(e) => { e.preventDefault(); void inn.act(async () => { const n = await V.importAll(await f!.text(), q); setQ(""); setDone(`${n} items were added.`); }); }}><div><label className="label" htmlFor="xf">Backup file</label><input id="xf" type="file" accept=".json,application/json" className="field" onChange={(e) => { setF(e.target.files?.[0] ?? null); setDone(""); }} /></div>{f && <div><label className="label" htmlFor="xq">Its passphrase</label><input id="xq" type="password" autoComplete="off" className="field" value={q} onChange={(e) => setQ(e.target.value)} /></div>}<Err>{inn.error}</Err>{done && <p role="status" className="text-good">{done}</p>}<button className="btn btn-side" disabled={inn.busy || !f || !q}>{inn.busy ? "Opening…" : "Import"}</button></form>
    </div></section>;
}
