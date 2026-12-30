import { SHARED } from "../src/config.js";
import { call } from "./session.js";
/** The second name is how the key was first saved in Vercel. Secrets there cannot be renamed. */
export const nearKey = () => process.env.NEARAI_API_KEY || process.env.MEARAI_API_KEY;
export const UP = "https://cloud-api.near.ai/v1/";
const PRICE = { in: 0.08, out: 0.5 }; // micro-dollars per token, near.ai/pricing, 28 Dec 2026
export const cost = (tokensIn: number, tokensOut: number) => Math.ceil(tokensIn * PRICE.in + tokensOut * PRICE.out);
const cap = () => Math.round((Number(process.env.NEAR_MONTHLY_CAP_USD) || 15) * 1e6);
export type Ledger = { ok: boolean; why?: string; agreed?: boolean; used?: number; open?: boolean };
export const ledger = (act: string, address: string, ip: string, micro = 0) => call("ghostai_near", { p_act: act, p_address: address, p_ip: ip, p_terms: SHARED.terms, p_cost: micro, p_day: SHARED.perDay, p_cap: cap() }) as Promise<Ledger>;
