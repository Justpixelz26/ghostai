import { line, moves, type Move } from "../server/chain.js";
import { push } from "../server/push.js";
import { call, json } from "../server/session.js";
/** Called by the database's timer. Checks the watches that are due and sends one alert for each that has news. */
type Due = { id: string; name: string; endpoint: string; p256dh: string; auth: string; addresses: string[]; min_sol: number; seen: Record<string, string> };
export async function POST(r: Request) {
  const cron = r.headers.get("authorization")?.replace(/^Bearer /, "") ?? "";
  if (cron.length !== 64) return json({ error: "Not allowed." }, 401);
  const db = (act: string, args: object) => call("ghostai_watch", { p_act: act, p_args: { cron, ...args } }) as Promise<{ ok: boolean; due?: Due[] }>;
  try {
    const d = await db("due", {});
    if (!d.ok) return json({ error: "Not allowed." }, 401);
    const q = [...(d.due ?? [])], end = Date.now() + 45_000;
    let checked = 0, alerts = 0;
    const work = async () => {
      for (let w = q.shift(); w && Date.now() < end; w = q.shift()) {
        const seen: Record<string, string> = {}, found: Move[] = [];
        let good = true, gone = false;
        for (const a of w.addresses) try { const m = await moves(a, w.seen[a], Number(w.min_sol)); if (m.seen) seen[a] = m.seen; found.push(...m.found); } catch (e) { good = false; console.error("watch rpc", (e as Error).message); }
        // Saved before the alert goes out, so a crash can never send the same alert twice.
        const kept = await db("done", { id: w.id, seen, events: found, good });
        checked++;
        if (kept.ok && found.length) {
          const s = await push(w, { title: w.name, body: found.slice(-3).reverse().map(line).join("\n") + (found.length > 3 ? `\nand ${found.length - 3} more` : ""), url: "/app/agents" });
          gone = s === "gone"; if (s === "ok") alerts++;
          if (gone) await db("done", { id: w.id, gone });
        }
      }
    };
    await Promise.all([work(), work(), work(), work()]);
    return json({ checked, alerts });
  } catch (e) { console.error("watch-run", (e as Error).message); return json({ error: "Failed." }, 500); }
}
