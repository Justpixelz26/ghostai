import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { PGlite } from "@electric-sql/pglite";
import { beforeAll, beforeEach, expect, it, vi } from "vitest";
const A = "JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN", B = "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263", CRON = "c".repeat(64);
const sent: { endpoint: string; body: string }[] = []; let pushStatus = 0;
vi.mock("web-push", () => ({ sendNotification: async (s: any, body: string) => { if (pushStatus) throw { statusCode: pushStatus }; sent.push({ endpoint: s.endpoint, body }); } }));
let pg: PGlite, chain: Record<string, { signature: string; blockTime: number; sol: number }[]> = {}, down = false;
const { GET, POST, clean } = await import("../api/watch"), run = (await import("../api/watch-run")).POST, { pushHost, vapid } = await import("../server/push");
beforeAll(async () => {
  Object.assign(process.env, { SESSION_SECRET: "s".repeat(40), GHOST_DB_SECRET: "db", SUPABASE_URL: "https://db.test", SUPABASE_PUBLISHABLE_KEY: "k", SOLANA_RPC_URL: "https://rpc.test" });
  pg = new PGlite();
  await pg.exec(`create role anon; create role authenticated; create schema ghostai; create schema vault; create schema extensions; create schema cron;
    create table vault.decrypted_secrets(name text, decrypted_secret text); create function vault.create_secret(a text, b text) returns void language sql as $$ insert into vault.decrypted_secrets values (b, '${CRON}') $$;
    create function extensions.gen_random_bytes(int) returns bytea language sql as $$ select '\\x00'::bytea $$; create function cron.schedule(text, text, text) returns void language sql as $$ select $$;`);
  await pg.exec(readFileSync("supabase/watch.sql", "utf8").replace("<SHA256>", createHash("sha256").update("db").digest("hex")));
  vi.stubGlobal("fetch", async (u: string, i: RequestInit) => {
    const b = JSON.parse(String(i.body));
    if (u.startsWith("https://db.test")) { const r = await pg.query<{ r: unknown }>("select public.ghostai_watch($1,$2,$3::jsonb) r", [b.p_secret, b.p_act, JSON.stringify(b.p_args)]); return Response.json(r.rows[0].r); }
    if (down) return new Response("{}", { status: 429 });
    if (b.method === "getSignaturesForAddress") { const [a, o] = b.params, l = chain[a] ?? [], k = l.findIndex((x) => x.signature === o.until); return Response.json({ result: (k < 0 ? l : l.slice(0, k)).slice(0, o.limit) }); }
    const [a, t] = Object.entries(chain).flatMap(([a, l]) => l.map((t) => [a, t] as const)).find(([, t]) => t.signature === b.params[0])!;
    return Response.json({ result: { meta: { preBalances: [10e9], postBalances: [(10 + t.sol) * 1e9], err: null }, transaction: { message: { accountKeys: [{ pubkey: a }] } } } });
  });
});
beforeEach(async () => { sent.length = 0; pushStatus = 0; down = false; chain = { [A]: [{ signature: "s1", blockTime: 1e9, sol: 1 }], [B]: [] }; await pg.exec("delete from ghostai.watches"); });
const ask = async (b: object, origin = "https://g.test") => { const r = await POST(new Request("https://g.test/api/watch", { method: "POST", headers: { origin, host: "g.test", "x-real-ip": "1.1.1.1" }, body: JSON.stringify(b) })); return { status: r.status, ...(await r.json()) }; };
const sub = { endpoint: "https://fcm.googleapis.com/fcm/send/abc", p256dh: "p".repeat(87), auth: "a".repeat(22) };
const start = (x: object = {}) => ask({ act: "start", name: "W", addresses: [A], minSol: 1, sub, ...x });
const tick = async (cron = CRON) => { await pg.exec("update ghostai.watches set next_at = now()"); const r = await run(new Request("https://g.test/api/watch-run", { method: "POST", headers: { authorization: `Bearer ${cron}` } })); return { status: r.status, ...(await r.json()) }; };
const at = () => Math.floor(Date.now() / 1000);

it("watches while the app is closed, alerts once, and hands the moves back", async () => {
  const w = await start(); expect(w.status).toBe(200); expect(sent[0].body).toContain("You can close GhostAi now");
  expect(await tick()).toMatchObject({ checked: 1, alerts: 0 }); // the first check only sets the starting point
  chain[A].unshift({ signature: "s3", blockTime: at(), sol: -5 }, { signature: "s2", blockTime: at(), sol: 0.2 });
  expect(await tick()).toMatchObject({ checked: 1, alerts: 1 }); expect(JSON.parse(sent[1].body).body).toBe("JUPy…DvCN spent 5 SOL");
  expect(await tick()).toMatchObject({ checked: 1, alerts: 0 });
  const r = await ask({ act: "read", id: w.id, token: w.token }); expect(r.events).toMatchObject([{ signature: "s3", sol: -5, address: A }]); expect(r.checked).toBeGreaterThan(1e9);
});
it("catches up after Solana was down", async () => {
  await start(); await tick(); chain[A].unshift({ signature: "s2", blockTime: at(), sol: 9 });
  down = true; expect(await tick()).toMatchObject({ checked: 1, alerts: 0 }); down = false; expect(await tick()).toMatchObject({ alerts: 1 });
});
it("only the token holder can read, change or stop it", async () => {
  const w = await start(), bad = { id: w.id, token: "x".repeat(32) };
  for (const act of ["read", "change", "stop"]) expect((await ask({ act, ...bad, addresses: [B], minSol: 0 })).ok).toBe(false);
  expect((await ask({ act: "change", id: w.id, token: w.token, name: "N", addresses: [B], minSol: 2 })).ok).toBe(true);
  expect((await pg.query("select name, addresses from ghostai.watches")).rows).toEqual([{ name: "N", addresses: [B] }]);
  await ask({ act: "stop", id: w.id, token: w.token }); expect((await pg.query("select 1 from ghostai.watches")).rows).toHaveLength(0);
});
it("refuses a wrong timer secret, other sites, and bad input", async () => {
  await start(); expect((await tick("d".repeat(64))).status).toBe(401); expect((await tick("")).status).toBe(401);
  expect((await ask({ act: "start" }, "https://evil.test")).status).toBe(403);
  for (const x of [{ addresses: [] }, { addresses: ["nope"] }, { minSol: -1 }, { minSol: "x" }, { sub: { ...sub, endpoint: "https://169.254.169.254/" } }, { sub: { ...sub, endpoint: "https://fcm.googleapis.com.evil.test/x" } }]) expect((await start(x)).status).toBe(400);
  expect(pushHost("https://web.push.apple.com/abc")).toBe(true); expect(clean({ addresses: [A, A], minSol: 0, name: "\u202e " })).toEqual({ name: "Ghost Watcher", addresses: [A], min_sol: 0 });
});
it("limits watches, and forgets a browser that is gone", async () => {
  for (let i = 0; i < 5; i++) expect((await start()).status).toBe(200); expect((await start()).status).toBe(429);
  await pg.exec("delete from ghostai.watches"); await start(); await tick(); chain[A].unshift({ signature: "s2", blockTime: at(), sol: 3 }); pushStatus = 410; await tick();
  expect((await pg.query("select 1 from ghostai.watches")).rows).toHaveLength(0);
  expect((await start()).status).toBe(502); expect((await pg.query("select 1 from ghostai.watches")).rows).toHaveLength(0);
});
it("says it is on only when storage works, with a stable key", async () => {
  expect(await (await GET()).json()).toEqual({ on: true, key: vapid().publicKey }); expect(Buffer.from(vapid().publicKey, "base64url")).toHaveLength(65);
  process.env.GHOST_DB_SECRET = "wrong"; expect(await (await GET()).json()).toEqual({ on: false }); process.env.GHOST_DB_SECRET = "db";
});
it("asks for the newest transaction type and is never blocked by an unknown one", async () => {
  const { moves } = await import("../server/chain"); const asked: any[] = [];
  const get = async (m: string, p: any[]) => { if (m === "getSignaturesForAddress") return [{ signature: "new", blockTime: 2 }, { signature: "odd", blockTime: 1 }]; asked.push(p[1]); if (p[0] === "odd") throw new Error("200 Transaction version (2) is not supported by the requesting client."); return { meta: { preBalances: [0], postBalances: [2e9], err: null }, transaction: { message: { accountKeys: [{ pubkey: A }] } } }; };
  expect(await moves(A, "old", 1, get as never)).toMatchObject({ seen: "new", found: [{ signature: "new", sol: 2 }] }); expect(asked[0].maxSupportedTransactionVersion).toBe(1);
});
