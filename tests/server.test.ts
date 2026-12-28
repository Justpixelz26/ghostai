import { beforeEach, describe, expect, it, vi } from "vitest";
import { ed25519 } from "@noble/curves/ed25519.js";
import { base58 } from "@scure/base";
import { POST as nonce } from "../api/auth/nonce";
import { POST as verify } from "../api/auth/verify";
import { DELETE, GET } from "../api/auth/session";
import { classify, creatorFees, merge, PUMP, PUMP_AMM, total, type RawTx } from "../server/fees";
import { issue, read } from "../server/session";

const rows = new Map<string, { address: string; message: string; exp: number }>();
beforeEach(() => {
  rows.clear();
  Object.assign(process.env, { SESSION_SECRET: "x".repeat(40), SUPABASE_URL: "https://db.test", SUPABASE_PUBLISHABLE_KEY: "k", GHOST_DB_SECRET: "s" });
  vi.stubGlobal("fetch", async (u: string, o: RequestInit) => {
    const b = JSON.parse(String(o.body));
    if (u.endsWith("ghostai_issue_nonce")) { rows.set(b.p_nonce, { address: b.p_address, message: b.p_message, exp: Date.now() + 3e5 }); return Response.json(true); }
    const r = rows.get(b.p_nonce); if (!r || r.address !== b.p_address || r.exp < Date.now()) return Response.json(null);
    rows.delete(b.p_nonce); return Response.json(r.message);
  });
});
const req = (body: object, origin = "https://ghost.test") => new Request("https://ghost.test/api", { method: "POST", headers: { origin, host: "ghost.test", "content-type": "application/json" }, body: JSON.stringify(body) });
const sk = ed25519.utils.randomSecretKey(), address = base58.encode(ed25519.getPublicKey(sk));
const sign = (m: string, k = sk) => base58.encode(ed25519.sign(new TextEncoder().encode(m), k));
const challenge = async () => (await (await nonce(req({ address }))).json()) as { nonce: string; message: string };

describe("wallet sign-in", () => {
  it("accepts a valid signature once and refuses the replay", async () => {
    const c = await challenge();
    const body = { address, nonce: c.nonce, signature: sign(c.message) };
    const ok = await verify(req(body));
    expect(ok.status).toBe(200);
    const cookie = ok.headers.get("set-cookie")!;
    expect(cookie).toMatch(/HttpOnly; Secure; SameSite=Strict/);
    expect(await (await GET(new Request("https://ghost.test", { headers: { cookie: cookie.split(";")[0] } }))).json()).toEqual({ address });
    expect((await verify(req(body))).status).toBe(401);
  });
  it("names the site and never mentions a payment request", async () => { expect((await challenge()).message).toContain("ghost.test wants you to sign in"); });
  it("refuses expired, forged, swapped and cross-site requests", async () => {
    let c = await challenge(); rows.get(c.nonce)!.exp = 0;
    expect((await verify(req({ address, nonce: c.nonce, signature: sign(c.message) }))).status).toBe(401);
    c = await challenge();
    expect((await verify(req({ address, nonce: c.nonce, signature: sign(c.message, ed25519.utils.randomSecretKey()) }))).status).toBe(401);
    c = await challenge();
    expect((await verify(req({ address: base58.encode(new Uint8Array(32).fill(7)), nonce: c.nonce, signature: sign(c.message) }))).status).toBe(401);
    expect((await nonce(req({ address }, "https://evil.test"))).status).toBe(403);
    expect((await nonce(req({ address: "nope" }))).status).toBe(400);
    expect((await verify(req({ address, nonce: "'; drop", signature: "x" }))).status).toBe(400);
  });
  it("rejects a changed or expired cookie", () => {
    const t = issue(address);
    expect(read(`__Host-ghostai=${t}`)).toBe(address);
    expect(read(`__Host-ghostai=${t.slice(0, -2)}aa`)).toBeNull();
    expect(read(`__Host-ghostai=${t}`, Date.now() + 8 * 864e5)).toBeNull();
    expect(DELETE(new Request("https://ghost.test", { method: "DELETE" })).status).toBe(403);
  });
});

const A = base58.encode(new Uint8Array(32).fill(1)), B = base58.encode(new Uint8Array(32).fill(2)), X = base58.encode(new Uint8Array(32).fill(3));
const WSOL = "So11111111111111111111111111111111111111112";
const u64 = (n: number) => { const b = Buffer.alloc(8); b.writeBigUInt64LE(BigInt(n)); return b; };
const ev = (id: string, ...p: Uint8Array[]) => base58.encode(Buffer.concat([Buffer.from("e445a52e51cb9a1d", "hex"), Buffer.from(id, "hex"), ...p]));
const curve = (who: string, n: number, quote = WSOL) => ({ programId: PUMP, data: ev("7a027f010ebf0caf", u64(1), base58.decode(who), u64(n), base58.decode(quote)) });
const tx = (sig: string, keys: [string, number, number][], ixs: { programId: string; data: string }[] = [], err: unknown = null): RawTx => ({ blockTime: 1, meta: { err, preBalances: keys.map((k) => k[1]), postBalances: keys.map((k) => k[2]), innerInstructions: [{ index: 0, instructions: ixs }] }, transaction: { signatures: [sig], message: { accountKeys: keys.map((k) => ({ pubkey: k[0] })), instructions: [] } } });
describe("creator fee tracking", () => {
  it("counts a claim reported by Pump.fun", () => { const e = classify(tx("s1", [[A, 100, 5e6 + 95]], [curve(A, 5e6)]), [A]); expect(total(e, "creator-fee")).toBe(5e6); expect(total(e, "deposit")).toBe(0); });
  it("ignores claims for someone else, other tokens, fakes and failed transactions", () => {
    expect(creatorFees(tx("s", [[A, 0, 0]], [curve(X, 5e6)]), A)).toBe(0);
    expect(creatorFees(tx("s", [[A, 0, 0]], [curve(A, 5e6, X)]), A)).toBe(0);
    expect(creatorFees(tx("s", [[A, 0, 0]], [{ ...curve(A, 5e6), programId: X }]), A)).toBe(0);
    expect(classify(tx("s", [[A, 0, 5e6]], [curve(A, 5e6)], { x: 1 }), [A])).toEqual([]);
  });
  it("calls a plain transfer a deposit, not a creator fee", () => { const e = classify(tx("s", [[X, 9e9, 7e9], [A, 0, 2e9]]), [A]); expect(e).toHaveLength(1); expect(e[0].kind).toBe("deposit"); });
  it("does not count moves between the project's own wallets as income", () => { const e = classify(tx("s", [[A, 3e9, 1e9 - 5000], [B, 0, 2e9]]), [A, B]); expect(e).toEqual([expect.objectContaining({ kind: "spend", lamports: 5000 })]); });
  it("splits shared fees by basis points", () => {
    const d = ev("a537817004b3ca28", u64(1), ...[1, 2, 3, 4].map((n) => new Uint8Array(32).fill(n + 10)), Buffer.from([2, 0, 0, 0]), base58.decode(A), Buffer.from([0x40, 0x1f]), base58.decode(X), Buffer.from([0xd0, 0x07]), u64(1e9), base58.decode(WSOL));
    expect(creatorFees(tx("s", [[A, 0, 8e8]], [{ programId: PUMP, data: d }]), A)).toBe(8e8);
  });
  it("reads graduated-pool claims", () => { expect(creatorFees(tx("s", [[A, 0, 0]], [{ programId: PUMP_AMM, data: ev("e8f5c2eeeada3a59", u64(1), base58.decode(A), u64(77), new Uint8Array(64)) }]), A)).toBe(77); });
  it("never counts a transaction twice", () => { const t = tx("s1", [[A, 0, 5e6]], [curve(A, 5e6)]); const e = merge([...classify(t, [A, B]), ...classify(t, [A, B]), ...classify(t, [A])]); expect(total(e, "creator-fee")).toBe(5e6); });
});
