import { getJson, getText } from "./net";
import { balance, change, explorer, isAddress, lastRpc, rpc, signatures } from "./solana";
import { settings } from "./inference";
import type { Agent, PermClass, Source } from "./types";
import { uid } from "./types";
import * as V from "./vault";

export type ToolResult = { text: string; data?: unknown; sources: Source[]; addresses?: string[] };
type Prop = { type: "string" | "number"; description: string; maxLength?: number; address?: boolean; min?: number; max?: number; many?: boolean };
export type Tool = { name: string; label: string; cls: PermClass; about: string; input: Record<string, Prop>; run: (i: any, ctx: { agent: Agent; runId: string; signal: AbortSignal }) => Promise<ToolResult> };
export const PERM_ABOUT: Record<PermClass, { name: string; about: string }> = {
  market: { name: "Market data", about: "Sends token addresses to DEX Screener." },
  chain: { name: "Solana data", about: "Sends addresses to a public Solana RPC, and token addresses to RugCheck." },
  web: { name: "Public web sources", about: "Sends search words to GitHub, Hacker News, DefiLlama and Wikipedia." },
  memory: { name: "Save to memory", about: "Writes notes into this agent's own memory." },
  transfer: { name: "Prepare transfers", about: "Drafts a SOL transfer for you to review. It can never sign or send." },
};
const src = (name: string, url: string): Source => ({ name, url, at: Date.now() });
const n = (x: number | null | undefined, d = 2) => (x == null || !isFinite(x) ? "unavailable" : x.toLocaleString("en-US", { maximumFractionDigits: d }));
const usd = (x: number | null | undefined) => (x == null ? "unavailable" : `$${x < 1 ? x.toPrecision(4) : n(x)}`);
const pct = (x: number | null | undefined) => (x == null ? "unavailable" : `${n(x)}%`);
export const short = (a: string) => `${a.slice(0, 4)}…${a.slice(-4)}`;

type Pair = { url: string; dexId: string; pairAddress: string; baseToken: { address: string; name: string; symbol: string }; quoteToken: { symbol: string }; priceUsd?: string; liquidity?: { usd?: number }; fdv?: number; marketCap?: number; volume?: { h24?: number; h1?: number }; priceChange?: { h1?: number; h24?: number }; txns?: { h24?: { buys: number; sells: number } }; pairCreatedAt?: number };
const safeName = (s: string) => s.replace(/[\n\r<>]/g, " ").slice(0, 60);

export async function mintInfo(address: string, signal?: AbortSignal) {
  const a = await rpc<{ value: { owner: string; data: { parsed?: { type: string; info: any } } } | null }>("getAccountInfo", [address, { encoding: "jsonParsed" }], signal);
  const p = a.value?.data?.parsed;
  if (!p || p.type !== "mint") throw new Error("That address is not a token on Solana.");
  return { program: a.value!.owner, ...p.info } as { program: string; mintAuthority: string | null; freezeAuthority: string | null; supply: string; decimals: number; extensions?: { extension: string; state: any }[] };
}

/** Largest holders with their share of supply, in percent. RugCheck first, because free Solana endpoints usually refuse this question. */
async function topHolders(address: string, supply: number, signal?: AbortSignal): Promise<{ via: string; top: { owner: string; address: string; pct: number }[] }> {
  if (!(await settings()).rpc) try {
    const t = AbortSignal.timeout(15_000), r = await fetch(`/api/holders?mint=${address}`, { credentials: "omit", signal: signal ? AbortSignal.any([signal, t]) : t });
    if (r.ok) return { via: "RugCheck", top: ((await r.json()) as { holders: { owner: string; account: string; pct: number }[] }).holders.map((h) => ({ owner: h.owner, address: h.account, pct: h.pct })) };
  } catch (e) { if (signal?.aborted) throw e; }
  const top = (await rpc<{ value: { address: string; uiAmount: number | null }[] }>("getTokenLargestAccounts", [address], signal)).value;
  const accs = await rpc<{ value: ({ data: { parsed?: { info: { owner: string } } } } | null)[] }>("getMultipleAccounts", [top.map((t) => t.address), { encoding: "jsonParsed" }], signal);
  return { via: "Solana RPC", top: top.map((t, i) => ({ owner: accs.value[i]?.data?.parsed?.info?.owner ?? "", address: t.address, pct: ((t.uiAmount ?? 0) / supply) * 100 })) };
}
export const TOOLS: Tool[] = [
  {
    name: "token_market", label: "Token market", cls: "market", about: "Price, liquidity, volume and age of a Solana token.", input: { address: { type: "string", description: "token address", address: true } },
    async run({ address }, { signal }) {
      const url = `https://api.dexscreener.com/token-pairs/v1/solana/${address}`;
      const pairs = (await getJson<Pair[]>(url, signal)).filter((p) => p.baseToken.address === address).sort((a, b) => (b.liquidity?.usd ?? 0) - (a.liquidity?.usd ?? 0));
      if (!pairs.length) return { text: "DEX Screener has no trading pair for this token.", data: { empty: true }, sources: [src("DEX Screener", `https://dexscreener.com/solana/${address}`)] };
      const p = pairs[0], liq = pairs.reduce((s, x) => s + (x.liquidity?.usd ?? 0), 0), vol = pairs.reduce((s, x) => s + (x.volume?.h24 ?? 0), 0);
      const age = p.pairCreatedAt ? (Date.now() - Math.min(...pairs.map((x) => x.pairCreatedAt ?? Infinity))) / 864e5 : null;
      const rows: [string, string][] = [
        ["Token", `${safeName(p.baseToken.name)} (${safeName(p.baseToken.symbol)})`], ["Price", usd(p.priceUsd ? +p.priceUsd : null)], ["Market cap", usd(p.marketCap)], ["Liquidity, all pools", usd(liq)],
        ["Volume, 24 hours", usd(vol)], ["Price change, 1 hour", pct(p.priceChange?.h1)], ["Price change, 24 hours", pct(p.priceChange?.h24)],
        ["Buys and sells, 24 hours", p.txns?.h24 ? `${n(p.txns.h24.buys)} and ${n(p.txns.h24.sells)}` : "unavailable"], ["Oldest pool", age == null ? "unavailable" : `${n(age, 1)} days`], ["Pools", `${pairs.length}`],
      ];
      return { text: rows.map((r) => r.join(": ")).join("\n"), data: { rows }, sources: [src("DEX Screener", p.url)] };
    },
  },
  {
    name: "token_safety", label: "Token safety check", cls: "chain", about: "Who can mint or freeze a token, special token rules, and how concentrated the largest holders are.", input: { address: { type: "string", description: "token address", address: true } },
    async run({ address }, { signal }) {
      const m = await mintInfo(address, signal);
      const supply = Number(m.supply) / 10 ** m.decimals;
      const rows: [string, string][] = [["Can create more tokens", m.mintAuthority ? `Yes, ${short(m.mintAuthority)} can` : "No"], ["Can freeze holders", m.freezeAuthority ? `Yes, ${short(m.freezeAuthority)} can` : "No"], ["Supply", n(supply, 0)]];
      const flags: string[] = [];
      if (m.mintAuthority) flags.push("More tokens can still be created.");
      if (m.freezeAuthority) flags.push("Holder accounts can be frozen.");
      const ext = m.extensions ?? [];
      const has = (e: string) => ext.find((x) => x.extension === e);
      const pd = has("permanentDelegate")?.state?.delegate; if (pd) { flags.push("A permanent delegate can move or burn anyone's tokens."); rows.push(["Permanent delegate", short(pd)]); }
      const fee = has("transferFeeConfig")?.state; const bps = fee?.newerTransferFee?.transferFeeBasisPoints; if (fee) { rows.push(["Transfer fee", `${(bps ?? 0) / 100}%`]); if (bps > 0) flags.push(`Every transfer pays a ${bps / 100}% fee.`); }
      const hook = has("transferHook")?.state?.programId; if (hook) { flags.push("Transfers run an extra program that could block them."); rows.push(["Transfer hook", short(hook)]); }
      if (has("defaultAccountState")?.state?.accountState === "frozen") flags.push("New holder accounts start frozen.");
      if (has("nonTransferable")) flags.push("This token cannot be transferred.");
      let via = "";
      try {
        const got = await topHolders(address, supply, signal);
        const top = got.top; via = got.via;
        const owners = top.map((t) => t.owner);
        const uniq = [...new Set(owners.filter(Boolean))];
        const kinds = await rpc<{ value: ({ owner: string } | null)[] }>("getMultipleAccounts", [uniq, { encoding: "base64", dataSlice: { offset: 0, length: 0 } }], signal);
        // A holder whose own account belongs to a program is usually a pool or curve, not a person.
        const isProgram = new Map(uniq.map((o, i) => [o, !!kinds.value[i] && kinds.value[i]!.owner !== "11111111111111111111111111111111"]));
        const by = new Map<string, number>();
        top.forEach((t, i) => by.set(owners[i] || t.address, (by.get(owners[i] || t.address) ?? 0) + t.pct));
        const list = [...by].sort((a, b) => b[1] - a[1]).map(([o, a]) => ({ o, share: a, pool: isProgram.get(o) ?? false }));
        const people = list.filter((x) => !x.pool);
        const ten = people.slice(0, 10).reduce((s, x) => s + x.share, 0);
        rows.push(["Largest wallet", people[0] ? `${n(people[0].share)}% held by ${short(people[0].o)}` : "unavailable"], ["Ten largest wallets", `${n(ten)}%`]);
        const pooled = list.filter((x) => x.pool).reduce((s, x) => s + x.share, 0);
        if (pooled > 0) rows.push(["Held by programs in the top 20", `${n(pooled)}% (usually pools or curves)`]);
        if ((people[0]?.share ?? 0) > 10) flags.push(`One wallet holds ${n(people[0].share)}% of supply.`);
        if (ten > 35) flags.push(`Ten wallets hold ${n(ten)}% of supply.`);
      } catch { rows.push(["Holder concentration", "unavailable, no source answered"]); }
      const mk = src(`Solana RPC (${lastRpc()})`, explorer("token", address)), more = via === "RugCheck" ? [src("RugCheck", `https://rugcheck.xyz/tokens/${address}`)] : [];
      return { text: [...rows.map((r) => r.join(": ")), flags.length ? `Risk signals found: ${flags.join(" ")}` : "No risk signals found in these checks. That does not mean the token is safe."].join("\n"), data: { rows, flags }, sources: [mk, ...more] };
    },
  },
  {
    name: "token_origin", label: "Creator and warnings", cls: "chain", about: "Who created a token, how many others they made, locked liquidity, and RugCheck's warnings.", input: { address: { type: "string", description: "token address", address: true } },
    async run({ address }, { signal }) {
      const r = await fetch(`/api/token?mint=${address}`, { credentials: "omit", signal: AbortSignal.any([signal, AbortSignal.timeout(25_000)]) });
      const d = await r.json().catch(() => ({ error: "RugCheck did not answer." }));
      if (!r.ok) throw new Error(d.error);
      const rows: [string, string][] = [["Created by", d.creator ? short(d.creator) : "unavailable"], ["Other tokens by the creator", d.made == null ? "unavailable" : n(d.made)], ["Holders", n(d.holders, 0)], ["Launched on", d.launchpad ?? "unavailable"], ["Liquidity locked, main pool", d.locked == null ? "does not apply or unavailable" : pct(d.locked)], ["Name and image can be changed", d.changeable == null ? "unavailable" : d.changeable ? "Yes" : "No"]];
      const flags: string[] = d.risks.map((x: { name: string; about: string }) => (x.about ? `${x.name}: ${x.about}.`.replace(/\.\.$/, ".") : `${x.name}.`));
      if (d.rugged) flags.unshift("RugCheck marks this token as rugged.");
      if (d.insiders > 0) flags.push(`RugCheck found ${n(d.insiders)} wallets that look connected to each other.`);
      return { text: [...rows.map((x) => x.join(": ")), flags.length ? `Risk signals found: ${flags.join(" ")}` : "RugCheck lists no warnings. That does not mean the token is safe."].join("\n"), data: { rows, flags }, sources: [src("RugCheck", `https://rugcheck.xyz/tokens/${address}`)], addresses: d.creator ? [d.creator] : [] };
    },
  },
  {
    name: "token_compare", label: "Compare tokens", cls: "market", about: "Price, liquidity, volume and market cap of several tokens side by side.", input: { addresses: { type: "string", description: "2 to 10 token addresses", many: true } },
    async run({ addresses }: { addresses: string[] }, { signal }) {
      const best = new Map<string, Pair>();
      for (const p of await getJson<Pair[]>(`https://api.dexscreener.com/tokens/v1/solana/${addresses.join(",")}`, signal)) if (addresses.includes(p.baseToken.address)) { const o = best.get(p.baseToken.address); if (!o || (p.liquidity?.usd ?? 0) > (o.liquidity?.usd ?? 0)) best.set(p.baseToken.address, p); }
      const rows = addresses.map((a): [string, string] => { const p = best.get(a); return p ? [`${safeName(p.baseToken.symbol)} ${short(a)}`, `${usd(p.priceUsd ? +p.priceUsd : null)}, ${pct(p.priceChange?.h24)} today, market cap ${usd(p.marketCap)}, main pool ${usd(p.liquidity?.usd)}, volume ${usd(p.volume?.h24)}`] : [short(a), "no trading pair found"]; });
      return { text: rows.map((r) => r.join(": ")).join("\n"), data: { rows }, sources: [...best.values()].slice(0, 5).map((p) => src(`DEX Screener: ${safeName(p.baseToken.symbol)}`, p.url)) };
    },
  },
  {
    name: "find_tokens", label: "Find tokens", cls: "market", about: "Search Solana tokens by name or ticker.", input: { query: { type: "string", description: "name or ticker", maxLength: 60 } },
    async run({ query }, { signal }) {
      const url = `https://api.dexscreener.com/latest/dex/search?q=${encodeURIComponent(query)}`;
      const seen = new Map<string, Pair>();
      for (const p of (await getJson<{ pairs: (Pair & { chainId: string })[] | null }>(url, signal)).pairs ?? []) if (p.chainId === "solana") { const o = seen.get(p.baseToken.address); if (!o || (p.liquidity?.usd ?? 0) > (o.liquidity?.usd ?? 0)) seen.set(p.baseToken.address, p); }
      const top = [...seen.values()].sort((a, b) => (b.liquidity?.usd ?? 0) - (a.liquidity?.usd ?? 0)).slice(0, 6);
      return { text: top.length ? top.map((p) => `${safeName(p.baseToken.name)} (${safeName(p.baseToken.symbol)}), address ${p.baseToken.address}, liquidity ${usd(p.liquidity?.usd)}, market cap ${usd(p.marketCap)}`).join("\n") + "\nSeveral tokens can share a name. Check the address." : "No Solana tokens matched.", data: { rows: top.map((p) => [`${safeName(p.baseToken.symbol)} ${short(p.baseToken.address)}`, `${usd(p.liquidity?.usd)} liquidity`]) }, sources: [src("DEX Screener", `https://dexscreener.com/search?q=${encodeURIComponent(query)}`)], addresses: top.map((p) => p.baseToken.address) };
    },
  },
  {
    name: "wallet_overview", label: "Wallet overview", cls: "chain", about: "SOL balance, token count and last activity of a public wallet.", input: { address: { type: "string", description: "wallet address", address: true } },
    async run({ address }, { signal }) {
      const [sol, sigs] = await Promise.all([balance(address, signal), signatures(address, 25, undefined, signal)]);
      let toks = "unavailable";
      try {
        let c = 0;
        for (const p of ["TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA", "TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb"]) c += (await rpc<{ value: { account: { data: { parsed: { info: { tokenAmount: { uiAmount: number } } } } } }[] }>("getTokenAccountsByOwner", [address, { programId: p }, { encoding: "jsonParsed" }], signal)).value.filter((v) => v.account.data.parsed.info.tokenAmount.uiAmount > 0).length;
        toks = `${c}`;
      } catch { /* shown as unavailable */ }
      const t = sigs[0]?.blockTime;
      const span = sigs.length > 1 && sigs.at(-1)!.blockTime && t ? (t - sigs.at(-1)!.blockTime!) / 3600 : null;
      const rows: [string, string][] = [["SOL balance", n(sol, 4)], ["Tokens held", toks], ["Last transaction", t ? new Date(t * 1000).toISOString().replace("T", " ").slice(0, 16) + " UTC" : "none found"], ["Pace", span ? `${sigs.length} transactions in ${n(span, 1)} hours` : "unavailable"], ["Failed, of those", `${sigs.filter((s) => s.err).length}`]];
      return { text: rows.map((r) => r.join(": ")).join("\n"), data: { rows }, sources: [src(`Solana RPC (${lastRpc()})`, explorer("account", address))] };
    },
  },
  {
    name: "wallet_activity", label: "Wallet activity", cls: "chain", about: "What changed in a wallet's latest transactions.", input: { address: { type: "string", description: "wallet address", address: true } },
    async run({ address }, { signal }) {
      const sigs = await signatures(address, 6, undefined, signal);
      const rows: [string, string][] = [];
      for (const s of sigs) {
        const c = await change(s.signature, address, signal);
        const when = s.blockTime ? new Date(s.blockTime * 1000).toISOString().slice(5, 16).replace("T", " ") : "unknown time";
        rows.push([when, c ? `${c.failed ? "Failed. " : ""}${c.sol >= 0 ? "+" : ""}${n(c.sol, 4)} SOL${c.tokens.slice(0, 2).map((t) => `, ${t.amount > 0 ? "+" : ""}${n(t.amount)} of ${short(t.mint)}`).join("")}` : "details unavailable"]);
      }
      return { text: rows.map((r) => r.join(": ")).join("\n") || "No transactions found.", data: { rows }, sources: [src(`Solana RPC (${lastRpc()})`, explorer("account", address))] };
    },
  },
  {
    name: "find_code", label: "Find code projects", cls: "web", about: "Search public GitHub repositories.", input: { query: { type: "string", description: "search words", maxLength: 80 } },
    async run({ query }, { signal }) {
      const r = await getJson<{ items: { full_name: string; description: string | null; stargazers_count: number; pushed_at: string; html_url: string; license: { spdx_id: string } | null }[] }>(`https://api.github.com/search/repositories?q=${encodeURIComponent(query)}&per_page=5`, signal);
      return { text: r.items.map((i) => `${i.full_name}: ${safeText(i.description)} Stars ${i.stargazers_count}, last push ${i.pushed_at.slice(0, 10)}, license ${i.license?.spdx_id ?? "none listed"}`).join("\n") || "No repositories matched.", data: { rows: r.items.map((i) => [i.full_name, `${n(i.stargazers_count)} stars, pushed ${i.pushed_at.slice(0, 10)}`]) }, sources: r.items.slice(0, 5).map((i) => src(i.full_name, i.html_url)) };
    },
  },
  {
    name: "read_project", label: "Read a project's README", cls: "web", about: "Read the README of a public GitHub repository.", input: { repo: { type: "string", description: "owner/name", maxLength: 100 } },
    async run({ repo }, { signal }) {
      const m = /^([\w.-]{1,39})\/([\w.-]{1,100})$/.exec(repo.trim());
      if (!m || repo.includes("..")) throw new Error("Give the repository as owner/name.");
      for (const f of ["README.md", "readme.md", "README.MD"]) {
        try { const t = await getText(`https://raw.githubusercontent.com/${m[1]}/${m[2]}/HEAD/${f}`, signal, 60_000); return { text: t.replace(/<[^>]+>|!\[[^\]]*\]\([^)]*\)/g, "").replace(/\n{3,}/g, "\n\n").slice(0, 5000), sources: [src(`${m[1]}/${m[2]} README`, `https://github.com/${m[1]}/${m[2]}`)] }; } catch (e) { if (signal.aborted) throw e; }
      }
      throw new Error("No README was found for that repository.");
    },
  },
  {
    name: "search_discussion", label: "Search discussion", cls: "web", about: "Search Hacker News stories.", input: { query: { type: "string", description: "search words", maxLength: 80 } },
    async run({ query }, { signal }) {
      const r = await getJson<{ hits: { title: string; url: string | null; points: number; num_comments: number; created_at: string; objectID: string }[] }>(`https://hn.algolia.com/api/v1/search?tags=story&hitsPerPage=6&query=${encodeURIComponent(query)}`, signal);
      return { text: r.hits.map((h) => `${h.created_at.slice(0, 10)}: ${safeText(h.title)} (${h.points} points, ${h.num_comments} comments)`).join("\n") || "No stories matched.", data: { rows: r.hits.map((h) => [h.created_at.slice(0, 10), safeText(h.title)]) }, sources: r.hits.slice(0, 5).map((h) => src(safeText(h.title), `https://news.ycombinator.com/item?id=${h.objectID}`)) };
    },
  },
  {
    name: "protocol_tvl", label: "Protocol value locked", cls: "web", about: "Total value locked in a DeFi protocol, from DefiLlama.", input: { slug: { type: "string", description: "protocol name in lower case with dashes, such as jito or marinade", maxLength: 50 } },
    async run({ slug }, { signal }) {
      const s = slug.toLowerCase().trim().replace(/\s+/g, "-").replace(/[^a-z0-9.-]/g, "");
      const v = Number(await getText(`https://api.llama.fi/tvl/${s}`, signal, 200));
      if (!isFinite(v)) throw new Error("DefiLlama does not know that protocol name.");
      return { text: `${s}: ${usd(v)} locked`, data: { rows: [[s, usd(v)]] }, sources: [src("DefiLlama", `https://defillama.com/protocol/${s}`)] };
    },
  },
  {
    name: "look_up", label: "Look up a term", cls: "web", about: "Short background on a topic from Wikipedia.", input: { topic: { type: "string", description: "topic", maxLength: 80 } },
    async run({ topic }, { signal }) {
      const r = await getJson<{ query?: { pages: Record<string, { title: string; extract?: string }> } }>(`https://en.wikipedia.org/w/api.php?action=query&format=json&origin=*&generator=search&gsrlimit=2&gsrsearch=${encodeURIComponent(topic)}&prop=extracts&exintro=1&explaintext=1&exchars=900`, signal);
      const p = Object.values(r.query?.pages ?? {});
      return { text: p.map((x) => `${x.title}: ${x.extract}`).join("\n\n") || "Nothing was found.", sources: p.map((x) => src(`Wikipedia: ${x.title}`, `https://en.wikipedia.org/wiki/${encodeURIComponent(x.title.replace(/ /g, "_"))}`)) };
    },
  },
  {
    name: "remember", label: "Save a note", cls: "memory", about: "Save one useful fact to this agent's memory for later runs.", input: { note: { type: "string", description: "one short fact", maxLength: 300 } },
    async run({ note }, { agent }) { await V.put("memories", { id: uid(), agentId: agent.id, text: note, from: "agent", at: Date.now() }); return { text: "Saved.", sources: [] }; },
  },
  {
    name: "prepare_transfer", label: "Prepare a transfer", cls: "transfer", about: "Draft a SOL transfer for the user to review. Nothing is sent.", input: { to: { type: "string", description: "receiving wallet address", address: true }, sol: { type: "number", description: "amount of SOL", min: 0.000001, max: 1000 }, note: { type: "string", description: "why", maxLength: 140 } },
    async run({ to, sol, note }, { agent }) { await V.put("drafts", { id: uid(), agentId: agent.id, to, sol, note, status: "waiting", at: Date.now() }); return { text: `Draft saved: ${sol} SOL to ${to}. The user must review and sign it.`, sources: [] }; },
  },
];
const safeText = (s: string | null) => (s ?? "").replace(/[\n\r<>]/g, " ").slice(0, 160);
export const toolByName = (x: string) => TOOLS.find((t) => t.name === x);

/** Checks a model's request against the tool's rules. Anything unexpected is refused. */
export function validate(t: Tool, input: unknown): Record<string, unknown> {
  if (!input || typeof input !== "object" || Array.isArray(input)) throw new Error("The input was not in the right shape.");
  const o = input as Record<string, unknown>, out: Record<string, unknown> = {};
  for (const k of Object.keys(o)) if (!(k in t.input)) throw new Error(`Unexpected input "${k.slice(0, 40)}".`);
  for (const [k, p] of Object.entries(t.input)) {
    const v = o[k];
    if (p.many) {
      const l = [...new Set(Array.isArray(v) ? v : typeof v === "string" ? v.split(/[\s,]+/) : [])].map((x) => String(x).trim()).filter(Boolean);
      if (l.length < 2 || l.length > 10) throw new Error(`"${k}" needs 2 to 10 addresses.`);
      if (!l.every(isAddress)) throw new Error(`"${k}" has something that is not a Solana address.`);
      out[k] = l; continue;
    }
    if (p.type === "number") { const x = Number(v); if (!isFinite(x) || x < (p.min ?? -Infinity) || x > (p.max ?? Infinity)) throw new Error(`"${k}" is out of range.`); out[k] = x; continue; }
    if (typeof v !== "string" || !v.trim()) throw new Error(`"${k}" is missing.`);
    if (p.address && !isAddress(v.trim())) throw new Error(`"${k}" is not a valid Solana address.`);
    out[k] = v.trim().slice(0, p.maxLength ?? 200);
  }
  return out;
}
export function toolSchema(t: Tool, known: string[]) {
  return { type: "object", additionalProperties: false, required: Object.keys(t.input), properties: Object.fromEntries(Object.entries(t.input).map(([k, p]) => [k, p.many ? { type: "array", minItems: 2, maxItems: 10, items: { type: "string", enum: known } } : p.address ? { type: "string", enum: known } : { type: p.type }])) };
}
