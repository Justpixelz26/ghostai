import { heldInMemory, modelStore } from "./store";
import { SHARED } from "../config";
import type { WebWorkerMLCEngine } from "@mlc-ai/web-llm";
import type { Wllama } from "@wllama/wllama";
import { engineId, LOCAL_MODELS, markGpu, probe } from "./models";
import { localFetch, loopback } from "./net";
import type { ModelRef, Params, Processing, Settings } from "./types";
import * as V from "./vault";

export type ChatMsg = { role: "system" | "user" | "assistant"; content: string };
export type ChatOpts = { signal?: AbortSignal; onText?: (t: string) => void; schema?: object; maxTokens?: number };
export type ChatResult = { text: string; processing: Processing; tps?: number; usage?: { in: number; out: number } };

export const DEFAULTS: Settings = { id: "main", ollama: { url: "http://127.0.0.1:11434" }, rpc: "", name: "", notify: false };
export const settings = async (): Promise<Settings> => ({ ...DEFAULTS, ...(await V.get<Settings>("settings", "main")) });
export const saveSettings = async (p: Partial<Settings>) => V.put("settings", { ...(await settings()), ...p, id: "main" });

const stripThink = (t: string) => t.replace(/<think>[\s\S]*?(<\/think>|$)/g, "").trimStart();
const aborted = () => new DOMException("Stopped", "AbortError");

/* ---------- In this browser ---------- */
export type LoadState = { model: string | null; loading: string | null; progress: number; text: string; error?: string };
let load: LoadState = { model: null, loading: null, progress: 0, text: "" };
const subs = new Set<() => void>();
export const loadState = () => load;
export const onLoad = (f: () => void) => { subs.add(f); return () => { subs.delete(f); }; };
const setLoad = (p: Partial<LoadState>) => { load = { ...load, ...p }; subs.forEach((f) => f()); };
let engine: WebWorkerMLCEngine | null = null;
let worker: Worker | null = null;
let cpu: Wllama | null = null;
const FIRST = 40_000, NEXT = 20_000;
let queue: Promise<unknown> = Promise.resolve();

export function unloadLocal() { worker?.terminate(); worker = null; engine = null; void cpu?.exit().catch(() => {}); cpu = null; setLoad({ model: null, loading: null, progress: 0, text: "" }); }
export async function loadLocal(id: string) {
  if (load.model === id && (engine || cpu)) return;
  if (load.loading) throw new Error("Another model is still loading.");
  const entry = LOCAL_MODELS.find((m) => m.id === id);
  if (entry?.cpu) return loadCpu(id, entry.cpu);
  const d = await probe();
  if (!d.ok) throw new Error(d.reason);
  const real = engineId(id, d);
  unloadLocal();
  setLoad({ loading: id, progress: 0, text: "Starting", error: undefined });
  try {
    const lib = await import("@mlc-ai/web-llm");
    worker = new Worker(new URL("./llm.worker.ts", import.meta.url), { type: "module" });
    const failed = new Promise<never>((_, rej) => { worker!.onerror = (e) => rej(new Error(e.message || "The model process stopped.")); });
    const w = worker;
    engine = await Promise.race([
      lib.CreateWebWorkerMLCEngine(worker, real, { initProgressCallback: (r) => { if (worker === w) setLoad({ progress: r.progress, text: r.text }); }, logLevel: "WARN" }),
      failed,
    ]);
    setLoad({ model: id, loading: null, progress: 1, text: "Ready" });
  } catch (e) {
    const msg = (e as Error).message || String(e);
    unloadLocal();
    const nice = /quota|storage/i.test(msg) ? "There is not enough free space in this browser for the model." : /memory|lost|allocation/i.test(msg) ? "This device ran out of graphics memory. Try a smaller model." : /fetch|network|cache\.add/i.test(msg) ? "The download was interrupted. Try again, and it continues with the parts already saved." : msg;
    setLoad({ error: nice });
    throw new Error(nice);
  }
}
/** llama.cpp in a worker, on the ordinary processor. Slower than a good graphics chip, but it runs nearly everywhere. */
async function makeCpu() {
  const [{ Wllama, LoggerWithoutDebug }, main, compat] = await Promise.all([import("@wllama/wllama"), import("@wllama/wllama/esm/wasm/wllama.wasm?url"), import("@wllama/wllama-compat/wasm/wllama.wasm?url")]);
  const w = new Wllama({ default: main.default }, { logger: LoggerWithoutDebug as never, allowOffline: true, cacheManager: await modelStore() });
  w.setCompat({ wasm: compat.default });
  return w;
}
async function loadCpu(id: string, url: string) {
  unloadLocal();
  setLoad({ loading: id, progress: 0, text: "Starting", error: undefined });
  let mine: Wllama | null = null;
  const stopped = () => load.loading !== id || cpu !== mine;
  try {
    mine = await makeCpu();
    if (load.loading !== id) throw aborted();
    cpu = mine;
    if (heldInMemory() && id !== "cpu-qwen3-0.6b") throw new Error("This window does not let sites save files, and this model is too big to keep in memory. Open GhostAi in a normal, not private, window, or use Qwen3 0.6B.");
    const m = await mine.modelManager.getModelOrDownload({ url }, { progressCallback: ({ loaded, total }: { loaded: number; total: number }) => { if (!stopped()) setLoad({ progress: total ? loaded / total : 0, text: heldInMemory() ? "Downloading. This browser cannot save it, so it stays only for this visit" : "Downloading" }); } } as never);
    if (stopped()) throw aborted();
    setLoad({ progress: 1, text: "Preparing" });
    // Browsers count two per real core. Using more threads than real cores makes this slower.
    const cores = navigator.hardwareConcurrency || 4;
    await mine.loadModel(m, { n_gpu_layers: 0, n_ctx: 4096, n_threads: Math.max(1, Math.min(4, Math.floor(cores / 2))) });
    if (stopped()) throw aborted();
    setLoad({ model: id, loading: null, progress: 1, text: "Ready" });
  } catch (e) {
    void mine?.exit().catch(() => {});
    if ((e as Error).name === "AbortError") throw e;
    const msg = (e as Error).message || String(e);
    unloadLocal();
    const nice = /^This window/.test(msg) ? msg : /quota|storage/i.test(msg) ? "There is not enough free space in this browser for the model." : /memory|alloc/i.test(msg) ? "This device ran out of memory. Close other tabs or try a smaller model." : /fetch|network|download/i.test(msg) ? "The download was interrupted. Try again, and it continues where it stopped." : msg;
    setLoad({ error: nice });
    throw new Error(nice);
  }
}
async function onCpu(model: string, messages: ChatMsg[], p: Params, o: ChatOpts): Promise<ChatResult> {
  const think = LOCAL_MODELS.find((m) => m.id === model)?.think;
  let text = "", tps: number | undefined, usage: ChatResult["usage"];
  const w = cpu!;
  try {
    const it = await w.createChatCompletion({
      messages, stream: true, temperature: p.temperature, top_p: p.topP, max_tokens: o.maxTokens ?? p.maxTokens, abortSignal: o.signal, cache_prompt: true,
      ...(think ? { chat_template_kwargs: { enable_thinking: false } } : {}),
      ...(o.schema ? { response_format: { type: "json_schema" as const, json_schema: { name: "step", schema: o.schema } } } : {}),
    });
    for await (const c of it) {
      if (o.signal?.aborted) throw aborted();
      text += c.choices[0]?.delta?.content ?? "";
      if (c.usage) usage = { in: c.usage.prompt_tokens, out: c.usage.completion_tokens };
      if (c.timings) tps = c.timings.predicted_per_second;
      o.onText?.(stripThink(text));
    }
  } catch (e) { if (o.signal?.aborted) throw aborted(); throw e; }
  if (o.signal?.aborted) throw aborted();
  return { text: stripThink(text), processing: { kind: "local" as const }, tps, usage };
}
const cpuModels = async () => { const { ModelManager } = await import("@wllama/wllama"); return new ModelManager({ allowOffline: true, cacheManager: await modelStore() }).getModels(); };
export async function savedModels(): Promise<string[]> {
  const have = await cpuModels().then((x) => new Set(x.map((m) => m.url))).catch(() => new Set<string>());
  const mine = LOCAL_MODELS.filter((m) => m.cpu && have.has(m.cpu)).map((m) => m.id);
  const d = await probe();
  if (!d.ok) return mine;
  const { hasModelInCache } = await import("@mlc-ai/web-llm");
  const out = mine;
  for (const m of LOCAL_MODELS) if (!m.cpu && await hasModelInCache(engineId(m.id, d)).catch(() => false)) out.push(m.id);
  return out;
}
export async function removeModel(id: string) {
  if (load.model === id) unloadLocal();
  const url = LOCAL_MODELS.find((m) => m.id === id)?.cpu;
  if (url) { for (const m of await cpuModels()) if (m.url === url) await m.remove(); return; }
  const { deleteModelAllInfoInCache } = await import("@mlc-ai/web-llm");
  await deleteModelAllInfoInCache(engineId(id, await probe()));
}
async function local(ref: ModelRef, messages: ChatMsg[], p: Params, o: ChatOpts): Promise<ChatResult> {
  const job = queue.then(async () => {
    if (o.signal?.aborted) throw aborted();
    await loadLocal(ref.model);
    if (cpu) return onCpu(ref.model, messages, p, o);
    const think = LOCAL_MODELS.find((m) => m.id === ref.model)?.think;
    const e = engine!;
    // Some older graphics chips lock up. Nothing for this long means stuck, so the model is stopped before it freezes the screen.
    let bite: (e: Error) => void = () => {}, timer = 0;
    const stuck = new Promise<never>((_, rej) => { bite = rej; });
    stuck.catch(() => {});
    const feed = (ms: number) => { clearTimeout(timer); timer = window.setTimeout(() => { markGpu(true); unloadLocal(); bite(new Error("Your graphics chip stopped answering, so the model was closed. Choose Qwen3 0.6B instead. It does not use the graphics chip.")); }, ms); };
    feed(FIRST);
    const stop = () => void e.interruptGenerate();
    o.signal?.addEventListener("abort", stop);
    try {
      await Promise.race([e.resetChat(), stuck]);
      const it = await Promise.race([stuck, e.chat.completions.create({
        messages, stream: true, stream_options: { include_usage: true }, temperature: p.temperature, top_p: p.topP, max_tokens: o.maxTokens ?? p.maxTokens,
        ...(o.schema ? { response_format: { type: "json_object" as const, schema: JSON.stringify(o.schema) } } : {}),
        ...(think ? { extra_body: { enable_thinking: false } } : {}),
      })]);
      let text = "", tps: number | undefined, usage: ChatResult["usage"];
      const go = it[Symbol.asyncIterator]();
      for (;;) {
        const { value: c, done } = await Promise.race([go.next(), stuck]);
        if (done) break;
        feed(NEXT);
        text += c.choices[0]?.delta?.content ?? "";
        if (c.usage) { usage = { in: c.usage.prompt_tokens, out: c.usage.completion_tokens }; tps = (c.usage as { extra?: { decode_tokens_per_s?: number } }).extra?.decode_tokens_per_s; }
        o.onText?.(stripThink(text));
      }
      if (o.signal?.aborted) throw aborted();
      markGpu(false);
      return { text: stripThink(text), processing: { kind: "local" as const }, tps, usage };
    } finally { clearTimeout(timer); o.signal?.removeEventListener("abort", stop); }
  });
  queue = job.catch(() => {});
  return job;
}

/* ---------- Ollama on this computer ---------- */
export async function ollamaCheck(url: string): Promise<{ version: string; models: { name: string; size: number; remote?: boolean }[] }> {
  const base = loopback(url);
  let v: Response;
  try { v = await localFetch(`${base}/api/version`, { signal: AbortSignal.timeout(5000) }); }
  catch { throw new Error("No answer. Either Ollama is not running, or it is not allowing this website yet."); }
  if (v.status === 403) throw new Error("Ollama is running but refuses this website. Add this site to OLLAMA_ORIGINS and restart Ollama.");
  if (!v.ok) throw new Error(`Ollama answered with error ${v.status}.`);
  const { version } = await v.json();
  const t = await (await localFetch(`${base}/api/tags`, { signal: AbortSignal.timeout(8000) })).json();
  // Ollama can also list cloud-hosted models. Those leave the computer, so they are flagged.
  return { version, models: (t.models ?? []).map((m: { name: string; size: number; remote_host?: string }) => ({ name: m.name, size: m.size, remote: !!m.remote_host || /-cloud$|:cloud$/.test(m.name) })) };
}
async function ollama(ref: ModelRef, messages: ChatMsg[], p: Params, o: ChatOpts): Promise<ChatResult> {
  const base = loopback((await settings()).ollama.url);
  const r = await localFetch(`${base}/api/chat`, {
    method: "POST", signal: o.signal, headers: { "content-type": "application/json" },
    body: JSON.stringify({ model: ref.model, messages, stream: true, think: false, ...(o.schema ? { format: o.schema } : {}), options: { temperature: p.temperature, top_p: p.topP, num_predict: o.maxTokens ?? p.maxTokens, num_ctx: 8192 } }),
  }).catch((e) => { if (o.signal?.aborted) throw aborted(); throw new Error(`Ollama did not answer (${(e as Error).message}). Check that it is running.`); });
  if (!r.ok) throw new Error((await r.json().catch(() => null))?.error ?? `Ollama answered with error ${r.status}.`);
  let text = "", tps: number | undefined, usage: ChatResult["usage"], done = false;
  for await (const line of lines(r.body!)) {
    if (!line.trim()) continue;
    const j = JSON.parse(line);
    if (j.error) throw new Error(j.error);
    text += j.message?.content ?? "";
    if (j.done) { done = true; tps = j.eval_count / (j.eval_duration / 1e9); usage = { in: j.prompt_eval_count, out: j.eval_count }; }
    o.onText?.(stripThink(text));
  }
  if (!done) throw new Error("Ollama stopped before finishing the answer.");
  const cloud = /-cloud$|:cloud$/.test(ref.model);
  return { text: stripThink(text), processing: cloud ? { kind: "external", why: "This Ollama model runs on Ollama's servers." } : { kind: "local" }, tps, usage };
}
export async function* lines(body: ReadableStream<Uint8Array>) {
  const rd = body.pipeThrough(new TextDecoderStream() as unknown as TransformStream<Uint8Array, string>).getReader();
  let buf = "";
  try {
    for (;;) {
      const { value, done } = await rd.read();
      if (done) break;
      buf += value;
      let i;
      while ((i = buf.indexOf("\n")) >= 0) { yield buf.slice(0, i); buf = buf.slice(i + 1); }
    }
    if (buf) yield buf;
  } finally { void rd.cancel().catch(() => {}); }
}

/* ---------- NEAR AI Cloud, with your own key ---------- */
const nearCache = new Map<string, unknown>();
async function nearClient(key: string) {
  // Without a key of their own, people use the project's allowance. The relay holds the key and passes on text it cannot read.
  const id = key || "shared";
  if (!nearCache.has(id)) {
    const { Buffer } = await import("buffer/");
    // Parts of the SDK were written for Node and look for these names while they load.
    const g = globalThis as { Buffer?: unknown; global?: unknown; process?: unknown };
    g.Buffer ??= Buffer; g.global ??= globalThis; g.process ??= (await import("process")).default;
    const s = await import("@nearai/inference-sdk");
    if (!s?.InferenceClient) throw new Error("The encryption library did not load. Reload the page and try again.");
    // Intel and NVIDIA evidence services do not accept browser calls, so their public data is fetched through NEAR's relay.
    // The signatures inside are still checked here, against the vendors' own roots.
    const cpu = { intel: s.createDefaultIntelCpuVerifier({ pccsUrl: "https://cloud.near.ai/api/proxy/pccs" }) };
    const gpu = { nvidia: s.createDefaultNvidiaGpuVerifier({ nrasUrl: "https://cloud.near.ai/api/proxy/nras/v3/attest/gpu" }) };
    nearCache.set(id, new s.InferenceClient({ ...(key ? { apiKey: key } : { baseUrl: `${location.origin}/api/near/v1`, e2eeVersion: 3 as const }), e2ee: true, gatewayVerification: { verifiers: { cpu } }, modelVerification: { verifiers: { cpu, gpu } } }));
  }
  return nearCache.get(id) as import("@nearai/inference-sdk").InferenceClient;
}
export type Shared = { on: boolean; signedIn?: boolean; agreed?: boolean; used?: number; perDay?: number };
export async function sharedState(): Promise<Shared> { try { const r = await fetch("/api/near"); return r.ok ? await r.json() : { on: false }; } catch { return { on: false }; } }
export async function agreeShared() { const r = await fetch("/api/near", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ agree: SHARED.terms }) }); if (!r.ok) throw new Error((await r.json().catch(() => null))?.error?.message ?? "That did not save. Try again."); }
async function sharedReady() {
  const x = await sharedState();
  if (!x.on) throw new Error("The free allowance is not available right now. You can add your own NEAR AI Cloud key in Settings, or use a model on your device.");
  if (!x.signedIn) throw new Error("Sign in with your wallet to use the free allowance.");
  if (!x.agreed) throw new Error("Open the model picker and accept the terms for the free allowance first.");
  if ((x.used ?? 0) >= (x.perDay ?? 0)) throw new Error("You have used today's free messages. They start again at midnight UTC.");
}
export const forgetNear = () => nearCache.clear();
/** Open-weight models NEAR lists as running in its own confidential hardware (checked 28 Dec 2026). */
export const NEAR_MODELS = [{ id: "z-ai/glm-5.3-flash", name: "GLM 5.3 Flash" }, { id: "Qwen/Qwen3.8-27B", name: "Qwen 3.8 27B" }];
export async function nearVerify(key: string, model: string) { await (await nearClient(key)).verify(model); }
async function near(ref: ModelRef, messages: ChatMsg[], p: Params, o: ChatOpts): Promise<ChatResult> {
  const key = (await settings()).near?.key ?? "";
  if (!key) await sharedReady();
  const c = await nearClient(key);
  let id = "", text = "", usage: ChatResult["usage"];
  try {
    const s = await c.chat.completions.create(
      { model: key ? ref.model : SHARED.model, messages: messages as never, stream: true, stream_options: { include_usage: true }, temperature: p.temperature, top_p: p.topP, // These models think before they write, and the thinking counts. Without room for it the answer comes back empty.
        max_tokens: key ? (o.maxTokens ?? p.maxTokens) + 2048 : SHARED.maxTokens },
      { signal: o.signal } as never,
    );
    for await (const ch of s as unknown as AsyncIterable<{ id: string; choices: { delta?: { content?: string } }[]; usage?: { prompt_tokens: number; completion_tokens: number } }>) {
      if (o.signal?.aborted) throw aborted();
      id ||= ch.id;
      text += ch.choices?.[0]?.delta?.content ?? "";
      if (ch.usage) usage = { in: ch.usage.prompt_tokens, out: ch.usage.completion_tokens };
      o.onText?.(stripThink(text));
    }
  } catch (e) {
    if (o.signal?.aborted) throw aborted();
    const m = (e as Error).message ?? "";
    if (!key) throw new Error(`The free allowance did not answer. ${m}`);
    if (/401|unauthor|invalid.*key/i.test(m)) throw new Error("NEAR AI Cloud did not accept that key.");
    if (/402|credit|balance|quota/i.test(m)) throw new Error("Your NEAR AI Cloud account has no credit left.");
    throw new Error(`Nothing was sent unless verification passed first. ${m}`);
  }
  if (!stripThink(text).trim()) throw new Error("The AI spent its whole limit thinking and wrote no answer. Try again, or ask for something smaller.");
  try {
    const v = await c.verifyResponse(id);
    return { text: stripThink(text), usage, processing: { kind: "verified", at: Date.now(), signature: String((v as { signatureKind?: string }).signatureKind ?? "") } };
  } catch (e) {
    return { text: stripThink(text), usage, processing: { kind: "external", why: `The hardware check passed before sending, but the signature on this answer could not be confirmed (${(e as Error).message}).` } };
  }
}

export async function chat(ref: ModelRef, messages: ChatMsg[], p: Params, o: ChatOpts = {}): Promise<ChatResult> {
  if (ref.mode === "local") return local(ref, messages, p, o);
  if (ref.mode === "ollama") return ollama(ref, messages, p, o);
  if (ref.mode === "near") return near(ref, messages, p, o);
  throw new Error("IronClaw runs agents, not plain chats. Open Agents to use it.");
}
export const modelName = (r: ModelRef) => r.mode === "local" ? LOCAL_MODELS.find((m) => m.id === r.model)?.name ?? "No model" : r.mode === "near" ? NEAR_MODELS.find((m) => m.id === r.model)?.name ?? r.model : r.mode === "ironclaw" ? "IronClaw" : r.model;
export const MODE_NAME = { local: "Ghost Local", ollama: "Ghost Desktop", near: "Ghost Confidential", ironclaw: "IronClaw" } as const;
