import { useEffect, useState, useSyncExternalStore } from "react";
import { ArrowLeft, Pause, Play, Settings2, Share2, Square } from "lucide-react";
import { Link, useLocation, useParams, useSearch } from "wouter";
import { CLOSED_AI, WATCHING } from "../config";
import { modelName } from "../lib/inference";
import { approve, cancel, liveFor, onRuns, pause, resume, start } from "../lib/runner";
import { explorer } from "../lib/solana";
import { exampleFor, newAgent, TEMPLATES } from "../lib/templates";
import { PERM_ABOUT, short, TOOLS, toolByName } from "../lib/tools";
import { isAddress } from "../lib/solana";
import { cannot, changeHosted, changeJob, clearJob, closedTools, hostedKey, jobInfo, readHosted, readJob, startHosted, startJob, stopHosted, stopJob, type JobInfo, type JobState } from "../lib/hosted";
import { countAdd, publish } from "../lib/directory";
import { agreeShared, sharedState } from "../lib/inference";
import { readShared, shareLink } from "../lib/share";
import { uid, type Agent, type Memory, type Perm, type PermClass, type Run, type Step, type WatchEvent } from "../lib/types";
import * as V from "../lib/vault";
import { AgentWalletPanel } from "./AgentWallet";
import { Badge, willUse } from "./Badge";
import { ModelPicker, Progress } from "./ModelPicker";
import { useLoad, useStore, useWallet } from "./state";
import { WalletButton } from "./WalletButton";
import { ago, Confirm, Dialog, Err, Said, save, useAct } from "./ui";

let tick = 0;
const useRuns = () => useSyncExternalStore((f) => onRuns(() => { tick++; f(); }), () => tick);
/** True online status: a browser agent is only as awake as this tab. */
export function status(a: Agent, run?: Run) {
  if (run) return run.status === "waiting" ? ["Waiting for your answer", "text-warn"] : run.status === "paused" ? ["Paused mid-run", "text-warn"] : ["Working now", "text-good"];
  if (a.paused) return ["Paused", "text-soft"];
  if (a.hosted) return ["Watching, even while this app is closed", "text-good"];
  if (a.job) return ["Writes a daily report, even while this app is closed", "text-good"];
  if (a.schedule) return [`Checks every ${every(a.schedule.everyMinutes)} while this app is open`, "text-good"];
  return ["Ready", "text-soft"];
}
const every = (m: number) => (m < 60 ? `${m} min` : m === 60 ? "hour" : m === 1440 ? "day" : `${m / 60} hours`);

export function AgentList() {
  const agents = useStore<Agent>("agents");
  useRuns();
  const [, go] = useLocation();
  const w = useWallet();
  const make = async (k: string | null) => { const t = TEMPLATES.find((x) => x.key === k) ?? null; const a = newAgent(t, { mode: "local", model: "" }, w.session ?? undefined); if (!t) a.name = "New agent"; await V.put("agents", a); go(`/app/agents/${a.id}${t && t.key !== "watcher" ? "" : "?edit"}`); };
  if (!agents) return <div className="page"><p role="status">Opening…</p></div>;
  return (
    <div className="page">
      <h1 className="title">Ghost Agents</h1>
      {agents.length > 0 && <ul className="rows panel mt-6">
        {agents.sort((a, b) => b.created - a.created).map((a) => { const r = liveFor(a.id), [t, c] = status(a, r); return <li key={a.id}><Link href={`/app/agents/${a.id}`} className="flex flex-wrap items-center justify-between gap-x-6 gap-y-1 px-5 py-4 hover:bg-raised/50"><span className="min-w-0"><span className="block truncate font-semibold">{a.name}</span><span className="hint">{willUse(a.ref)}{a.ref.model && a.ref.mode !== "ironclaw" ? `, ${modelName(a.ref)}` : ""}</span></span><span className={c}>{t}</span></Link></li>; })}
      </ul>}
      {CLOSED_AI && <p className="mt-4"><Link className="link" href="/app/agents/directory">Browse public agents</Link></p>}
      <h2 className="sub mt-8">{agents.length ? "Create another" : "Create your first agent"}</h2>
      <p className="mt-1 max-w-prose text-soft">Start from one of these and change anything later. {WATCHING ? CLOSED_AI ? "Any of them can carry on after you close the app." : "Agents work while this app is open, and a Watcher can carry on after you close it." : "Agents work while this app is open."}</p>
      <ul className="rows mt-4">
        {TEMPLATES.map((t) => <li key={t.key} className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 py-4"><div className="max-w-prose flex-1 basis-64"><p className="font-semibold">{t.name}</p><p className="text-soft">{t.about}</p></div><button className="btn btn-side" onClick={() => void make(t.key)}>Create {t.name.replace("Ghost ", "")}</button></li>)}
        <li className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 py-4"><div className="max-w-prose flex-1 basis-64"><p className="font-semibold">Your own agent</p><p className="text-soft">Write its instructions and choose its tools yourself.</p></div><button className="btn btn-side" onClick={() => void make(null)}>Create from scratch</button></li>
      </ul>
    </div>
  );
}

function StepRow({ s, runId }: { s: Step; runId: string }) {
  if (s.kind === "note") return <li className="py-3 text-soft">{s.text}</li>;
  const t = toolByName(s.tool);
  const rows = (s.data as { rows?: [string, string][] } | undefined)?.rows;
  const flags = (s.data as { flags?: string[] } | undefined)?.flags;
  const word = { running: "Working…", ok: "", error: "Failed", denied: "Not allowed", waiting: "Needs your answer" }[s.status];
  const inp = s.input && typeof s.input === "object" ? Object.values(s.input).map((v) => (isAddress(v) ? short(v) : String(v))).join(", ").slice(0, 160) : "";
  return (
    <li className="py-3.5">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4"><p className="min-w-0"><span className="font-semibold">{t?.label ?? (s.tool === "check_wallet" ? "Check wallet" : "Unknown tool")}</span> <span className="break-words text-soft">{inp}</span></p><span className={s.status === "error" || s.status === "denied" ? "text-bad" : s.status === "waiting" ? "text-warn" : "text-soft"}>{word}</span></div>
      {s.status === "waiting" && t && <div className="mt-3"><p>{PERM_ABOUT[t.cls].about} Allow this step?</p><div className="mt-3 flex gap-3"><button className="btn btn-main btn-sm" onClick={() => approve(runId, true)}>Allow once</button><button className="btn btn-side btn-sm" onClick={() => approve(runId, false)}>Don't allow</button></div></div>}
      {rows ? <dl className="tnum mt-2 grid gap-x-6 gap-y-1 sm:grid-cols-2">{rows.map(([k, v], i) => <div key={i} className="flex justify-between gap-4"><dt className="text-soft">{k}</dt><dd className="text-right">{v}</dd></div>)}</dl> : s.output && <p className="mt-1.5 line-clamp-6 whitespace-pre-wrap break-words text-soft">{s.output}</p>}
      {flags && (flags.length ? <ul className="mt-3 list-disc pl-5 text-warn">{flags.map((f) => <li key={f}>{f}</li>)}</ul> : <p className="mt-3 text-soft">No risk signals in these checks. That does not mean the token is safe.</p>)}
      {s.sources?.length ? <p className="hint mt-2">{s.sources.map((x, i) => <span key={x.url}>{i ? ", " : "From "}<a className="link" href={x.url} target="_blank" rel="noopener noreferrer">{x.name}</a></span>)}, {new Date(s.sources[0].at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</p> : null}
    </li>
  );
}
function RunView({ r }: { r: Run }) {
  const live = ["running", "waiting", "paused"].includes(r.status);
  const l = useLoad();
  return (
    <article className="panel px-5 py-4" aria-busy={live}>
      <div className="flex flex-wrap items-start justify-between gap-3"><div className="min-w-0 flex-1 basis-60"><h3 className="font-semibold [overflow-wrap:anywhere]">{r.goal}</h3><p className="hint">{r.trigger === "schedule" ? "On schedule, " : ""}{ago(r.started)}{r.ended ? `, took ${Math.max(1, Math.round((r.ended - r.started) / 1000))} s` : ""}</p></div>
        {live && <div className="flex gap-2">{r.status === "paused" ? <button className="btn btn-side btn-sm" onClick={() => resume(r.id)}><Play size={15} aria-hidden /> Resume</button> : <button className="btn btn-side btn-sm" onClick={() => pause(r.id)}><Pause size={15} aria-hidden /> Pause</button>}<button className="btn btn-side btn-sm" onClick={() => cancel(r.id)}><Square size={13} aria-hidden /> Cancel</button></div>}</div>
      {r.steps.length > 0 && <ol className="rows mt-2">{r.steps.map((s, i) => <StepRow key={i} s={s} runId={r.id} />)}</ol>}
      {live && r.status === "running" && !r.answer && <div className="mt-3" role="status">{l.loading ? <Progress /> : <p className="text-soft">{r.ref.model ? "Deciding what to do next…" : "Collecting data…"}</p>}</div>}
      {r.answer && <div className="mt-4 border-t border-line pt-4"><Said text={r.answer} /></div>}
      {r.status === "cancelled" && <p className="mt-3 text-soft">You cancelled this run.</p>}
      {r.error && <div className="mt-3"><Err>{r.error}</Err></div>}
      {!live && <div className="mt-3 flex flex-wrap items-start gap-x-4 gap-y-1"><Badge p={r.processing} />{r.answer && <button className="text-[.875rem] text-soft underline decoration-dotted underline-offset-4" onClick={() => save("report.md", report(r), "text/markdown")}>Save report</button>}<button className="text-[.875rem] text-soft underline decoration-dotted underline-offset-4" onClick={() => void V.del("runs", r.id)}>Delete</button></div>}
    </article>
  );
}
const report = (r: Run) => `# ${r.goal}\n\n${r.answer}\n\n## Data\n\n${r.steps.map((s) => (s.kind === "tool" ? `### ${toolByName(s.tool)?.label ?? s.tool}\n${s.output ?? ""}\n${(s.sources ?? []).map((x) => `Source: ${x.name}, ${x.url}, ${new Date(x.at).toISOString()}`).join("\n")}` : s.text)).join("\n\n")}\n\nAutomated research, not investment advice.\n`;

export function AgentPage() {
  const { id } = useParams<{ id: string }>();
  const edit = useSearch().includes("edit");
  const [, go] = useLocation();
  const agents = useStore<Agent>("agents"), runs = useStore<Run>("runs"), mem = useStore<Memory>("memories"), ev = useStore<WatchEvent & { newest?: string }>("watch");
  useRuns();
  const [goal, setGoal] = useState(""), [sharing, setSharing] = useState(false);
  const [tab, setTab] = useState<"work" | "memory" | "wallet">("work");
  const { busy, error, act } = useAct();
  const a = agents?.find((x) => x.id === id);
  useEffect(() => { if (agents && !a) go("/app/agents", { replace: true }); }, [agents, a]);
  if (!a) return <div className="page"><p role="status">Opening…</p></div>;
  const live = liveFor(a.id), [t, c] = status(a, live);
  const mine = (runs ?? []).filter((r) => r.agentId === a.id && r.id !== live?.id).sort((x, y) => y.started - x.started);
  const events = (ev ?? []).filter((e) => e.agentId === a.id && e.signature).sort((x, y) => y.at - x.at);
  const notes = (mem ?? []).filter((m) => m.agentId === a.id).sort((x, y) => y.at - x.at);
  const run = () => act(async () => { await start(a, goal); setGoal(""); });
  return (
    <div className="page">
      <Link href="/app/agents" className="inline-flex min-h-11 items-center gap-2 text-soft hover:text-text"><ArrowLeft size={17} aria-hidden /> All agents</Link>
      <div className="mt-1 flex flex-wrap items-start justify-between gap-4">
        <div><h1 className="title break-words">{a.name || "Unnamed agent"}</h1><p className={`mt-1 ${c}`} role="status">{t}</p><p className="hint">{willUse(a.ref)}{a.ref.model && a.ref.mode !== "ironclaw" ? `, ${modelName(a.ref)}` : ""}.</p></div>
        <div className="flex flex-wrap gap-2"><button className="btn btn-side btn-sm" disabled={busy} onClick={() => act(async () => { if (!a.paused) { await stopHosted(a); await stopJob(a); } await V.put("agents", { ...((await V.get<Agent>("agents", a.id)) ?? a), paused: !a.paused }); })}>{a.paused ? <><Play size={16} aria-hidden /> Resume</> : <><Pause size={16} aria-hidden /> Pause</>}</button><button className="btn btn-side btn-sm" onClick={() => setSharing(true)}><Share2 size={16} aria-hidden /> Share</button><button className="btn btn-side btn-sm" onClick={() => go(`/app/agents/${a.id}?edit`)}><Settings2 size={16} aria-hidden /> Settings</button></div>
      </div>
      <div className="mt-6 flex gap-1.5" role="tablist">{(["work", "memory", "wallet"] as const).map((k) => <button key={k} role="tab" aria-selected={tab === k} className={`btn btn-sm ${tab === k ? "bg-raised" : "text-soft"}`} onClick={() => setTab(k)}>{k === "work" ? "Work" : k === "memory" ? `Memory${notes.length ? ` (${notes.length})` : ""}` : "Wallet"}</button>)}</div>

      {tab === "work" && <div className="mt-5 grid grid-cols-[minmax(0,1fr)] gap-5">
        <form onSubmit={(e) => { e.preventDefault(); void run(); }}>
          <label className="label" htmlFor="goal">Task</label>
          <div className="flex flex-wrap gap-3"><input id="goal" className="field !w-auto min-w-0 flex-1 basis-64" value={goal} placeholder={exampleFor(a)} onChange={(e) => setGoal(e.target.value)} /><button className="btn btn-main" disabled={busy || !!live || a.paused || (!goal.trim() && !a.objective)}>Run</button></div>
          <div className="mt-2"><Err>{error}</Err></div>
          {!a.ref.model && <p className="hint mt-2">No model is set, so this agent shows raw data without a written summary. <Link className="link" href={`/app/agents/${a.id}?edit`}>Choose a model</Link></p>}
        </form>
        {a.watch ? <Closed a={a} /> : CLOSED_AI && <Daily key={a.id} a={a} />}
        {live && <RunView r={live} />}
        {a.watch && events.length > 0 && <section><h2 className="sub">Reported moves</h2><ul className="rows tnum mt-2">{events.slice(0, 20).map((e) => <li key={e.id} className="flex flex-wrap justify-between gap-x-4 py-2.5"><span>{short(e.address)} {e.solChange > 0 ? "received" : "spent"} {Math.abs(e.solChange).toLocaleString("en-US", { maximumFractionDigits: 4 })} SOL{e.failed ? " (failed)" : ""}</span><a className="link text-soft" href={explorer("tx", e.signature)} target="_blank" rel="noopener noreferrer">{ago(e.at)}</a></li>)}</ul></section>}
        {mine.map((r) => <RunView key={r.id} r={r} />)}
        {!live && !mine.length && <p className="text-soft">Nothing yet. Give it a task above and each step will show here.</p>}
      </div>}
      {tab === "memory" && <MemoryPanel a={a} notes={notes} />}
      {tab === "wallet" && <AgentWalletPanel a={a} />}
      <Share a={a} open={sharing} onClose={() => setSharing(false)} />
      <Editor key={a.id + String(edit)} a={a} open={edit} onClose={() => go(`/app/agents/${a.id}`)} />
    </div>
  );
}

/** The switch that keeps a watcher going after the app is closed. Hidden while the server part is off. */
function Closed({ a }: { a: Agent }) {
  const [on, setOn] = useState(false), [info, setInfo] = useState<{ checked: number | null; troubled: boolean } | null>(null);
  const { busy, error, act } = useAct();
  useEffect(() => { let here = true; void hostedKey().then((k) => here && setOn(!!k)); return () => { here = false; }; }, []);
  useEffect(() => { let here = true; const f = () => void readHosted(a).then((x) => here && setInfo(x)).catch(() => {}); if (a.hosted) f(); const t = a.hosted && setInterval(f, 60_000); return () => { here = false; if (t) clearInterval(t); }; }, [a.hosted?.id]);
  if (!on && !a.hosted) return null;
  const no = cannot();
  return (
    <section className="panel px-5 py-4">
      <h2 className="font-semibold">Keep watching when GhostAi is closed</h2>
      {a.hosted ? <p className="mt-1 text-soft">On. We check every 10 minutes and send an alert to this browser. {info?.troubled ? "The last checks did not get an answer from Solana. It keeps trying." : info?.checked ? `Last checked ${ago(info.checked)}.` : "The first check comes within a couple of minutes."} It stops 30 days after you last opened GhostAi.</p>
        : no ? <p className="mt-1 text-soft">{no}</p>
        : <p className="mt-1 text-soft">Our server checks these wallets every 10 minutes and alerts this browser about moves above {a.watch!.minSol} SOL. To do that it has to know the wallet addresses, which stay only on your device otherwise. Your chats and notes are never sent.</p>}
      <Err>{error}</Err>
      {(a.hosted || !no) && <button className={`btn btn-sm mt-3 ${a.hosted ? "btn-side" : "btn-main"}`} disabled={busy || (!a.hosted && (a.paused || !a.watch!.addresses.length))} onClick={() => act(() => (a.hosted ? stopHosted(a) : startHosted(a)))}>{busy ? "One moment…" : a.hosted ? "Stop watching in the background" : "Turn it on"}</button>}
      {!a.hosted && !no && !a.watch!.addresses.length && <p className="hint mt-2">Add a wallet in this agent's settings first.</p>}
    </section>
  );
}

/** The switch that lets an AI agent write one report a day after the app is closed. It uses the free allowance, so it needs a sign-in. */
function Daily({ a }: { a: Agent }) {
  const [i, setI] = useState<JobInfo | null>(null), [st, setSt] = useState<JobState | null>(null), [agreed, setAgreed] = useState<boolean | null>(null);
  const [goal, setGoal] = useState(TEMPLATES.some((t) => t.objective === a.objective) ? "" : a.objective), [note, setNote] = useState(""), [other, setOther] = useState(false), [tools, setTools] = useState<string[]>([]);
  const w = useWallet(), { busy, error, act } = useAct();
  useEffect(() => { let here = true; void jobInfo().then((x) => here && setI(x)); return () => { here = false; }; }, []);
  useEffect(() => { let here = true; if (w.session) void sharedState().then((x) => here && setAgreed(!!x.agreed)); else setAgreed(null); return () => { here = false; }; }, [w.session]);
  useEffect(() => { let here = true; void closedTools(a).then((x) => here && setTools(x)); return () => { here = false; }; }, [a]);
  useEffect(() => { let here = true; const f = () => void readJob(a).then((x) => here && setSt(x)).catch(() => {}); if (a.job) f(); const t = a.job && setInterval(f, 30_000); return () => { here = false; if (t) clearInterval(t); }; }, [a.job?.id]);
  if (!i?.on && !a.job) return null;
  const can = tools.filter((t) => i?.tools?.includes(t));
  const begin = () => act(async () => {
    setOther(false);
    if (!goal.trim()) throw new Error("Write what it should do each day first.");
    if (!agreed) { await agreeShared(); setAgreed(true); }
    try { setNote(await startJob(a, goal.trim())); } catch (e) { if ((e as { why?: string }).why === "one") setOther(true); throw e; }
  });
  return (
    <section className="panel px-5 py-4">
      <h2 className="font-semibold">A report every day, even when GhostAi is closed</h2>
      {a.job ? <>
        <p className="mt-1 text-soft">On. {st?.troubled ? "The last try did not work. It tries again by itself." : st?.count ? `The next report comes ${new Date(st.next ?? Date.now()).toLocaleString([], { weekday: "long", hour: "numeric", minute: "2-digit" })}.` : "The first report comes in a few minutes."} It stops 30 days after you last opened GhostAi.</p>
        <p className="mt-2 break-words">{a.job.goal}</p>{note && <p className="hint mt-2">{note}</p>}<Err>{error}</Err>
        <button className="btn btn-side btn-sm mt-3" disabled={busy} onClick={() => act(() => stopJob(a))}>{busy ? "One moment…" : "Stop the daily report"}</button>
      </> : <>
        <p className="mt-1 text-soft">Our server runs this agent once a day with GLM 5.3 Flash on NEAR AI Cloud and uses 2 of your 20 free messages. Unlike your chats, our server can read the task and the report while it works. It stores both encrypted, and only this browser can open the reports. Your chats, notes and keys are never sent.</p>
        {!w.session ? <div className="mt-3 flex flex-wrap items-center gap-3"><WalletButton className="btn btn-main btn-sm" /><p className="hint">Sign in with a wallet to use it. It costs nothing.</p></div> : <>
          <label className="label mt-4" htmlFor="daily">What should it do each day?</label><textarea id="daily" className="field !min-h-16" maxLength={800} value={goal} placeholder="For example: what is new about Solana validators?" onChange={(e) => setGoal(e.target.value)} />
          <p className="hint mt-1">{can.length ? `It may use: ${can.map((t) => toolByName(t)!.label).join(", ")}. Only tools set to Allow work while the app is closed.` : "None of its tools can run without asking you, so it would answer from general knowledge. Set a permission to Allow in its settings to change that."}</p>
          {agreed === false && <p className="hint mt-3">Reports are written by NEAR AI under its <a className="link" href="https://near.ai/terms-of-service" target="_blank" rel="noopener noreferrer">terms</a> and our <Link className="link" href="/docs#shared">rules for the allowance</Link>.</p>}
          <Err>{error}</Err>
          <div className="mt-3 flex flex-wrap gap-3"><button className="btn btn-main btn-sm" disabled={busy || a.paused || agreed === null || !goal.trim()} onClick={begin}>{busy ? "One moment…" : agreed === false ? "Agree and turn it on" : "Turn it on"}</button>{other && <button className="btn btn-side btn-sm" disabled={busy} onClick={() => act(async () => { await clearJob(); for (const x of await V.all<Agent>("agents")) if (x.job) { const { job: _, ...rest } = x; await V.put("agents", rest); } setOther(false); })}>Stop the other one</button>}</div>
        </>}
      </>}
    </section>
  );
}

function Publish({ a }: { a: Agent }) {
  const [about, setAbout] = useState(""), [ok, setOk] = useState(false), w = useWallet(), { busy, error, act } = useAct();
  return <section className="mt-6 border-t border-line pt-5"><h3 className="font-semibold">List it for everyone</h3>
    {ok ? <p role="status" className="mt-1 text-good">Listed. <Link className="link" href="/app/agents/directory">See the public agents</Link></p>
      : !w.session ? <><p className="mb-3 mt-1 text-soft">Put it in the public directory. Sign in with a wallet first, so only you can remove it.</p><WalletButton /></>
      : <form className="mt-1 grid gap-3" onSubmit={(e) => { e.preventDefault(); void act(async () => { await publish(a, about.trim()); setOk(true); }); }}><p className="text-soft">Anyone will be able to read its name, instructions and objective, with a short form of your wallet address.</p><div><label className="label" htmlFor="pub">What does it do?</label><input id="pub" className="field" maxLength={160} value={about} placeholder="One sentence" onChange={(e) => setAbout(e.target.value)} /></div><Err>{error}</Err><div><button className="btn btn-side" disabled={busy || !about.trim()}>{busy ? "Listing…" : "List publicly"}</button></div></form>}
  </section>;
}
function Share({ a, open, onClose }: { a: Agent; open: boolean; onClose: () => void }) {
  const link = open ? shareLink(a, location.origin) : "";
  const [ok, setOk] = useState("");
  const { error, act } = useAct();
  return (
    <Dialog open={open} onClose={() => { setOk(""); onClose(); }} title="Share this agent">
      <p>Anyone with this link can add their own copy of {a.name || "this agent"}. The link holds its name, instructions, objective, tools and limits.</p>
      <p className="mt-3 text-soft">It does not include your notes, reports, wallets, keys or watched addresses. Read the instructions once more before you share, in case you wrote something private in them.</p>
      <input className="field mt-4" readOnly aria-label="Link to this agent" value={link} onFocus={(e) => e.target.select()} />
      <Err>{error}</Err>{ok && <p role="status" className="mt-2 text-good">{ok}</p>}
      <div className="mt-4 flex flex-wrap gap-3"><button className="btn btn-main" onClick={() => act(async () => { try { await navigator.clipboard.writeText(link); } catch { throw new Error("Your browser did not allow copying. Select the link above and copy it."); } setOk("Link copied."); })}>Copy link</button>
        {"share" in navigator && <button className="btn btn-side" onClick={() => act(async () => { try { await navigator.share({ title: a.name, url: link }); } catch (e) { if ((e as Error).name !== "AbortError") throw e; } })}>Send it</button>}</div>
      {open && CLOSED_AI && <Publish a={a} />}
    </Dialog>
  );
}
/** Opened from a shared link. Nothing is added until the person says so. */
export function AddAgent() {
  const [a] = useState(() => readShared(location.hash));
  const [, go] = useLocation(), from = new URLSearchParams(useSearch()).get("from");
  const { busy, error, act } = useAct();
  if (!a) return <div className="page"><h1 className="title">This link does not work</h1><p className="mt-3 max-w-prose text-soft">Part of it may be missing. Ask for the link again and open it in full.</p><Link className="btn btn-side mt-5" href="/app/agents">Go to your agents</Link></div>;
  return (
    <div className="page"><div className="max-w-2xl">
      <h1 className="title break-words">Add {a.name}?</h1>
      <p className="mt-2 text-soft">Someone shared this agent with you. We have not checked it, so read what it is told to do. It will ask you before each step, and it cannot prepare transfers unless you turn that on.</p>
      <dl className="rows mt-5">
        <div className="py-3.5"><dt className="font-semibold">Instructions</dt><dd className="mt-1 whitespace-pre-wrap break-words text-soft">{a.instructions || "None"}</dd></div>
        <div className="py-3.5"><dt className="font-semibold">Objective</dt><dd className="mt-1 whitespace-pre-wrap break-words text-soft">{a.objective || "None"}</dd></div>
        <div className="py-3.5"><dt className="font-semibold">Tools it can use</dt><dd className="mt-1 text-soft">{a.tools.map((t) => toolByName(t)!.label).join(", ") || "None"}</dd></div>
      </dl>
      <Err>{error}</Err>
      <div className="mt-5 flex flex-wrap gap-3"><button className="btn btn-main" disabled={busy} onClick={() => act(async () => { await V.put("agents", a); if (from) void countAdd(from); go(`/app/agents/${a.id}?edit`, { replace: true }); })}>Add this agent</button><Link className="btn btn-side" href="/app/agents">No thanks</Link></div>
    </div></div>
  );
}

function MemoryPanel({ a, notes }: { a: Agent; notes: Memory[] }) {
  const [text, setText] = useState("");
  return (
    <div className="mt-5 max-w-2xl">
      <p className="text-soft">Only {a.name} reads these notes. They are encrypted on this device{a.memory.enabled ? ` and used in each run${a.memory.keepDays ? `. Notes older than ${a.memory.keepDays} days are deleted` : ""}.` : ". Memory is off, so they are not used."}</p>
      <form className="mt-4 flex gap-3" onSubmit={async (e) => { e.preventDefault(); if (!text.trim()) return; await V.put("memories", { id: uid(), agentId: a.id, text: text.trim().slice(0, 300), from: "you", at: Date.now(), pinned: true } satisfies Memory); setText(""); }}><input className="field" aria-label="New note" placeholder="Add a note for this agent" value={text} maxLength={300} onChange={(e) => setText(e.target.value)} /><button className="btn btn-side" disabled={!text.trim()}>Add</button></form>
      <ul className="rows mt-3">{notes.map((m) => <li key={m.id} className="flex items-start justify-between gap-4 py-3"><div className="min-w-0"><p className="break-words">{m.text}</p><p className="hint">{m.from === "you" ? "You added this, kept until you delete it" : `Saved by the agent ${ago(m.at)}`}</p></div><button className="btn btn-text btn-sm" onClick={() => void V.del("memories", m.id)}>Delete</button></li>)}</ul>
      {!notes.length && <p className="mt-4">No notes yet.</p>}
      {notes.length > 0 && <div className="mt-5"><Confirm label="Delete all notes" yes="Delete all notes" ask={`${a.name} will forget all ${notes.length} notes.`} onYes={async () => { for (const m of notes) await V.del("memories", m.id); }} /></div>}
    </div>
  );
}

function Editor({ a, open, onClose }: { a: Agent; open: boolean; onClose: () => void }) {
  const [d, setD] = useState(a);
  const [watching, setWatching] = useState((a.watch?.addresses ?? []).join("\n"));
  const [, go] = useLocation();
  const { busy, error, act } = useAct();
  const up = (p: Partial<Agent>) => setD((x) => ({ ...x, ...p }));
  const used = [...new Set(TOOLS.filter((t) => d.tools.includes(t.name)).map((t) => t.cls))];
  const store = () => act(async () => {
    if (!d.name.trim()) throw new Error("Give the agent a name.");
    let watch = d.watch;
    if (watch) { const list = watching.split(/[\s,]+/).filter(Boolean); const bad = list.find((x) => !isAddress(x)); if (bad) throw new Error(`"${String(bad).slice(0, 20)}" is not a Solana address.`); if (list.length > 5) throw new Error("Watch up to 5 wallets, so the free data source is not overloaded."); watch = { ...watch, addresses: [...new Set(list)] }; }
    await V.put("agents", { ...d, name: d.name.trim(), watch, ...(a.hosted ? { hosted: a.hosted } : {}), job: a.job, nextRun: d.schedule ? (a.schedule?.everyMinutes === d.schedule.everyMinutes ? a.nextRun : Date.now()) : undefined });
    if (a.hosted && watch) await changeHosted({ ...d, name: d.name.trim(), watch, hosted: a.hosted });
    if (a.job) await changeJob({ ...d, name: d.name.trim(), job: a.job });
    onClose();
  });
  const remove = async () => {
    const r = liveFor(a.id); if (r) cancel(r.id);
    await stopHosted(a); await stopJob(a);
    for (const s of ["memories", "runs", "drafts", "watch"] as const) for (const x of await V.all<{ id: string; agentId?: string }>(s)) if (x.agentId === a.id || x.id.startsWith(a.id)) await V.del(s, x.id);
    await V.del("agents", a.id); go("/app/agents");
  };
  return (
    <Dialog open={open} onClose={onClose} title="Agent settings">
      <div className="grid gap-6">
        <div><label className="label" htmlFor="an">Name</label><input id="an" className="field" value={d.name} maxLength={50} onChange={(e) => up({ name: e.target.value })} /></div>
        {d.watch && <div className="grid gap-3"><div><label className="label" htmlFor="aw">Wallets to watch</label><textarea id="aw" className="field tnum" value={watching} placeholder="One Solana address on each line, up to 5" onChange={(e) => setWatching(e.target.value)} /></div><div><label className="label" htmlFor="am">Report moves above</label><div className="flex items-center gap-2"><input id="am" type="number" min={0} step="any" className="field !w-32" value={d.watch.minSol} onChange={(e) => up({ watch: { ...d.watch!, minSol: Math.max(0, +e.target.value || 0) } })} /> SOL</div></div></div>}
        <div><label className="label" htmlFor="ai">Instructions and personality</label><textarea id="ai" className="field" value={d.instructions} maxLength={3000} onChange={(e) => up({ instructions: e.target.value })} /></div>
        <div><label className="label" htmlFor="ao">Standing objective</label><textarea id="ao" className="field !min-h-16" value={d.objective} maxLength={800} onChange={(e) => up({ objective: e.target.value })} /><p className="hint mt-1">Used when it runs on a schedule, or when you run it without a task.</p></div>
        <fieldset><legend className="label">Model</legend><ModelPicker agents value={d.ref} onPick={(ref) => up({ ref })} /></fieldset>
        <fieldset><legend className="label">Tools</legend><div className="grid gap-1">{TOOLS.map((t) => <label key={t.name} className="flex min-h-11 items-start gap-3 py-1.5"><input type="checkbox" className="mt-1 size-4.5" checked={d.tools.includes(t.name)} onChange={(e) => up({ tools: e.target.checked ? [...d.tools, t.name] : d.tools.filter((x) => x !== t.name), ...(t.cls === "transfer" && e.target.checked && d.perms.transfer === "off" ? { perms: { ...d.perms, transfer: "ask" } } : {}) })} /><span><span className="block font-medium">{t.label}</span><span className="hint">{t.about}</span></span></label>)}</div></fieldset>
        <fieldset><legend className="label">Permissions</legend><p className="hint">Checked by the app itself. The model cannot change or skip them.</p><div className="rows mt-1">{(Object.keys(PERM_ABOUT) as PermClass[]).filter((k) => used.includes(k)).map((k) => <div key={k} className="flex flex-wrap items-center justify-between gap-3 py-3"><span className="min-w-0 flex-1 basis-52"><span className="block font-medium" id={`p-${k}`}>{PERM_ABOUT[k].name}</span><span className="hint">{PERM_ABOUT[k].about}</span></span><select aria-labelledby={`p-${k}`} className="field !w-auto" value={d.perms[k]} onChange={(e) => up({ perms: { ...d.perms, [k]: e.target.value as Perm } })}><option value="allow">Allow</option><option value="ask">Ask each time</option><option value="off">Off</option></select></div>)}</div></fieldset>
        <div className="grid gap-4 sm:grid-cols-2">
          <div><label className="label" htmlFor="as">Schedule</label><select id="as" className="field" value={d.schedule?.everyMinutes ?? 0} onChange={(e) => up({ schedule: +e.target.value ? { everyMinutes: +e.target.value } : null })}><option value={0}>Only when I run it</option>{[5, 15, 30, 60, 240, 1440].map((m) => <option key={m} value={m}>Every {every(m)}</option>)}</select><p className="hint mt-1">Runs only while this app is open.{CLOSED_AI && " For one that runs while it is closed, use the daily report on the agent's page."}</p></div>
          <div><label className="label" htmlFor="ak">Keep agent notes for</label><select id="ak" className="field" value={d.memory.enabled ? d.memory.keepDays : -1} onChange={(e) => up({ memory: { enabled: +e.target.value >= 0, keepDays: Math.max(0, +e.target.value) } })}><option value={-1}>Memory off</option><option value={7}>7 days</option><option value={30}>30 days</option><option value={90}>90 days</option><option value={0}>Until I delete them</option></select></div>
          {([["steps", "Most tool steps in a run", 1, 15], ["minutes", "Longest run, in minutes", 1, 60], ["runsPerDay", "Most runs in a day", 1, 500]] as const).map(([k, n, min, max]) => <div key={k}><label className="label" htmlFor={`l-${k}`}>{n}</label><input id={`l-${k}`} type="number" className="field" min={min} max={max} value={d.limits[k]} onChange={(e) => up({ limits: { ...d.limits, [k]: Math.min(max, Math.max(min, Math.round(+e.target.value) || min)) } })} /></div>)}
        </div>
        <Err>{error}</Err>
        <div className="flex flex-wrap justify-between gap-3"><button className="btn btn-main" disabled={busy} onClick={store}>Save agent</button><Confirm label="Delete agent" yes="Delete agent" ask="This deletes the agent with its memory and history. If it has a wallet, that wallet stays in Ghost Vault so its funds are not lost." onYes={remove} /></div>
      </div>
    </Dialog>
  );
}
