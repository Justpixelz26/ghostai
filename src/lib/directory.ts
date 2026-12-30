import { cardOf } from "./share";
import type { Agent } from "./types";
export type Listed = { id: string; name: string; about: string; card: string; adds: number; by: string; mine: boolean };
export async function listShared(): Promise<Listed[]> { const r = await fetch("/api/directory").catch(() => null), j = r?.ok ? await r.json() : null; if (!j?.on) throw new Error("The directory did not answer. Try again in a minute."); return j.agents; }
async function ask(body: object) {
  const r = await fetch("/api/directory", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) }).catch(() => null), j = await r?.json().catch(() => null);
  if (!r?.ok) throw new Error(j?.error ?? "GhostAi did not answer. Check your connection and try again.");
  return j;
}
export const publish = (a: Agent, about: string) => ask({ act: "add", about, card: cardOf(a) });
export const unlist = (id: string) => ask({ act: "remove", id });
export const flag = (id: string) => ask({ act: "report", id });
export const countAdd = (id: string) => ask({ act: "count", id }).catch(() => {});
