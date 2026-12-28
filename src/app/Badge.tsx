import type { ModelRef, Processing } from "../lib/types";
/** Says what really processed something. Only a passed signature check may say "verified". */
export function Badge({ p }: { p?: Processing }) {
  if (!p) return null;
  const [t, c, h] = p.kind === "local" ? ["Processed on this device", "text-soft", "The model ran on your own hardware."] : p.kind === "runtime" ? ["Processed by your IronClaw", "text-soft", "IronClaw ran on this computer, using the model you set up there. If that model is online, your text went to it."] : p.kind === "verified" ? ["Confidential inference verified", "text-good", `Hardware checked before sending, encrypted to the model, and the answer's signature matched at ${new Date(p.at).toLocaleTimeString()}.`] : ["External provider, not verified", "text-warn", p.why];
  return <details className="inline-block text-[.875rem]"><summary className={`cursor-pointer list-none underline decoration-dotted underline-offset-4 ${c}`}>{t}</summary><p className="hint mt-1 max-w-prose">{h}</p></details>;
}
export const willUse = (r: ModelRef) => r.mode === "local" ? (r.model ? "Local processing" : "No model") : r.mode === "ollama" ? (/cloud$/.test(r.model) ? "External provider" : "Local processing through Ollama") : r.mode === "near" ? "NEAR AI Cloud, checked before sending" : "Local runtime, IronClaw";
