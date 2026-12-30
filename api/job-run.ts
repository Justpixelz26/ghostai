import { SHARED } from "../src/config.js";
import { cost, ledger, nearKey, UP } from "../server/near.js";
import { push } from "../server/push.js";
import { report, type Say, type Task } from "../server/research.js";
import { sealTo, unlock } from "../server/sealed.js";
import { call, ipHash, json } from "../server/session.js";
/** Called by the database's timer. Writes the reports that are due. Task text and reports are never logged. */
type Due = { id: string; address: string; endpoint: string | null; p256dh: string | null; auth: string | null; pub: string; task: string };
class Spent extends Error {}
const say = (address: string): Say => async (messages, maxTokens) => {
  // The same allowance and monthly cap as chats. There are always at least as many bytes as tokens.
  const t = await ledger("take", address, ipHash(`job:${address}`), cost(messages.reduce((n, m) => n + Buffer.byteLength(m.content) + 16, 0), maxTokens));
  if (!t.ok) throw new Spent(t.why);
  const a = await fetch(UP + "chat/completions", { method: "POST", headers: { authorization: `Bearer ${nearKey()}`, "content-type": "application/json" }, body: JSON.stringify({ model: SHARED.model, messages, max_tokens: maxTokens, temperature: 0.3, chat_template_kwargs: { enable_thinking: false } }), signal: AbortSignal.timeout(50_000), redirect: "error" });
  if (!a.ok) throw new Error(`near ${a.status}`);
  const c = ((await a.json()) as any).choices?.[0]?.message?.content;
  return typeof c === "string" ? c.replace(/<think>[\s\S]*?(<\/think>|$)/g, "").trim() : "";
};
export async function POST(r: Request) {
  const cron = r.headers.get("authorization")?.replace(/^Bearer /, "") ?? "";
  if (cron.length !== 64) return json({ error: "Not allowed." }, 401);
  const db = (act: string, args: object) => call("ghostai_job", { p_act: act, p_args: { cron, ...args } }) as Promise<{ ok: boolean; due?: Due[] }>;
  try {
    const d = await db("due", {});
    if (!d.ok) return json({ error: "Not allowed." }, 401);
    let wrote = 0;
    await Promise.all((d.due ?? []).map(async (j) => {
      let body: object | null = null, good = true, name = "Your agent";
      try {
        const t = unlock<Task>(j.task); name = t.name;
        body = { goal: t.goal, ...(await report(t, say(j.address))) };
      } catch (e) {
        if (e instanceof Spent) body = { goal: "Today's report was skipped", answer: e.message === "month" ? "The free budget for this month is used up. Reports start again next month." : "Today's free messages were already used, so there was nothing left for a report. It tries again tomorrow.", found: [] };
        else { good = false; console.error("job", (e as Error).name, /^near \d+$/.test((e as Error).message) ? (e as Error).message : ""); }
      }
      const kept = await db("done", { id: j.id, good, body: body && (await sealTo(j.pub, body)) });
      if (!kept.ok || !body) return;
      wrote++;
      // An alert that can no longer be delivered does not end the job. The report still waits in the app.
      if (j.endpoint && j.p256dh && j.auth) await push({ endpoint: j.endpoint, p256dh: j.p256dh, auth: j.auth }, { title: name, body: "Today's report is ready. Open GhostAi to read it.", url: "/app/agents" });
    }));
    return json({ due: d.due?.length ?? 0, wrote });
  } catch (e) { console.error("job-run", (e as Error).message); return json({ error: "Failed." }, 500); }
}
