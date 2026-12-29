/** Everything that changes at launch lives here. One edit, one deploy. */
export const SITE = {
  name: "GhostAi",
  ticker: "GHOSTAI",
  tagline: "Private intelligence. Autonomous execution.",
  /** Token contract address. Leave empty until the token exists. */
  contractAddress: "",
  /** X handle without the @. Leave empty until the account exists. */
  xHandle: "",
  repo: "https://github.com/Justpixelz26/ghostai",
};

export const TREASURY = {
  /** Wallet that receives creator fees from Pump.fun. */
  feeWallet: "",
  /** Wallet that holds development funds. May be the same as feeWallet. */
  developmentWallet: "",
  program: "pumpfun" as const,
};

/** Money spent outside the chain (invoices, cards). Add an entry with a public receipt link where possible. */
export type Expense = { date: string; what: string; usd: number; receipt?: string };
export const EXPENSES: Expense[] = [];

/** Set a target only from a real quote or price list, and name the source. */
export type Target = { phase: number; what: string; usdPerMonth: number; source: string };
export const TARGETS: Target[] = [];

/** Recurring costs that are actually being paid by the project. */
export const ACTIVE_COSTS: { what: string; usdPerMonth: number }[] = [
  { what: "Website hosting (owner's existing Vercel plan, no added cost)", usdPerMonth: 0 },
  { what: "Sign-in table (owner's existing Supabase project, no added cost)", usdPerMonth: 0 },
];

export type Status = "Available" | "In development" | "Planned" | "Awaiting funding";
/** Free private AI paid for by the project. The server refuses anything outside these limits. */
export const SHARED = { model: "z-ai/glm-5.3-flash", name: "GLM 5.3 Flash", perDay: 20, maxTokens: 2048, terms: "2026-12-28" };

export const ROADMAP: { name: string; summary: string; status: Status; items: string[] }[] = [
  {
    name: "Genesis", status: "Available", summary: "The working product. It runs whether or not the token ever earns a fee.",
    items: ["Chat with open models inside your browser", "Ollama on your own computer", "Agents with permissions, memory and schedules", "IronClaw as a local agent runtime", "Encrypted storage on your device", "Optional agent wallets", "Solana research from free public data"],
  },
  {
    name: "Confidential", status: "Awaiting funding", summary: "Project-funded NEAR AI Cloud inference, so you would not need your own key.",
    items: ["Shared usage allowances with hard budget caps", "Larger models in confidential hardware", "Clearer verification screens"],
  },
  {
    name: "Autonomous", status: "Awaiting funding", summary: "Agents that keep working after you close the tab.",
    items: ["Hosted agent environments", "Background monitoring and schedules", "Encrypted hosted storage", "Notifications and reports"],
  },
  {
    name: "Intelligence", status: "Awaiting funding", summary: "Paid data for deeper Solana research.",
    items: ["Premium market and holder data", "Better wallet monitoring", "Research across many tokens at once"],
  },
  {
    name: "Network", status: "Awaiting funding", summary: "Agents and tools that people can share.",
    items: ["Agent directory", "Community templates", "Shared tools", "More confidential computing options"],
  },
];
