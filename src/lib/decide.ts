import { toolByName, validate, type Tool } from "./tools";
import type { Agent } from "./types";
export type Decision = { ok: true; tool: Tool; clean: Record<string, unknown>; ask: boolean } | { ok: false; why: string };
/** The rule every tool call must pass. Plain code: the model's words have no say in it. */
export function decide(agent: Pick<Agent, "tools" | "perms">, name: string, input: unknown): Decision {
  const tool = toolByName(name);
  if (!tool || !agent.tools.includes(tool.name)) return { ok: false, why: "This agent does not have that tool." };
  const perm = agent.perms[tool.cls];
  if (perm === "off") return { ok: false, why: "You turned this permission off for this agent." };
  try { return { ok: true, tool, clean: validate(tool, input), ask: perm !== "allow" }; } catch (e) { return { ok: false, why: (e as Error).message }; }
}
