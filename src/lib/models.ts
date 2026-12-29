/** Browser models. `cpu` ones run on the ordinary processor through llama.cpp. The rest run on the graphics chip and exist in WebLLM's published list; sizes were read from Hugging Face on 28 Dec 2026. */
export type LocalModel = { id: string; f16: string; f32: string; name: string; maker: string; size: number; memF16: number; memF32: number; license: string; licenseUrl: string; note: string; think?: boolean; cpu?: string };
const m = (stem: string, rest: Omit<LocalModel, "id" | "f16" | "f32">): LocalModel => ({ id: stem, f16: `${stem}-q4f16_1-MLC`, f32: `${stem}-q4f32_1-MLC`, ...rest });
export const LOCAL_MODELS: LocalModel[] = [
  { id: "cpu-qwen3-0.6b", f16: "", f32: "", cpu: "https://huggingface.co/unsloth/Qwen3-0.6B-GGUF/resolve/50968a4468ef4233ed78cd7c3de230dd1d61a56b/Qwen3-0.6B-Q4_K_M.gguf", name: "Qwen3 0.6B", maker: "Alibaba", size: 397, memF16: 900, memF32: 900, license: "Apache 2.0", licenseUrl: "https://huggingface.co/Qwen/Qwen3-0.6B", note: "Start here. Works on almost any computer. Short, simple answers.", think: true },
  { id: "cpu-qwen3-1.7b", f16: "", f32: "", cpu: "https://huggingface.co/unsloth/Qwen3-1.7B-GGUF/resolve/main/Qwen3-1.7B-Q4_K_M.gguf", name: "Qwen3 1.7B, no graphics card", maker: "Alibaba", size: 1107, memF16: 2000, memF32: 2000, license: "Apache 2.0", licenseUrl: "https://huggingface.co/Qwen/Qwen3-1.7B", note: "Better answers, but slower to write them.", think: true },
  m("SmolLM2-360M-Instruct", { name: "SmolLM2 360M", maker: "Hugging Face", size: 207, memF16: 376, memF32: 580, license: "Apache 2.0", licenseUrl: "https://huggingface.co/HuggingFaceTB/SmolLM2-360M-Instruct", note: "Smallest and fastest. Good for a first try, weak at facts." }),
  m("Llama-3.2-1B-Instruct", { name: "Llama 3.2 1B", maker: "Meta", size: 705, memF16: 879, memF32: 1129, license: "Llama 3.2 Community", licenseUrl: "https://huggingface.co/meta-llama/Llama-3.2-1B-Instruct", note: "Light everyday chat. Built with Llama." }),
  m("Qwen3-1.7B", { name: "Qwen3 1.7B", maker: "Alibaba", size: 984, memF16: 2037, memF32: 2635, license: "Apache 2.0", licenseUrl: "https://huggingface.co/Qwen/Qwen3-1.7B", note: "Best balance for most computers. Good at following steps.", think: true }),
  m("Llama-3.2-3B-Instruct", { name: "Llama 3.2 3B", maker: "Meta", size: 1817, memF16: 2264, memF32: 2952, license: "Llama 3.2 Community", licenseUrl: "https://huggingface.co/meta-llama/Llama-3.2-3B-Instruct", note: "Clearer writing. Built with Llama." }),
  m("Phi-4-mini-instruct", { name: "Phi-4 mini", maker: "Microsoft", size: 2180, memF16: 3438, memF32: 4221, license: "MIT", licenseUrl: "https://huggingface.co/microsoft/Phi-4-mini-instruct", note: "Stronger reasoning. Needs a real graphics card." }),
  m("Qwen3-4B", { name: "Qwen3 4B", maker: "Alibaba", size: 2279, memF16: 3432, memF32: 4328, license: "Apache 2.0", licenseUrl: "https://huggingface.co/Qwen/Qwen3-4B", note: "The most capable here, and the best for agents.", think: true }),
  { id: "gemma3-1b-it", f16: "gemma3-1b-it-q4f16_1-MLC", f32: "", name: "Gemma 3 1B", maker: "Google", size: 602, memF16: 711, memF32: 0, license: "Gemma Terms", licenseUrl: "https://ai.google.dev/gemma/terms", note: "Compact and friendly. Needs a newer graphics chip." },
];
export type Device = { ok: boolean; reason?: string; f16: boolean; maxBufferMB: number; memoryGB?: number; phone: boolean; gpu?: string };
let cached: Promise<Device> | null = null;
export const probe = () => (cached ??= run());
async function run(): Promise<Device> {
  const phone = /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent);
  const none = (reason: string): Device => ({ ok: false, reason, f16: false, maxBufferMB: 0, phone });
  const gpu = (navigator as Navigator & { gpu?: { requestAdapter(o?: object): Promise<any> } }).gpu;
  if (!window.isSecureContext) return none("Local models need a secure (https) page.");
  if (!gpu) return none("This browser has no WebGPU, which local models need. Current versions of Chrome, Edge and Safari have it.");
  const a = await gpu.requestAdapter({ powerPreference: "high-performance" }).catch(() => null);
  if (!a) return none("The browser found no usable graphics chip. Turning on hardware acceleration in browser settings often fixes this.");
  const buf = Math.floor(Math.min(a.limits.maxStorageBufferBindingSize, a.limits.maxBufferSize) / 1048576);
  return { ok: buf >= 127, reason: buf < 127 ? "This graphics chip cannot hold a model." : undefined, f16: a.features.has("shader-f16"), maxBufferMB: buf, memoryGB: (navigator as Navigator & { deviceMemory?: number }).deviceMemory, phone, gpu: a.info?.description || a.info?.vendor };
}
export type Fit = "good" | "tight" | "no";
/** Set when a graphics model stopped answering here, so the picker can warn next time. */
const STUCK = "ghostai-gpu-stuck";
export const gpuStuck = () => { try { return localStorage.getItem(STUCK) === "1"; } catch { return false; } };
export const markGpu = (bad: boolean) => { try { if (bad) localStorage.setItem(STUCK, "1"); else localStorage.removeItem(STUCK); } catch { /* fine */ } };
export function fit(mo: LocalModel, d: Device): { fit: Fit; why: string } {
  if (mo.cpu) {
    if (typeof WebAssembly === "undefined") return { fit: "no", why: "This browser is too old." };
    if (d.phone && mo.memF16 > 1000) return { fit: "no", why: "Too large for a phone." };
    if (d.phone) return { fit: "tight", why: "Needs a newer phone, and answers slowly." };
    if ((d.memoryGB ?? 8) * 1024 < mo.memF16 * 2) return { fit: "tight", why: "May run slowly here." };
    return { fit: "good", why: "Should run well here." };
  }
  if (!d.ok) return { fit: "no", why: d.reason ?? "Local models are not available here." };
  if (!d.f16 && !mo.f32) return { fit: "no", why: "Needs a graphics feature this device lacks." };
  const need = d.f16 ? mo.memF16 : mo.memF32;
  const budget = d.phone ? 1000 : (d.memoryGB ?? 8) * 1024 * 0.5;
  if (need > budget * 1.6) return { fit: "no", why: d.phone ? "Too large for a phone." : "Needs more memory than this device reports." };
  if (need > budget) return { fit: "tight", why: d.phone ? "May close the tab on this phone." : "May run slowly here." };
  if (gpuStuck()) return { fit: "tight", why: "A graphics model stopped answering on this device before." };
  return { fit: "good", why: "Should run well here." };
}
export const engineId = (id: string, d: Device) => { const mo = LOCAL_MODELS.find((x) => x.id === id); if (!mo) throw new Error("Pick a model first."); return d.f16 || !mo.f32 ? mo.f16 : mo.f32; };
