import { beforeEach, describe, expect, it, vi } from "vitest";
import { ceiling, check, GET, POST } from "../api/near";
import { SHARED } from "../src/config";
import { COOKIE, issue } from "../server/session";
const hex = "ab".repeat(80), A = "JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN";
const body = (o = {}) => ({ model: SHARED.model, messages: [{ role: "user", content: hex }], stream: true, max_tokens: 500, ...o });
let up: { url: string; auth: string | null; cookie: string | null }[] = [], answer: any;
beforeEach(() => {
  up = []; answer = { ok: true, open: true, agreed: true, used: 1 };
  Object.assign(process.env, { SESSION_SECRET: "x".repeat(40), SUPABASE_URL: "https://db.test", SUPABASE_PUBLISHABLE_KEY: "k", GHOST_DB_SECRET: "s", NEARAI_API_KEY: "SECRETKEY" });
  vi.stubGlobal("fetch", async (u: string, o: RequestInit) => { if (u.startsWith("https://db.test")) return Response.json(answer); const h = new Headers(o.headers); up.push({ url: u, auth: h.get("authorization"), cookie: h.get("cookie") }); return new Response("data: x\n\n", { headers: { "content-type": "text/event-stream", "x-account": "leak" } }); });
});
const req = (path: string, o: { b?: unknown; signed?: boolean; origin?: string; v?: string } = {}) => new Request(`https://g.test/api/near${path}`, { method: o.b ? "POST" : "GET", body: o.b ? JSON.stringify(o.b) : undefined, headers: { host: "g.test", origin: o.origin ?? "https://g.test", "content-type": "application/json", "x-encryption-version": o.v ?? "3", "x-client-pub-key": "aa", ...(o.signed === false ? {} : { cookie: `${COOKIE}=${issue(A)}` }) } });
const chat = (o: Parameters<typeof req>[1] = {}) => POST(req("/v1/chat/completions", { b: body(), ...o }));
describe("free private AI relay", () => {
  it("passes an encrypted chat on with the project's key and nothing of the visitor's", async () => {
    const r = await chat(); expect(r.status).toBe(200); expect(up).toEqual([{ url: "https://cloud-api.near.ai/v1/chat/completions", auth: "Bearer SECRETKEY", cookie: null }]); expect(r.headers.get("x-account")).toBeNull(); expect(await r.text()).toBe("data: x\n\n");
  });
  it("refuses readable text, other models, long answers and unknown options", () => {
    expect(check(body())).toBeNull();
    for (const o of [{ messages: [{ role: "user", content: "hello there" }] }, { model: "moonshot/kimi" }, { max_tokens: 99999 }, { max_tokens: undefined }, { n: 50 }, { messages: [] }, { messages: [{ role: "user", content: hex, name: "x" }] }]) expect(check(body(o))).toBeTruthy();
  });
  it("needs a signed-in wallet, this site and encryption", async () => {
    expect((await chat({ signed: false })).status).toBe(401); expect((await chat({ origin: "https://evil.test" })).status).toBe(403); expect((await chat({ v: "" })).status).toBe(400); expect(up).toEqual([]);
  });
  it("sends nothing once a limit is reached", async () => {
    for (const [why, code] of [["day", 429], ["month", 429], ["terms", 403]] as const) { answer = { ok: false, why }; expect((await chat()).status).toBe(code); }
    expect(up).toEqual([]);
  });
  it("only opens the paths verification needs", async () => {
    expect((await GET(req(`/v1/model/${encodeURIComponent(SHARED.model)}`))).status).toBe(200); expect((await GET(req(`/v1/attestation/report?model=${encodeURIComponent(SHARED.model)}&nonce=ab`))).status).toBe(200); expect((await GET(req("/v1/signature/chatcmpl-1?signing_algo=ed25519"))).status).toBe(200);
    for (const p of ["/v1/models", "/v1/organizations", "/v1/signature/..%2Fkeys", "/v1/../keys", "/v1/attestation/report?model=other"]) expect((await GET(req(p))).status, p).not.toBe(502);
    expect(up.map((x) => x.url).filter((x) => /organ|keys|models$|other/.test(x))).toEqual([]);
  });
  it("is off without a key, and hides upstream billing errors", async () => {
    delete process.env.NEARAI_API_KEY; expect(await (await GET(req(""))).json()).toEqual({ on: false }); expect((await chat()).status).toBe(503);
  });
  it("prices a request above its real cost", () => { expect(ceiling(8000, 2048)).toBe(Math.ceil(4000 * 0.08 + 1024)); });
});
