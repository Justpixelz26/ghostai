import { expect, it, vi } from "vitest";
import { brief } from "../api/token";
import { readShared, shareLink } from "../src/lib/share";
import { newAgent, TEMPLATES } from "../src/lib/templates";
import { toolByName, validate } from "../src/lib/tools";
const A = "JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN", B = "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263";
const enc = (o: unknown) => Buffer.from(JSON.stringify(o)).toString("base64url");
it("shares an agent without anything private", () => {
  const a = { ...newAgent(TEMPLATES[1], { mode: "near" as const, model: "m" }, "OWNER"), name: "Wächter 👻", watch: { addresses: [A], minSol: 3 }, hosted: { id: "HID", token: "TOK" }, walletId: "WID" };
  const u = shareLink(a, "https://g.test"), raw = Buffer.from(u.split("#")[1], "base64url").toString();
  for (const x of [A, "OWNER", "HID", "TOK", "WID"]) expect(raw).not.toContain(x);
  const b = readShared(new URL(u).hash)!; expect(b).toMatchObject({ name: "Wächter 👻", instructions: a.instructions, watch: { addresses: [] } }); expect([...b.tools].sort()).toEqual([...a.tools].sort()); expect(b.id).not.toBe(a.id);
});
it("gives a shared agent no power by itself", () => {
  const b = readShared(enc({ v: 1, n: "X", i: "y".repeat(9000), o: "", t: ["prepare_transfer", "token_market", "evil"], k: "__proto__", l: [999, -5, "a"], perms: { transfer: "allow" }, schedule: { everyMinutes: 1 }, hosted: { id: "a" } }))!;
  expect(b.tools).toEqual(["token_market"]); expect(b.perms).toEqual({ market: "ask", chain: "ask", web: "ask", memory: "ask", transfer: "off" }); expect(b.schedule).toBeNull(); expect(b.hosted).toBeUndefined();
  expect(b.instructions).toHaveLength(3000); expect(b.limits).toEqual({ steps: 15, minutes: 1, runsPerDay: 100 });
  for (const h of ["", "#%%%", enc(null), enc([]), enc({ v: 2, n: "a" }), enc({ v: 1 })]) expect(readShared(h)).toBeNull();
});
it("compares only real addresses", async () => {
  const t = toolByName("token_compare")!; expect(validate(t, { addresses: `${A}, ${B}` })).toEqual({ addresses: [A, B] });
  for (const x of [[A], [A, "x"], A, 5]) expect(() => validate(t, { addresses: x })).toThrow();
  vi.stubGlobal("fetch", async () => Response.json([{ url: "u", baseToken: { address: A, symbol: "JUP" }, priceUsd: "0.2", liquidity: { usd: 5 } }, { url: "u2", baseToken: { address: A, symbol: "JUP" }, priceUsd: "0.3", liquidity: { usd: 50 } }]));
  const r = await t.run({ addresses: [A, B] }, { signal: new AbortController().signal } as never); expect(r.text).toContain("JUP JUPy…DvCN: $0.3"); expect(r.text).toContain("no trading pair");
});
it("cuts a RugCheck report down and survives missing parts", () => {
  expect(brief({ creator: A, creatorTokens: [{ mint: B }], totalHolders: 9, tokenMeta: { mutable: true }, markets: [{ lp: { lpTotalSupply: 0, lpLockedPct: 0, quoteUSD: 99 } }, { lp: { lpTotalSupply: 5, lpLockedPct: 98.5, quoteUSD: 9 } }], risks: [{ name: "<b>Bad", description: "x", level: "danger" }] })).toMatchObject({ creator: A, made: 1, holders: 9, changeable: true, locked: 98.5, risks: [{ name: "b Bad", level: "danger" }] });
  expect(brief(null)).toMatchObject({ creator: null, made: null, holders: null, locked: null, risks: [] });
});
