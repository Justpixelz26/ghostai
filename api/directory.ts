import { call, ipHash, json, read, sameSite } from "../server/session.js";
/** The public list of shared agents. Anyone can look. Publishing and reporting need a wallet sign-in. */
const db = (act: string, args: Record<string, unknown> = {}) => call("ghostai_directory", { p_act: act, p_args: args }) as Promise<{ ok: boolean; why?: string; id?: string; agents?: unknown[] }>;
const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
const LINK = /https?:|www\.|\bt\.me\b|discord\.gg|\b[a-z0-9-]{2,}\.(com|io|xyz|net|org|app|fun|gg|me|co|dev|site|online|ru|link|top|finance|ai)\b/i, ADDRESS = /[1-9A-HJ-NP-Za-km-z]{32,}/;
const WORDS = /seed phrase|private key|recovery phrase|secret phrase|connect your wallet|airdrop|official ?ghostai|by ghostai/i;
const text = (x: unknown, max: number) => (typeof x === "string" && x.length <= max ? x.replace(/[\u0000-\u0008\u000b-\u001f\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g, "").trim() : "");
/** Rebuilds the card from checked parts, so nothing unexpected is stored. Links, addresses and scam wording are refused. */
export function card(b: any): { name: string; about: string; card: string } | string {
  let c: any; try { c = JSON.parse(Buffer.from(String(b?.card ?? "").slice(0, 24_000), "base64url").toString("utf8")); } catch { return "The agent was not readable."; }
  const name = text(c?.n, 50).replace(/\n/g, " "), about = text(b.about, 160).replace(/\n/g, " "), i = text(c?.i, 3000), o = text(c?.o, 800);
  if (c?.v !== 1 || !name) return "Give the agent a name first.";
  if (!about) return "Write one sentence about what it does.";
  if (!i) return "Give the agent instructions first.";
  if ([name, about, i, o].some((t) => LINK.test(t) || ADDRESS.test(t))) return "Public agents cannot contain links or wallet addresses. Take them out and try again.";
  if ([name, about, i, o].some((t) => WORDS.test(t))) return "That wording is not allowed in the public directory, because scams use it.";
  const tools = (Array.isArray(c.t) ? c.t : []).filter((t: unknown) => typeof t === "string" && /^[a-z_]{3,30}$/.test(t)).slice(0, 20), l = (Array.isArray(c.l) ? c.l : []).slice(0, 3).map((x: unknown) => (typeof x === "number" && isFinite(x) ? x : 6));
  return { name, about, card: Buffer.from(JSON.stringify({ v: 1, n: name, i, o, t: tools, ...(typeof c.k === "string" && /^[a-z]{3,20}$/.test(c.k) ? { k: c.k } : {}), l })).toString("base64url") };
}
export async function GET(r: Request) { try { let address = ""; try { address = read(r.headers.get("cookie")) ?? ""; } catch { /* signed out */ } return json({ on: true, agents: (await db("list", { address })).agents ?? [] }); } catch { return json({ on: false, agents: [] }); } }
export async function POST(r: Request) {
  if (!sameSite(r)) return json({ error: "Wrong site." }, 403);
  const raw = await r.text();
  let b: any; try { b = raw.length < 26_000 ? JSON.parse(raw) : null; } catch { b = null; }
  try {
    const address = read(r.headers.get("cookie"));
    if (b?.act === "add") {
      if (!address) return json({ error: "Sign in with your wallet first." }, 401);
      const c = card(b); if (typeof c === "string") return json({ error: c }, 400);
      const a = await db("add", { address, ...c });
      return a.ok ? json({ id: a.id }) : json({ error: a.why === "many" ? "You already have 5 agents in the directory. Remove one first." : a.why === "name" ? "An agent with that name is already listed. Rename yours." : "The directory is full right now." }, 429);
    }
    if (typeof b?.id !== "string" || !UUID.test(b.id)) return json({ error: "Not found." }, 404);
    if (b.act === "count") return json(await db("mark_add", { id: b.id, who: address ?? `ip:${ipHash(r.headers.get("x-real-ip") ?? "")}` }));
    if (!address) return json({ error: "Sign in with your wallet first." }, 401);
    if (b.act === "report") return json(await db("mark_report", { id: b.id, who: address }));
    if (b.act === "remove") return json(await db("remove", { id: b.id, address }));
    return json({ error: "Not found." }, 404);
  } catch (e) { console.error("directory", (e as Error).message); return json({ error: "The directory is unavailable right now. Try again in a minute." }, 503); }
}
