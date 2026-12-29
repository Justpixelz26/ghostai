import { useEffect, useState } from "react";
import { forgetNear, nearVerify, NEAR_MODELS, ollamaCheck, saveSettings } from "../lib/inference";
import { ironclawCheck } from "../lib/runner";
import { RPCS } from "../lib/solana";
import { useSettings, useVault } from "./state";
import { Err, useAct } from "./ui";
import { Link } from "wouter";
import { WalletButton } from "./WalletButton";

export default function SettingsPage() {
  const s = useSettings();
  useEffect(() => { if (s && location.hash) document.getElementById(location.hash.slice(1))?.scrollIntoView(); }, [!!s]);
  if (!s) return <div className="page"><p role="status">Opening…</p></div>;
  return <div className="page max-w-3xl"><h1 className="title">Settings</h1><Profile s={s} /><Ollama s={s} /><Iron s={s} /><Near s={s} /><Rpc s={s} /><Notify s={s} /></div>;
}
type P = { s: NonNullable<ReturnType<typeof useSettings>> };
const Sec = ({ id, title, children }: { id: string; title: string; children: React.ReactNode }) => <section id={id} className="mt-9 scroll-mt-6 border-t border-line pt-6"><h2 className="sub">{title}</h2><div className="mt-3 grid gap-4">{children}</div></section>;

function Profile({ s }: P) {
  const [n, setN] = useState(s.name);
  return <section className="mt-6 grid gap-4"><div><label className="label" htmlFor="nm">Your name</label><input id="nm" className="field max-w-sm" value={n} maxLength={40} onChange={(e) => setN(e.target.value)} onBlur={() => void saveSettings({ name: n })} /><p className="hint mt-1">Kept on this device. No email is needed.</p></div><div><WalletButton className="btn btn-side" /></div></section>;
}
function Ollama({ s }: P) {
  const [u, setU] = useState(s.ollama.url), [ok, setOk] = useState("");
  const { busy, error, act } = useAct();
  const site = location.origin;
  return <Sec id="ollama" title="Ollama on this computer">
    <ol className="list-decimal space-y-3 pl-5"><li>Install it from <a className="link" href="https://ollama.com/download" target="_blank" rel="noopener noreferrer">ollama.com/download</a>.</li><li>Get a model. In a terminal, run:<code className="code mt-2">ollama pull qwen3:4b</code></li><li>Let this website talk to it, then start Ollama again:
      <details className="mt-2"><summary className="link cursor-pointer py-1">Mac</summary><code className="code mt-1">launchctl setenv OLLAMA_ORIGINS "{site}"</code><p className="hint mt-1">Then quit Ollama from the menu bar and open it again.</p></details>
      <details><summary className="link cursor-pointer py-1">Windows</summary><code className="code mt-1">setx OLLAMA_ORIGINS "{site}"</code><p className="hint mt-1">Then quit Ollama from the taskbar and open it again.</p></details>
      <details><summary className="link cursor-pointer py-1">Linux</summary><code className="code mt-1">OLLAMA_ORIGINS="{site}" ollama serve</code></details></li><li>If the browser asks to reach devices on your local network, allow it. Chrome and Edge work best. Safari blocks this connection.</li></ol>
    <form className="flex flex-wrap items-end gap-3" onSubmit={(e) => { e.preventDefault(); setOk(""); void act(async () => { const r = await ollamaCheck(u); await saveSettings({ ollama: { url: u } }); setOk(`Connected to version ${r.version}, with ${r.models.length} models.`); }); }}><div className="min-w-0 flex-1 basis-60"><label className="label" htmlFor="ou">Address</label><input id="ou" className="field" value={u} onChange={(e) => setU(e.target.value)} /></div><button className="btn btn-side" disabled={busy}>{busy ? "Checking…" : "Test connection"}</button></form>
    <Err>{error}</Err>{ok && <p role="status" className="text-good">{ok}</p>}
  </Sec>;
}
function Iron({ s }: P) {
  const [u, setU] = useState(s.ironclaw?.url ?? "http://127.0.0.1:3000"), [t, setT] = useState(""), [ok, setOk] = useState("");
  const { busy, error, act } = useAct();
  return <Sec id="ironclaw" title="IronClaw on this computer">
    <p className="text-soft">The open-source agent runtime from NEAR AI. It keeps its own memory and tools, and it runs while your computer is on.</p>
    <ol className="list-decimal space-y-3 pl-5"><li>Install it with the steps in <a className="link" href="https://docs.ironclaw.com/quickstart" target="_blank" rel="noopener noreferrer">IronClaw's quickstart</a>, then run:<code className="code mt-2">ironclaw onboard</code></li><li>Open <code>~/.ironclaw/reborn/config.toml</code> and add this site, so your browser may talk to it:<code className="code mt-2">{`[webui]\nallowed_origins = ["${location.origin}"]`}</code></li><li>Start it this way, so it can see GhostAi's tools:<code className="code mt-2">REBORN_TOOL_DISCLOSURE=off ironclaw serve</code><p className="hint mt-1">In Windows PowerShell, run <code>$env:REBORN_TOOL_DISCLOSURE="off"; ironclaw serve</code></p></li><li>Copy the token it saved:<code className="code mt-2">cat ~/.ironclaw/reborn/webui-token</code></li></ol>
    <form className="grid gap-3" onSubmit={(e) => { e.preventDefault(); setOk(""); void act(async () => { const token = t.trim() || s.ironclaw?.token || ""; await ironclawCheck(u, token); await saveSettings({ ironclaw: { url: u, token } }); setT(""); setOk("Connected. Choose IronClaw as the model of any agent."); }); }}><div><label className="label" htmlFor="iu">Address</label><input id="iu" className="field" value={u} onChange={(e) => setU(e.target.value)} /></div><div><label className="label" htmlFor="it">Token</label><input id="it" type="password" autoComplete="off" className="field" placeholder={s.ironclaw ? "Saved. Enter a new one to replace it" : ""} value={t} onChange={(e) => setT(e.target.value)} /><p className="hint mt-1">This token controls IronClaw. It is stored encrypted and sent only to your own computer.</p></div><div className="flex flex-wrap gap-3"><button className="btn btn-side" disabled={busy || (!t.trim() && !s.ironclaw)}>{busy ? "Checking…" : "Connect"}</button>{s.ironclaw && <button type="button" className="btn btn-text" onClick={() => void saveSettings({ ironclaw: undefined })}>Disconnect</button>}</div></form>
    <Err>{error}</Err>{ok && <p role="status" className="text-good">{ok}</p>}
  </Sec>;
}
function Near({ s }: P) {
  const [k, setK] = useState(""), [ok, setOk] = useState("");
  const { busy, error, act } = useAct();
  const v = useVault();
  return <Sec id="near" title="NEAR AI Cloud, with your own key">
    <p className="text-soft">Optional and paid by you, directly to NEAR AI. Create a key at <a className="link" href="https://cloud.near.ai" target="_blank" rel="noopener noreferrer">cloud.near.ai</a> with a low spending cap. Your key goes from this browser straight to NEAR AI, never through GhostAi.</p>
    <form className="grid gap-3" onSubmit={(e) => { e.preventDefault(); setOk(""); void act(async () => { forgetNear(); await saveSettings({ near: { key: k.trim() } }); setK(""); setOk("Saved."); }); }}><div><label className="label" htmlFor="nk">API key</label><input id="nk" type="password" autoComplete="off" className="field" placeholder={s.near ? "Saved. Enter a new one to replace it" : ""} value={k} onChange={(e) => setK(e.target.value)} /></div>
      {v.mode !== "passphrase" && <p className="hint">Set a <Link className="link" href="/app/vault">vault passphrase</Link> first, so someone using this browser cannot spend your credit.</p>}
      <div className="flex flex-wrap gap-3"><button className="btn btn-side" disabled={busy || !k.trim()}>Save key</button>{s.near && <><button type="button" className="btn btn-side" disabled={busy} onClick={() => { setOk(""); void act(async () => { await nearVerify(s.near!.key, NEAR_MODELS[0].id); setOk(`Verified. The gateway and ${NEAR_MODELS[0].name} are running in genuine confidential hardware.`); }); }}>{busy ? "Verifying…" : "Verify the hardware"}</button><button type="button" className="btn btn-text" onClick={() => { forgetNear(); void saveSettings({ near: undefined }); }}>Remove key</button></>}</div></form>
    <Err>{error}</Err>{ok && <p role="status" className="text-good">{ok}</p>}
  </Sec>;
}
function Rpc({ s }: P) {
  const [u, setU] = useState(s.rpc), [ok, setOk] = useState("");
  const { error, act } = useAct();
  return <Sec id="solana" title="Solana data"><p className="text-soft">By default, lookups go to a free public endpoint ({RPCS.map((x) => new URL(x).hostname).join(", ")}). If it refuses your browser, they pass through our server, which stores nothing. They can see your internet address and which wallets you look up. You can use your own endpoint instead.</p><form className="flex flex-wrap items-end gap-3" onSubmit={(e) => { e.preventDefault(); setOk(""); void act(async () => { if (u.trim() && !/^https:\/\/[^\s]+$/.test(u.trim())) throw new Error("The address must start with https://"); await saveSettings({ rpc: u.trim() }); setOk(u.trim() ? "Saved. Lookups now use your address." : "Saved. Lookups use the free public endpoint."); }); }}><div className="min-w-0 flex-1 basis-60"><label className="label" htmlFor="ru">Your own RPC address</label><input id="ru" className="field" value={u} placeholder="Leave empty for the public ones" onChange={(e) => setU(e.target.value)} /></div><button className="btn btn-side">Save</button></form><Err>{error}</Err>{ok && <p role="status" className="text-good">{ok}</p>}</Sec>;
}
function Notify({ s }: P) {
  const can = "Notification" in window, [no, setNo] = useState(false);
  return <Sec id="alerts" title="Alerts"><label className="flex min-h-11 items-start gap-3"><input type="checkbox" className="mt-1 size-4.5" disabled={!can} checked={s.notify && can && Notification.permission === "granted"} onChange={async (e) => { const on = e.target.checked; setNo(false); if (on && (await Notification.requestPermission()) !== "granted") { setNo(true); return; } void saveSettings({ notify: on }); }} /><span>Show a browser notification when Ghost Watcher finds a move<span className="hint block">{can ? no ? "Your browser blocked notifications for this site. Allow them in its site settings, then try again." : "Works while this app is open in a tab." : "This browser does not support notifications here."}</span></span></label></Sec>;
}
