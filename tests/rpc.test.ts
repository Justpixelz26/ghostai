import { expect, it, vi } from "vitest";
import { POST } from "../api/rpc";
const q = (b: unknown, o = "https://g.test", ip = "1") => POST(new Request("https://g.test/api/rpc", { method: "POST", headers: { host: "g.test", origin: o, "x-real-ip": ip }, body: JSON.stringify(b) }));
it("passes on approved Solana requests only, from this site only, and slows floods", async () => {
  const f = vi.fn(async (u: string) => u.includes("publicnode") ? Response.json({ error: { code: 403, message: "no" } }, { status: 403 }) : Response.json({ result: 7 })); vi.stubGlobal("fetch", f);
  expect(await (await q({ method: "getBalance", params: ["a"] })).json()).toEqual({ result: 7 }); expect(f).toHaveBeenCalledTimes(2);
  for (const b of [{ method: "requestAirdrop", params: [] }, { method: "getProgramAccounts", params: [] }, { method: "getBalance" }, [{ method: "getBalance", params: [] }]]) expect((await q(b)).status).toBe(400);
  expect((await q({ method: "getBalance", params: [] }, "https://evil.test")).status).toBe(403);
  let last = 200; for (let i = 0; i < 95; i++) last = (await q({ method: "getBalance", params: [] }, undefined, "9")).status; expect(last).toBe(429);
});
