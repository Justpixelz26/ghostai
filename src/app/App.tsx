import { Mark } from "../ghost/Mark";
import { useEffect, useState, type ReactNode } from "react";
import { Bot, Landmark, LockKeyhole, MessageSquareText, Settings2 } from "lucide-react";
import { Link, Redirect, Route, Switch, useLocation } from "wouter";
import { CLOSED_AI, SITE } from "../config";
import { anyLive, scheduler } from "../lib/runner";
import * as V from "../lib/vault";
import { startWallets } from "../lib/wallet";
import { AddAgent, AgentList, AgentPage } from "./Agents";
import Directory from "./Directory";
import Network from "./Network";
import SettingsPage from "./Settings";
import { useVault } from "./state";
import Treasury from "./Treasury";
import { Confirm, Err, useAct } from "./ui";
import VaultPage from "./VaultPage";
import { WalletButton } from "./WalletButton";

const NAV = [["/app", "Ghost Network", "Chat", MessageSquareText], ["/app/agents", "Ghost Agents", "Agents", Bot], ["/app/vault", "Ghost Vault", "Vault", LockKeyhole], ["/app/treasury", "Treasury", "Treasury", Landmark], ["/app/settings", "Settings", "Settings", Settings2]] as const;

export default function App() {
  const v = useVault();
  const [loc] = useLocation();
  useEffect(() => { void V.start(); startWallets(); return scheduler(); }, []);
  useEffect(() => { document.title = `${NAV.find(([p]) => (p === "/app" ? loc === p || loc.startsWith("/app/c/") : loc.startsWith(p)))?.[1] ?? "App"} | ${SITE.name}`; }, [loc]);
  // Lock again after a quiet spell. Running agents keep it open until they finish.
  useEffect(() => {
    if (v.mode !== "passphrase" || v.status !== "open" || !v.idleMinutes) return;
    let last = Date.now();
    const seen = () => { last = Date.now(); };
    const t = setInterval(() => { if (Date.now() - last > v.idleMinutes * 60_000 && !anyLive()) V.lock(); }, 10_000);
    for (const e of ["pointerdown", "keydown"]) addEventListener(e, seen, { passive: true });
    return () => { clearInterval(t); for (const e of ["pointerdown", "keydown"]) removeEventListener(e, seen); };
  }, [v.mode, v.status, v.idleMinutes]);
  const on = (p: string) => (p === "/app" ? loc === p || loc.startsWith("/app/c/") : loc.startsWith(p)) ? ("page" as const) : undefined;
  const open = v.status === "open";
  const gate = (el: ReactNode) => (open ? el : v.status === "loading" ? <div className="page"><p role="status">Opening your vault…</p></div> : <Locked />);
  return (
    <div className="shell">
      <aside className="side">
        <Link href="/" className="brand px-3 text-[1.25rem] font-semibold tracking-[-0.03em]"><Mark />{SITE.name}</Link>
        <nav className="mt-6 grid gap-1" aria-label="App">{NAV.map(([p, n, , I]) => <Link key={p} href={p} aria-current={on(p)}><I size={19} strokeWidth={1.75} aria-hidden /> {n}</Link>)}</nav>
        <div className="mt-auto grid gap-2 px-1"><WalletButton /><Link href="/docs" className="btn btn-text btn-sm !justify-start">Docs</Link></div>
      </aside>
      <main className="min-w-0">
        <Switch>
          <Route path="/app/treasury"><Treasury /></Route>
          <Route path="/app/agents/add">{gate(<AddAgent />)}</Route>
          {CLOSED_AI && <Route path="/app/agents/directory"><Directory /></Route>}
          <Route path="/app/agents/:id">{gate(<AgentPage />)}</Route>
          <Route path="/app/agents">{gate(<AgentList />)}</Route>
          <Route path="/app/vault">{gate(<VaultPage />)}</Route>
          <Route path="/app/settings">{gate(<SettingsPage />)}</Route>
          <Route path="/app/c/:id">{gate(<Network key="network" />)}</Route>
          <Route path="/app">{gate(<Network key="network" />)}</Route>
          <Route><Redirect to="/app" /></Route>
        </Switch>
      </main>
      <nav className="tabbar" aria-label="App">{NAV.map(([p, , n, I]) => <Link key={p} href={p} aria-current={on(p)}><I size={21} strokeWidth={1.75} aria-hidden />{n}</Link>)}</nav>
    </div>
  );
}
function Locked() {
  const v = useVault();
  const [s, setS] = useState(""), [rec, setRec] = useState(false);
  const { busy, error, act } = useAct();
  if (v.status === "error") return <div className="page"><h1 className="title">Storage is blocked</h1><p className="mt-3 max-w-prose">{v.error} Open {SITE.name} in a normal window and try again.</p></div>;
  return (
    <div className="page"><form className="mx-auto mt-[10vh] grid max-w-sm gap-5" onSubmit={(e) => { e.preventDefault(); void act(() => V.unlock(s, rec ? "recovery" : "pass")); }}>
      <h1 className="title">Your vault is locked</h1>
      <div><label className="label" htmlFor="pw">{rec ? "Recovery code" : "Passphrase"}</label><input id="pw" autoFocus className="field" type={rec ? "text" : "password"} autoComplete={rec ? "off" : "current-password"} value={s} onChange={(e) => setS(e.target.value)} /></div>
      <Err>{error}</Err>
      <button className="btn btn-main" disabled={busy || !s}>{busy ? "Opening…" : "Open vault"}</button>
      <div className="flex flex-wrap justify-between gap-2"><button type="button" className="btn btn-text btn-sm" onClick={() => { setRec(!rec); setS(""); }}>{rec ? "Use my passphrase" : "Use my recovery code"}</button><Confirm className="btn btn-text btn-sm" label="Erase and start over" yes="Erase everything" ask="This deletes every chat, agent, note and agent wallet in this browser. Funds in an agent wallet without a backup are lost for good." onYes={async () => { await V.eraseAll(); location.href = "/app"; }} /></div>
    </form></div>
  );
}
