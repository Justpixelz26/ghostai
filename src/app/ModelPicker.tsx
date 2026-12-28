import { useEffect, useState } from "react";
import { Link } from "wouter";
import { fit, LOCAL_MODELS, probe, type Device } from "../lib/models";
import { loadLocal, NEAR_MODELS, ollamaCheck, removeModel, unloadLocal } from "../lib/inference";
import type { ModelRef } from "../lib/types";
import { useLoad, useSaved, useSettings } from "./state";
import { Confirm, Err, useAct } from "./ui";

const size = (mb: number) => (mb >= 1000 ? `${(mb / 1000).toFixed(1)} GB` : `${mb} MB`);
export function Progress() {
  const l = useLoad();
  if (!l.loading) return l.error ? <Err>{l.error}</Err> : null;
  const name = LOCAL_MODELS.find((m) => m.id === l.loading)?.name;
  const down = /fetch|download/i.test(l.text);
  return (
    <div role="status" aria-live="polite" className="grid gap-2">
      <div className="flex justify-between gap-4 text-[.95rem]"><span>{down ? `Downloading ${name}` : `Preparing ${name}`}</span><span className="tnum">{Math.round(l.progress * 100)}%</span></div>
      <div className="bar" role="progressbar" aria-valuenow={Math.round(l.progress * 100)} aria-label={`Loading ${name}`}><i style={{ transform: `scaleX(${l.progress})` }} /></div>
      <div className="flex justify-between gap-3"><span className="hint">Keep this tab open. It is saved for next time.</span><button className="btn btn-text btn-sm" onClick={unloadLocal}>Cancel</button></div>
    </div>
  );
}
type OM = { name: string; size: number; remote?: boolean };
/** One picker for chats and agents. `agents` also offers IronClaw and running without a model. */
export function ModelPicker({ value, onPick, agents = false }: { value: ModelRef; onPick: (r: ModelRef) => void; agents?: boolean }) {
  const [tab, setTab] = useState<ModelRef["mode"] | "none">(agents && !value.model && value.mode !== "ironclaw" ? "none" : value.mode);
  const [d, setD] = useState<Device | null>(null);
  const [o, setO] = useState<{ version: string; models: OM[] } | null>(null);
  const s = useSettings();
  const l = useLoad();
  const { saved, refresh } = useSaved();
  const { busy, error, act } = useAct();
  const dl = useAct();
  useEffect(() => { void probe().then(setD); }, []);
  const find = () => act(async () => setO(await ollamaCheck(s!.ollama.url)));
  const tabs: [typeof tab, string][] = [["local", "This browser"], ["ollama", "Ollama"], ["near", "NEAR AI Cloud"], ...(agents ? [["ironclaw", "IronClaw"], ["none", "No model"]] as [typeof tab, string][] : [])];
  return (
    <div>
      <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Where the model runs">
        {tabs.map(([k, n]) => <button key={k} role="tab" aria-selected={tab === k} className={`btn btn-sm ${tab === k ? "bg-raised" : "text-soft"}`} onClick={() => { setTab(k); if (k === "none") onPick({ mode: "local", model: "" }); if (k === "ironclaw") onPick({ mode: "ironclaw", model: "default" }); }}>{n}</button>)}
      </div>
      <div className="mt-4" role="tabpanel">
        {tab === "local" && <>
          <p className="hint">Runs here. Nothing you type leaves this device.</p>
          {d && !d.ok && <p className="mt-3">{d.reason} You can use Ollama on a computer or your own NEAR AI Cloud key instead.</p>}
          <div className="mt-3"><Progress /></div>
          <ul className="rows mt-2">
            {LOCAL_MODELS.map((m) => {
              const f = d ? fit(m, d) : null, has = saved.includes(m.id), on = value.mode === "local" && value.model === m.id;
              return (
                <li key={m.id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 py-3">
                  <div className="min-w-0 flex-1 basis-56">
                    <p className="font-semibold">{m.name} <span className="font-normal text-soft">{m.maker}, {size(m.size)}</span></p>
                    <p className="hint">{m.note} {d?.ok && f && f.fit !== "good" ? <span className={f.fit === "no" ? "text-bad" : "text-warn"}>{f.why}</span> : null}</p>
                    <a className="link hint" href={m.licenseUrl} target="_blank" rel="noopener noreferrer">{m.license}</a>
                  </div>
                  <div className="flex items-center gap-2">
                    {has && <Confirm className="btn btn-text btn-sm" label="Remove" yes={`Remove ${m.name}`} ask={`This frees about ${size(m.size)}. You can download it again later.`} onYes={async () => { await removeModel(m.id); refresh(); }} />}
                    <button className={`btn btn-sm ${on ? "bg-raised" : "btn-side"}`} disabled={!d || f?.fit === "no" || !!l.loading} aria-pressed={on} onClick={() => { onPick({ mode: "local", model: m.id }); void dl.act(() => loadLocal(m.id)); }}>{on && l.model === m.id ? "In use" : has ? "Use" : "Download"}</button>
                  </div>
                </li>
              );
            })}
          </ul>
        </>}
        {tab === "ollama" && <>
          <p className="hint">Runs on this computer through Ollama. Larger models, still private.</p>
          <div className="mt-3 flex flex-wrap gap-3"><button className="btn btn-side btn-sm" disabled={busy || !s} onClick={find}>{busy ? "Looking…" : o ? "Look again" : "Find my models"}</button><Link className="btn btn-text btn-sm" href="/app/settings#ollama">Setup help</Link></div>
          <div className="mt-3"><Err>{error}</Err></div>
          {o && <><p className="mt-2 text-good">Connected, version {o.version}</p>{o.models.length === 0 && <p className="mt-2">Ollama has no models yet. In a terminal, run <code>ollama pull qwen3:4b</code>, then look again.</p>}
            <ul className="rows mt-1">{o.models.map((m) => { const on = value.mode === "ollama" && value.model === m.name; return <li key={m.name} className="flex items-center justify-between gap-4 py-3"><div className="min-w-0"><p className="truncate font-semibold">{m.name}</p><p className="hint">{m.remote ? <span className="text-warn">Runs on Ollama's servers, not on this computer</span> : size(Math.round(m.size / 1e6))}</p></div><button className={`btn btn-sm ${on ? "bg-raised" : "btn-side"}`} aria-pressed={on} onClick={() => onPick({ mode: "ollama", model: m.name })}>{on ? "In use" : "Use"}</button></li>; })}</ul></>}
          {!o && value.mode === "ollama" && value.model && <p className="mt-3">In use: {value.model}</p>}
        </>}
        {tab === "near" && <>
          <p className="hint">Runs in sealed cloud hardware, paid from your own NEAR AI Cloud account. Your browser checks the hardware before it sends anything.</p>
          {!s?.near ? <Link className="btn btn-side btn-sm mt-3" href="/app/settings#near">Add your key</Link>
            : <ul className="rows mt-1">{NEAR_MODELS.map((m) => { const on = value.mode === "near" && value.model === m.id; return <li key={m.id} className="flex items-center justify-between gap-4 py-3"><p className="font-semibold">{m.name}</p><button className={`btn btn-sm ${on ? "bg-raised" : "btn-side"}`} aria-pressed={on} onClick={() => onPick({ mode: "near", model: m.id })}>{on ? "In use" : "Use"}</button></li>; })}</ul>}
        </>}
        {tab === "ironclaw" && <>
          <p className="hint">The agent runs in IronClaw on this computer, with the model you set up there. GhostAi's Solana tools are offered to it and still follow this agent's permissions. IronClaw's own tools follow IronClaw's settings.</p>
          {s && !s.ironclaw ? <Link className="btn btn-side btn-sm mt-3" href="/app/settings#ironclaw">Connect IronClaw</Link> : <p className="mt-3">Connected at {s?.ironclaw?.url}</p>}
        </>}
        {tab === "none" && <p className="hint">The agent collects data and shows it exactly as the sources gave it, without writing a summary. Works on any phone.</p>}
      </div>
    </div>
  );
}
