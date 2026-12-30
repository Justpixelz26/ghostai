/** Everything that changes at launch lives here. One edit, one deploy. */
export const SITE = {
  name: "GhostAi",
  ticker: "GHOSTAI",
  tagline: "Private intelligence. Autonomous execution.",
  /** Token contract address. Leave empty until the token exists. */
  contractAddress: "3grnCbDfd28hVc8jbcFGd8eEpEu7u7S8htKzhSXvpump",
  /** X handle without the @. Leave empty until the account exists. */
  xHandle: "GhostAIio",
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
  { what: "Database (owner's existing Supabase project, no added cost)", usdPerMonth: 0 },
  { what: "Free private AI on NEAR AI Cloud (paid by use, stops at $15 a month)", usdPerMonth: 0 },
];

export type Status = "Available" | "Partly available" | "Built, not switched on" | "In development" | "Planned" | "Awaiting funding";
/** Turn on once the storage in supabase/watch.sql is live. It only changes what the site says; the switch in the app checks the server itself. */
export const WATCHING = true;
/** Turn on once the storage in supabase/jobs.sql is live. Covers daily reports and the public directory. */
export const CLOSED_AI: boolean = true;
/** Free private AI paid for by the project. The server refuses anything outside these limits. */
export const SHARED = { model: "z-ai/glm-5.3-flash", name: "GLM 5.3 Flash", perDay: 20, maxTokens: 3072, terms: "2026-12-28" };

export const ROADMAP: { name: string; summary: string; status: Status; items: string[] }[] = [
  {
    name: "Genesis", status: "Available", summary: "The working product. It runs whether or not the token ever earns a fee.",
    items: ["Chat with open models inside your browser", "Ollama on your own computer", "Agents with permissions, memory and schedules", "IronClaw as a local agent runtime", "Encrypted storage on your device", "Optional agent wallets", "Solana research from free public data"],
  },
  {
    name: "Confidential", status: "Available", summary: "A smarter AI in sealed cloud hardware, paid for by the project. Your browser checks the hardware before it sends anything.",
    items: ["20 free messages a day after a wallet sign-in", "Encrypted on your device, so our server cannot read them", "Hard daily and monthly limits on what the project spends", "Your own NEAR key for more"],
  },
  {
    name: "Autonomous", status: CLOSED_AI ? "Available" : "Partly available", summary: !CLOSED_AI ? "Wallet watching carries on after you close the app and sends you an alert. Daily AI reports are built and not switched on yet." : "Agents keep working after you close the app. A Watcher sends alerts about wallets, and AI agents write you a report each day.",
    items: !CLOSED_AI ? ["Ready: wallet checks every 10 minutes", "Built: a daily AI report while the app is closed"] : ["Wallet checks every 10 minutes", "One daily AI report for each signed-in wallet", "Reports stored encrypted, so only your browser can open them"],
  },
  {
    name: "Intelligence", status: "Available", summary: "Creator checks, risk warnings and side-by-side token comparisons, all from free public data.",
    items: ["Who made a token and what else they made", "Holders, liquidity and risk warnings", "Compare up to 10 tokens at once"],
  },
  {
    name: "Network", status: CLOSED_AI ? "Available" : "Partly available", summary: !CLOSED_AI ? "Share any agent with a link. A public directory is built and not switched on yet." : "Share any agent with a link, or list it in a public directory for others to add.",
    items: !CLOSED_AI ? ["Ready: share an agent and add one from a link", "Built: public agent directory"] : ["Links that carry the whole agent", "A public directory with reporting", "Shared agents ask before each step"],
  },
  {
    name: "Next", status: "Planned", summary: "Not built yet: paid market data, sharing tools as well as agents, and sealed servers for background agents.",
    items: ["Paid market and holder data", "Shared tools", "Sealed servers for background agents"],
  },
];
