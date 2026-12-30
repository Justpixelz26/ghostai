export type Mode = "local" | "ollama" | "near" | "ironclaw";
export type ModelRef = { mode: Mode; model: string };
/** What actually processed a message. Set from the result, never from the setting. */
export type Processing =
  | { kind: "local" }
  | { kind: "runtime" }
  | { kind: "verified"; at: number; signature?: string }
  | { kind: "external"; why: string };
export type Msg = { id: string; role: "user" | "assistant"; text: string; at: number; by?: ModelRef; processing?: Processing; stopped?: boolean; error?: string; tps?: number };
export type Params = { temperature: number; topP: number; maxTokens: number };
export type Conversation = { id: string; title: string; system: string; ref: ModelRef; params: Params; messages: Msg[]; created: number; updated: number };

export type Perm = "allow" | "ask" | "off";
export type PermClass = "market" | "chain" | "web" | "memory" | "transfer";
export type Agent = {
  id: string; name: string; template?: string; instructions: string; objective: string; ref: ModelRef;
  tools: string[]; perms: Record<PermClass, Perm>;
  memory: { enabled: boolean; keepDays: number };
  schedule: { everyMinutes: number } | null; nextRun?: number;
  limits: { steps: number; minutes: number; runsPerDay: number };
  paused: boolean; owner?: string; walletId?: string; created: number;
  watch?: { addresses: string[]; minSol: number };
  /** Set while the server keeps watching after the app closes. The token is the only way to change or stop it. */
  hosted?: { id: string; token: string };
  /** Set while the server writes a daily report after the app closes. Only `key` can open those reports, and it never leaves this browser. */
  job?: { id: string; token: string; key: JsonWebKey; goal: string };
};
export type Memory = { id: string; agentId: string; text: string; from: "agent" | "you"; at: number; pinned?: boolean };
export type Source = { name: string; url: string; at: number };
export type Step =
  | { kind: "tool"; tool: string; input: unknown; status: "running" | "ok" | "error" | "denied" | "waiting"; output?: string; data?: unknown; sources?: Source[]; at: number }
  | { kind: "note"; text: string; at: number };
export type Run = {
  id: string; agentId: string; goal: string; trigger: "you" | "schedule"; status: "running" | "waiting" | "paused" | "done" | "failed" | "cancelled";
  steps: Step[]; answer: string; processing?: Processing; ref: ModelRef; started: number; ended?: number; error?: string;
};
export type AgentWallet = { id: string; agentId: string; address: string; seed: string; backedUp: boolean; created: number };
export type Draft = { id: string; agentId: string; to: string; sol: number; note: string; status: "waiting" | "sent" | "rejected"; signature?: string; at: number };
export type WatchEvent = { id: string; agentId: string; address: string; signature: string; solChange: number; at: number; seen: boolean; failed: boolean };
export type Settings = { id: "main"; near?: { key: string }; ollama: { url: string }; ironclaw?: { url: string; token: string }; rpc: string; name: string; notify: boolean };
export const uid = () => crypto.randomUUID();
