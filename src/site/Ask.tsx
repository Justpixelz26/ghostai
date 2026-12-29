import { useState } from "react";
import { useLocation } from "wouter";
import { handoff } from "../lib/handoff";
const IDEAS = ["Ask my boss for a week off", "Make sense of a lease", "Plan a hard talk"];
const FULL: Record<string, string> = { [IDEAS[0]]: "Help me tell my boss I need a week off without giving the reason.", [IDEAS[1]]: "What should I look for in a lease before I sign it?", [IDEAS[2]]: "Help me plan a hard conversation with my brother about money." };
/** Opens the app with the question already written. Nothing is sent from here. */
export function Ask() {
  const [q, setQ] = useState(""), [, go] = useLocation();
  return (
    <div className="tc">
      <form onSubmit={(e) => { e.preventDefault(); handoff.text = q.trim(); go("/app"); }}><label htmlFor="ask">Ask something you'd rather keep to yourself</label><div className="tc-in"><input id="ask" value={q} autoComplete="off" maxLength={2000} placeholder="Type a question" onChange={(e) => setQ(e.target.value)} /><button className="btn btn-main">{q.trim() ? "Ask" : "Open chat"}</button></div></form>
      <div className="tc-pick ideas">{IDEAS.map((x) => <button key={x} aria-pressed={q === FULL[x]} onClick={() => setQ(FULL[x])}>{x}</button>)}</div>
      <p className="ask-n">You choose a model next. We never see your question.</p>
    </div>
  );
}
