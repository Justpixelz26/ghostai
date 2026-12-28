import { uid, type Agent, type ModelRef } from "./types";
type T = { key: string; name: string; about: string; instructions: string; objective: string; tools: string[]; example: string };
export const TEMPLATES: T[] = [
  { key: "analyst", name: "Ghost Analyst", about: "Reads a token's market, liquidity and holders, then writes a short report.", instructions: "You research Solana tokens. Check the market first, then the safety of the token. Explain numbers in plain words.", objective: "Write a clear research report on the token you are given.", tools: ["token_market", "token_safety", "find_tokens", "remember"], example: "Paste a token address, or ask about a name" },
  { key: "watcher", name: "Ghost Watcher", about: "Checks wallets on a schedule and reports large moves. Works without a model.", instructions: "You watch public wallets and report what changed since the last check.", objective: "Report new activity in the watched wallets.", tools: ["wallet_overview", "wallet_activity", "token_market", "remember"], example: "Check my watched wallets now" },
  { key: "researcher", name: "Ghost Researcher", about: "Compares projects using code, documentation and public discussion.", instructions: "You research crypto projects and technologies. Prefer documentation and code over opinions. Name the source of each claim.", objective: "Summarize what public sources say about the topic you are given.", tools: ["find_code", "read_project", "search_discussion", "protocol_tvl", "look_up", "remember"], example: "Compare the main Solana validator clients" },
  { key: "sentinel", name: "Ghost Sentinel", about: "Checks who can create, freeze or concentrate a token, and explains each risk.", instructions: "You review token and wallet risk on Solana. List each risk signal, what it means, and what you could not check. A clean result is not proof of safety.", objective: "Explain the risk signals of the token or wallet you are given.", tools: ["token_safety", "token_market", "wallet_overview", "wallet_activity", "remember"], example: "Paste a token address to check" },
];
export function newAgent(t: T | null, ref: ModelRef, owner?: string): Agent {
  return {
    id: uid(), name: t?.name ?? "", template: t?.key, instructions: t?.instructions ?? "", objective: t?.objective ?? "", ref, tools: t?.tools ?? ["token_market", "token_safety"],
    perms: { market: "allow", chain: "allow", web: "allow", memory: "allow", transfer: "off" }, memory: { enabled: true, keepDays: 90 }, schedule: null,
    limits: { steps: 6, minutes: 10, runsPerDay: 100 }, paused: false, owner, created: Date.now(), ...(t?.key === "watcher" ? { watch: { addresses: [], minSol: 1 } } : {}),
  };
}
export const exampleFor = (a: Agent) => TEMPLATES.find((t) => t.key === a.template)?.example ?? "What should this agent do?";
