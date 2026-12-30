import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { ArrowUp, Download, List, Plus, RotateCcw, SlidersHorizontal, Square, Trash2, Upload, X } from "lucide-react";
import { useLocation, useParams } from "wouter";
import { SHARED } from "../config";
import { chat, MODE_NAME, modelName, sharedState } from "../lib/inference";
import { redact } from "../lib/guard";
import { handoff } from "../lib/handoff";
import { LOCAL_MODELS } from "../lib/models";
import { uid, type Conversation, type Msg, type ModelRef } from "../lib/types";
import * as V from "../lib/vault";
import { Badge, willUse } from "./Badge";
import { ModelPicker, Progress } from "./ModelPicker";
import { useLoad, useSaved, useStore } from "./state";
import { ago, Confirm, Dialog, Err, Said, save } from "./ui";

const LAST = "ghostai-model";
const lastRef = (): ModelRef => { try { const r = JSON.parse(localStorage.getItem(LAST) ?? ""); if (["local", "ollama", "near"].includes(r.mode) && typeof r.model === "string") return r; } catch { /* first visit */ } return { mode: "local", model: "" }; };
const fresh = (ref: ModelRef): Conversation => ({ id: uid(), title: "New chat", system: "", ref, params: { temperature: 0.7, topP: 0.95, maxTokens: 1024 }, messages: [], created: Date.now(), updated: Date.now() });
const live = new Map<string, AbortController>();
// Answers in progress live outside the page, so switching screens does not lose them.
let streams: Record<string, string> = {};
const watchers = new Set<() => void>();
const setStream = (id: string, text: string | null) => { streams = { ...streams }; if (text === null) delete streams[id]; else streams[id] = text; watchers.forEach((f) => f()); };
const useStreams = () => useSyncExternalStore((f) => { watchers.add(f); return () => { watchers.delete(f); }; }, () => streams);

export default function Network() {
  const { id } = useParams<{ id?: string }>();
  const [, go] = useLocation();
  const all = useStore<Conversation>("conversations");
  const [draft, setDraft] = useState<Conversation>(() => fresh(lastRef()));
  const stored = id ? all?.find((c) => c.id === id) : undefined;
  const conv = stored ?? draft;
  const stream = useStreams()[conv.id];
  const [text, setText] = useState(() => handoff.text);
  useEffect(() => { handoff.text = ""; }, []);
  const [picking, setPicking] = useState<false | true | "near" | "local">(false), [free, setFree] = useState(false);
  useEffect(() => { let here = true; void sharedState().then((x) => here && setFree(x.on)); return () => { here = false; }; }, []);
  const [tuning, setTuning] = useState(false);
  const [listing, setListing] = useState(false);
  const [note, setNote] = useState("");
  const l = useLoad();
  const { saved } = useSaved();
  const end = useRef<HTMLDivElement>(null);
  const box = useRef<HTMLTextAreaElement>(null);
  const file = useRef<HTMLInputElement>(null);
  const near = useRef(true);
  const running = stream !== undefined;
  const ready = !!conv.ref.model;
  const waiting = conv.ref.mode === "local" && ready && l.model !== conv.ref.model;

  useEffect(() => { if (id && all && !stored) void V.get("conversations", id).then((x) => { if (!x) go("/app", { replace: true }); }); }, [id, all, stored]);
  useEffect(() => { if (near.current) end.current?.scrollIntoView({ block: "end" }); }, [stream, conv.messages.length]);
  useEffect(() => { const t = box.current; if (t) { t.style.height = "auto"; t.style.height = `${Math.min(t.scrollHeight, 200)}px`; } }, [text]);

  const update = async (c: Conversation) => { if (stored || c.messages.length) await V.put("conversations", c); else setDraft(c); };
  const pick = (ref: ModelRef) => { try { localStorage.setItem(LAST, JSON.stringify(ref)); } catch { /* fine */ } void update({ ...conv, ref }); };

  async function answer(c: Conversation) {
    const ac = new AbortController();
    live.set(c.id, ac);
    let got = "";
    setStream(c.id, "");
    const reply: Msg = { id: uid(), role: "assistant", text: "", at: Date.now(), by: c.ref };
    try {
      const ctx = c.messages.slice(-24).map((m) => ({ role: m.role, content: redact(m.text).text }));
      // Keep within the small context window of browser models by dropping the oldest turns.
      let room = c.ref.mode === "local" ? 9000 : 60000;
      const kept = [];
      for (const m of ctx.reverse()) { room -= m.content.length; if (room < 0 && kept.length) break; kept.unshift(m); }
      while (kept.length && kept[0].role !== "user") kept.shift();
      const r = await chat(c.ref, [...(c.system.trim() ? [{ role: "system" as const, content: redact(c.system).text }] : []), ...kept], c.params, { signal: ac.signal, onText: (t) => { got = t; setStream(c.id, t); } });
      Object.assign(reply, { text: r.text, processing: r.processing, tps: r.tps });
    } catch (e) {
      if (ac.signal.aborted) Object.assign(reply, { text: got, stopped: true, processing: got && c.ref.mode !== "near" ? { kind: "local" } : undefined });
      else Object.assign(reply, { text: got, error: (e as Error).message });
    }
    live.delete(c.id);
    await V.put("conversations", { ...c, messages: [...c.messages, reply], updated: Date.now() }).catch(() => {});
    setStream(c.id, null);
  }
  async function send() {
    const t = text.trim();
    if (!t || running) return;
    if (!ready) { setPicking(true); return; }
    const clean = redact(t);
    setNote(clean.hit ? "Something that looks like a private key or password was removed from your message." : "");
    setText(""); near.current = true;
    const c: Conversation = { ...conv, title: conv.messages.length ? conv.title : clean.text.slice(0, 60), messages: [...conv.messages, { id: uid(), role: "user", text: clean.text, at: Date.now() }], updated: Date.now() };
    await V.put("conversations", c);
    if (!stored) { go(`/app/c/${c.id}`); setDraft(fresh(c.ref)); }
    await answer(c);
  }
  const again = async () => { const m = conv.messages.at(-1)?.role === "assistant" ? conv.messages.slice(0, -1) : conv.messages; const c = { ...conv, messages: m }; await V.put("conversations", c); await answer(c); };
  const start = () => { setDraft(fresh(conv.ref)); setListing(false); go("/app"); setTimeout(() => box.current?.focus(), 50); };
  async function load(f?: File) {
    if (!f) return;
    try {
      if (f.size > 20e6) throw 0;
      const j = JSON.parse(await f.text());
      const c = j.conversation ?? j;
      if (!Array.isArray(c.messages) || !c.messages.every((m: Msg) => (m.role === "user" || m.role === "assistant") && typeof m.text === "string")) throw 0;
      const n: Conversation = { ...fresh(conv.ref), title: String(c.title ?? "Imported chat").slice(0, 80), system: String(c.system ?? ""), messages: c.messages.map((m: Msg) => ({ id: uid(), role: m.role, text: m.text, at: Number(m.at) || Date.now() })) };
      await V.put("conversations", n); setNote(""); setListing(false); go(`/app/c/${n.id}`);
    } catch { setNote("That file is not a GhostAi chat."); }
  }
  const sorted = useMemo(() => [...(all ?? [])].sort((a, b) => b.updated - a.updated), [all]);
  const suggested = LOCAL_MODELS[0];

  return (
    <div className="chat">
      <aside className="list" data-open={listing || undefined} aria-label="Chats">
        <div className="flex items-center gap-2 px-1.5"><button className="btn btn-side btn-sm flex-1" onClick={start}><Plus size={18} aria-hidden /> New chat</button><button className="icon-btn" aria-label="Import a chat" title="Import a chat" onClick={() => file.current?.click()}><Upload size={18} aria-hidden /></button>{listing && <button className="icon-btn" aria-label="Close chats" onClick={() => setListing(false)}><X size={20} aria-hidden /></button>}</div>
        <input ref={file} type="file" accept="application/json,.json" hidden onChange={(e) => { void load(e.target.files?.[0]); e.target.value = ""; }} />
        <ul className="mt-3">
          {sorted.map((c) => <li key={c.id}><button className={`block w-full rounded-md px-3 py-2.5 text-left ${c.id === conv.id ? "bg-raised" : "text-soft hover:text-text"}`} aria-current={c.id === conv.id ? "page" : undefined} onClick={() => { setListing(false); go(`/app/c/${c.id}`); }}><span className="block truncate">{c.title}</span><span className="hint">{ago(c.updated)}</span></button></li>)}
        </ul>
        {all?.length === 0 && <p className="hint px-3">Your chats are saved here, encrypted on this device.</p>}
      </aside>

      <div className="main">
        <header className="flex items-center gap-1 border-b border-line px-2 py-1.5 sm:px-4">
          <button className="icon-btn min-[1081px]:hidden" aria-label="Show chats" onClick={() => setListing(true)}><List size={20} aria-hidden /></button>
          <h1 className="sr-only">Ghost Network</h1>
          <button className="btn btn-sm min-w-0 flex-col !items-start !gap-0 !py-1" onClick={() => setPicking(true)}><span className="block max-w-[42vw] truncate">{ready ? modelName(conv.ref) : "Choose a model"}</span><span className="block max-w-[42vw] truncate text-left text-[.8rem] font-normal text-soft">{ready ? willUse(conv.ref) : "Nothing is loaded yet"}</span></button>
          <span className="flex-1" />
          <button className="icon-btn" aria-label="Chat settings" title="Chat settings" onClick={() => setTuning(true)}><SlidersHorizontal size={19} aria-hidden /></button>
          {conv.messages.length > 0 && <><button className="icon-btn" aria-label="Export this chat" title="Export this chat" onClick={() => save(`${conv.title.replace(/[^\w ]/g, "").slice(0, 40) || "chat"}.json`, JSON.stringify({ app: "ghostai", conversation: { title: conv.title, system: conv.system, messages: conv.messages } }, null, 2))}><Download size={19} aria-hidden /></button>
            <Confirm className="icon-btn" label={<><Trash2 size={19} aria-hidden /><span className="sr-only">Delete this chat</span></>} yes="Delete this chat" ask="It is removed from this device and cannot be brought back." onYes={async () => { live.get(conv.id)?.abort(); await V.del("conversations", conv.id); go("/app"); }} /></>}
        </header>

        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain" onScroll={(e) => { const t = e.currentTarget; near.current = t.scrollHeight - t.scrollTop - t.clientHeight < 80; }}>
          <div className="mx-auto grid max-w-[46rem] gap-7 px-4 py-6 sm:px-6">
            {conv.messages.length === 0 && (
              <div className="pt-[7vh]">
                <h2 className="title">What do you want to ask?</h2>
                <p className="mt-2 max-w-prose text-soft">{ready ? `${modelName(conv.ref)} answers through ${MODE_NAME[conv.ref.mode]}.` : saved.length ? "Choose one of your models to start." : free ? `Pick who answers. ${SHARED.name} is the smarter one: ${SHARED.perDay} free messages a day after a wallet sign-in, encrypted on this device and run in sealed hardware. Or download a small model that works offline, with no sign-in.` : `First, get a model. ${suggested.name} is a ${suggested.size} MB download that works on almost any computer. It is saved for next time.`}</p>
                {!ready && (free && !saved.length ? <div className="mt-5 flex flex-wrap gap-3"><button className="btn btn-main" onClick={() => setPicking("near")}>Use the free AI</button><button className="btn btn-side" onClick={() => setPicking("local")}>Download a small model</button></div> : <button className="btn btn-main mt-5" onClick={() => setPicking(true)}>Choose a model</button>)}
              </div>
            )}
            {conv.messages.map((m, i) => (
              <article key={m.id} aria-label={m.role === "user" ? "You" : "Answer"} className={m.role === "user" ? "ml-auto max-w-[85%] whitespace-pre-wrap break-words rounded-[10px] bg-raised px-4 py-2.5" : "min-w-0"}>
                {m.role === "user" ? m.text : <>
                  {m.text && <Said text={m.text} />}
                  {m.stopped && <p className="hint mt-2">You stopped this answer.</p>}
                  {m.error && <div className="mt-2"><Err>{m.error}</Err></div>}
                  <div className="mt-2.5 flex flex-wrap items-start gap-x-4 gap-y-1">
                    <Badge p={m.processing} />
                    {m.by && <span className="text-[.875rem] text-soft">{modelName(m.by)}{m.tps ? `, ${m.tps.toFixed(0)} tokens a second` : ""}</span>}
                    {i === conv.messages.length - 1 && !running && <button className="inline-flex items-center gap-1.5 text-[.875rem] text-soft underline decoration-dotted underline-offset-4 hover:text-text" onClick={again}><RotateCcw size={14} aria-hidden /> Answer again</button>}
                  </div>
                </>}
              </article>
            ))}
            {running && <article aria-label="Answer" aria-busy="true">{stream ? <Said text={stream} /> : l.loading ? <Progress /> : <p className="text-soft" role="status">{conv.ref.mode === "near" ? "Checking the hardware, then sending…" : "Thinking…"}</p>}</article>}
            <div ref={end} />
          </div>
        </div>

        <form className="mx-auto w-full max-w-[46rem] px-3 pb-3 sm:px-6 sm:pb-5" onSubmit={(e) => { e.preventDefault(); void send(); }}>
          {note && <p role="status" className="mb-2 text-warn">{note}</p>}
          {!running && waiting && (l.loading || l.error) && <div className="mb-3"><Progress /></div>}
          <div className="flex items-end gap-2 rounded-[10px] border border-[#3b3b40] bg-panel p-1.5 focus-within:border-sky">
            <textarea ref={box} rows={1} className="max-h-[200px] min-h-11 flex-1 resize-none bg-transparent px-2.5 py-2.5 !outline-none placeholder:text-[#8d8d93]" aria-label="Your message" placeholder="Write a message" value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing && matchMedia("(pointer: fine)").matches) { e.preventDefault(); void send(); } }} />
            {running ? <button type="button" className="btn btn-main !min-h-11 w-11 !p-0" aria-label="Stop" onClick={() => live.get(conv.id)?.abort()}><Square size={16} fill="currentColor" aria-hidden /></button>
              : <button className="btn btn-main !min-h-11 w-11 !p-0" aria-label="Send" disabled={!text.trim() || !!l.loading}><ArrowUp size={20} aria-hidden /></button>}
          </div>
        </form>
      </div>

      <Dialog open={!!picking} onClose={() => setPicking(false)} title="Choose a model"><ModelPicker key={String(picking)} first={typeof picking === "string" ? picking : !ready && free ? "near" : undefined} value={conv.ref} onPick={pick} />{ready && !l.loading && <button className="btn btn-main mt-4 w-full" onClick={() => setPicking(false)}>Start chatting</button>}</Dialog>
      <Dialog open={tuning} onClose={() => setTuning(false)} title="Chat settings">
        <div className="grid gap-5">
          <div><label className="label" htmlFor="title">Name</label><input id="title" className="field" value={conv.title} maxLength={80} onChange={(e) => void update({ ...conv, title: e.target.value })} /></div>
          <div><label className="label" htmlFor="sys">Instructions for the model</label><textarea id="sys" className="field" value={conv.system} placeholder="For example: answer briefly and explain any crypto terms." onChange={(e) => void update({ ...conv, system: e.target.value })} /></div>
          <Slide id="temp" name="Variety" hint="Low repeats itself more reliably. High is more inventive." min={0} max={1.5} step={0.1} value={conv.params.temperature} on={(v) => void update({ ...conv, params: { ...conv.params, temperature: v } })} />
          <Slide id="topp" name="Word range" hint="How many likely words it may choose from (top-p)." min={0.1} max={1} step={0.05} value={conv.params.topP} on={(v) => void update({ ...conv, params: { ...conv.params, topP: v } })} />
          <Slide id="max" name="Longest answer" hint="In tokens. One token is about three quarters of a word." min={128} max={conv.ref.mode === "local" ? 2048 : 8192} step={128} value={conv.params.maxTokens} on={(v) => void update({ ...conv, params: { ...conv.params, maxTokens: v } })} />
        </div>
      </Dialog>
    </div>
  );
}
function Slide({ id, name, hint, value, on, ...r }: { id: string; name: string; hint: string; value: number; on: (v: number) => void; min: number; max: number; step: number }) {
  return <div><div className="flex justify-between"><label className="font-semibold" htmlFor={id}>{name}</label><output className="tnum" htmlFor={id}>{value}</output></div><input id={id} type="range" className="mt-2 w-full" value={value} onChange={(e) => on(+e.target.value)} {...r} /><p className="hint">{hint}</p></div>;
}
