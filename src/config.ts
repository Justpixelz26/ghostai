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

export type Status = "Available" | "Partly available" | "Built, not switched on" | "In development" | "Planned" | "Awaiting funding";
/** Turn on once the storage in supabase/watch.sql is live. It only changes what the site says; the switch in the app checks the server itself. */
export const WATCHING = false;
/** Free private AI paid for by the project. The server refuses anything outside these limits. */
export const SHARED = { model: "z-ai/glm-5.3-flash", name: "GLM 5.3 Flash", perDay: 20, maxTokens: 2048, terms: "2026-12-28" };

export const ROADMAP: { name: string; summary: string; status: Status; items: string[] }[] = [
  {
    name: "Genesis", status: "Available", summary: "The working product. It runs whether or not the token ever earns a fee.",
    items: ["Chat with open models inside your browser", "Ollama on your own computer", "Agents with permissions, memory and schedules", "IronClaw as a local agent runtime", "Encrypted storage on your device", "Optional agent wallets", "Solana research from free public data"],
  },
  {
    name: "Confidential", status: "Built, not switched on", summary: "Free private AI in sealed cloud hardware, paid for by the project. Until then it works with your own NEAR key.",
    items: ["Shared usage allowances with hard budget caps", "Larger models in confidential hardware", "Clearer verification screens"],
  },
  {
    name: "Autonomous", status: WATCHING ? "Partly available" : "Built, not switched on", summary: "Wallet watching carries on after you close the app and sends you an alert. Agents that think while it is closed are still to come.",
    items: [WATCHING ? "Ready: background wallet watching with alerts" : "Built: background wallet watching with alerts", "Still to come: sealed servers for AI agents", "Still to come: encrypted hosted storage"],
  },
  {
    name: "Intelligence", status: "Partly available", summary: "Creator checks, risk warnings and side-by-side token comparisons, all from free data. Paid data comes later.",
    items: ["Ready: who made a token and what else they made", "Ready: compare up to 10 tokens at once", "Still to come: paid market and holder data"],
  },
  {
    name: "Network", status: "Partly available", summary: "Share any agent with a link. A public directory comes later.",
    items: ["Ready: share an agent and add one from a link", "Still to come: public agent directory", "Still to come: shared tools"],
  },
];
