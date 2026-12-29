import { expect, it, vi } from "vitest";
import { GET } from "../api/holders";
const A = "JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN", get = (m: string) => GET(new Request(`https://g.test/api/holders?mint=${encodeURIComponent(m)}`));
it("returns only holders, and refuses anything that is not an address", async () => {
  const f = vi.fn(async () => Response.json({ topHolders: [{ address: A, owner: A, pct: 24.7, insider: false }, { address: "<script>", owner: A, pct: 3 }, { address: A, owner: A, pct: 9999 }], risks: [1] })); vi.stubGlobal("fetch", f);
  expect(await (await get(A)).json()).toEqual({ holders: [{ owner: A, account: A, pct: 24.7 }] });
  expect((await get("../../x")).status).toBe(400); expect(f).toHaveBeenCalledTimes(1);
  vi.stubGlobal("fetch", async () => Response.json({ topHolders: null })); expect((await get(A)).status).toBe(404);
  vi.stubGlobal("fetch", async () => { throw new Error("x"); }); expect((await get(A)).status).toBe(502);
});
