import { ArrowUp, Bell, Check, Eye, Globe, LineChart, Lock, LockOpen, ScanSearch, Send, TriangleAlert } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
/** App screens that play themselves while they are on screen. Figures in them are examples. */
export function useBeat(on: boolean, times: number[], loop = 0) {
  const [n, setN] = useState(0);
  useEffect(() => {
    if (!on) { setN(0); return; }
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) { setN(times.length); return; }
    let ids: ReturnType<typeof setTimeout>[] = [];
    const run = () => { setN(0); ids = times.map((t, i) => setTimeout(() => setN(i + 1), t)); if (loop) ids.push(setTimeout(run, loop)); };
    run();
    return () => ids.forEach(clearTimeout);
  }, [on]);
  return n;
}
const Top = ({ name, note, icon }: { name: string; note: ReactNode; icon?: ReactNode }) => <div className="p-top"><span className="p-ic">{icon}</span><div><b>{name}</b><small>{note}</small></div></div>;
const Bar = () => <div className="p-bar"><span>Ask anything</span><i><ArrowUp size={17} strokeWidth={2.6} /></i></div>;
const Row = ({ k, v, c = "", on = true, i = 0 }: { k: ReactNode; v: ReactNode; c?: string; on?: boolean; i?: number }) => <div className={`p-row ${on ? "on" : ""}`} style={{ transitionDelay: `${i * 60}ms` }}><span>{k}</span><b className={c}>{v}</b></div>;

const ANSWER = "It means someone can lock this token inside other people's wallets. If it is still active, they could stop you from selling.";
export function AskScreen({ on }: { on: boolean }) {
  const n = useBeat(on, [500, 1300]);
  const [c, setC] = useState(0);
  useEffect(() => { if (n < 2) { setC(0); return; } const id = setInterval(() => setC((x) => { if (x >= ANSWER.length) clearInterval(id); return x + 3; }), 38); return () => clearInterval(id); }, [n]);
  return <><Top name="Qwen3 1.7B" note={<><i className="live" />Running on this device</>} icon={<LockOpen size={17} />} /><div className="p-body end">{n > 0 && <p className="p-me">What is a freeze authority?</p>}{n > 1 && <><p className="p-ai">{ANSWER.slice(0, c)}{c < ANSWER.length && <span className="caret" />}</p><p className={`p-tag ${c >= ANSWER.length ? "on" : ""}`}><Lock size={13} />Never left this device</p></>}</div><Bar /></>;
}
export function CheckScreen({ on }: { on: boolean }) {
  const n = useBeat(on, [500, 1100, 1700, 2300, 3100]);
  return <><Top name="Ghost Sentinel" note="Checking a token (example)" icon={<ScanSearch size={17} />} /><div className="p-body"><div className="scan"><svg viewBox="0 0 120 120"><circle cx="60" cy="60" r="50" /><circle className="arc" cx="60" cy="60" r="50" pathLength={4} strokeDasharray={`${Math.min(4, n)} 4`} /></svg><b>{Math.min(4, n)}<small>of 4</small></b></div><div className="p-card"><Row on={n > 0} k="Can anyone mint more?" v="No" c="good" /><Row on={n > 1} k="Can anyone freeze it?" v="Yes" c="warn" /><Row on={n > 2} k="Top 10 wallets hold" v="31%" /><Row on={n > 3} k="Money in the pools" v="$2.4M" /></div><p className={`p-note warn ${n > 4 ? "on" : ""}`}><TriangleAlert size={17} />One thing to look at. The creator could freeze your tokens.</p></div></>;
}
export function WatchScreen({ on }: { on: boolean }) {
  const n = useBeat(on, [900, 2100, 2900]);
  return <><Top name="Ghost Watcher" note="Every 15 minutes" icon={<Eye size={17} />} /><div className="p-body"><div className={`toast ${n > 0 ? "on" : ""}`}><Bell size={18} /><div><b>Team wallet moved 420 SOL</b><small>Example. Just now</small></div></div><div className="p-card">{([["Team wallet", "1,204 SOL", n > 1], ["Market maker", "388 SOL", false], ["Early buyer", "61 SOL", false]] as const).map(([a, b, hot]) => <div key={a} className="w-row"><span className="av">{a[0]}</span><span>{a}</span><b className={hot ? "warn" : ""}>{hot ? "784 SOL" : b}</b></div>)}</div><svg className={`flow ${n > 1 ? "on" : ""}`} viewBox="0 0 280 120" preserveAspectRatio="none"><path className="area" d="M0 42C40 38 60 46 100 40S150 34 170 38L186 88C210 90 240 84 280 87V120H0Z" /><path className="ln" pathLength={1} d="M0 42C40 38 60 46 100 40S150 34 170 38L186 88C210 90 240 84 280 87" /></svg></div></>;
}
export function LimitScreen({ on }: { on: boolean }) {
  const n = useBeat(on, [900, 1900, 2900]);
  const P = ({ icon, k, v, i }: { icon: ReactNode; k: string; v: number; i: number }) => <div className="perm"><span className="p-ic">{icon}</span><span>{k}</span><div className="tri" data-v={v}>{["Allow", "Ask", "Off"].map((x, j) => <span key={x} className={v === j ? "sel" : ""}>{x}</span>)}<i style={{ transform: `translateX(${v * 100}%)`, transitionDelay: `${i * 30}ms` }} /></div></div>;
  return <><Top name="Permissions" note="Ghost Analyst" icon={<Lock size={17} />} /><div className="p-body"><div className="p-card">{[<P key="1" i={0} icon={<LineChart size={17} />} k="Prices" v={0} />, <P key="2" i={1} icon={<ScanSearch size={17} />} k="Solana" v={n > 0 ? 1 : 0} />, <P key="3" i={2} icon={<Globe size={17} />} k="Web" v={n > 1 ? 2 : 1} />, <P key="4" i={3} icon={<Send size={17} />} k="Sending" v={2} />]}</div>{([["Most steps per run", n > 2 ? "4" : "12", n > 2 ? 28 : 82], ["Longest run", n > 2 ? "2 min" : "10 min", n > 2 ? 22 : 74], ["Runs per day", n > 2 ? "10" : "100", n > 2 ? 18 : 90]] as const).map(([k, v, w]) => <div key={k} className="p-card lim"><div><span>{k}</span><b>{v}</b></div><div className="slide"><i style={{ width: `${w}%` }} /></div></div>)}<p className="p-tag on"><Check size={14} />The agent cannot change these</p></div></>;
}
export function LockScreen({ on }: { on: boolean }) {
  const n = useBeat(on, [1200, 2000]);
  const lines = ["Watching three wallets.", "Sell half if it breaks 200.", "Do not tell anyone."];
  const [s, setS] = useState(lines);
  useEffect(() => {
    if (n < 1) { setS(lines); return; }
    let f = 0; const id = setInterval(() => { f++; setS(lines.map((l) => l.split("").map((ch, i) => (i < f * 1.6 ? "0123456789abcdef"[Math.floor(Math.random() * 16)] : ch)).join(""))); if (f > 22) clearInterval(id); }, 45);
    return () => clearInterval(id);
  }, [n > 0]);
  return <><Top name="Ghost Vault" note={n > 0 ? "Locked" : "Open"} icon={n > 0 ? <Lock size={17} /> : <LockOpen size={17} />} /><div className="p-body"><div className={`lockring ${n > 0 ? "on" : ""}`}><Lock size={54} strokeWidth={1.8} /></div><div className={`p-card note ${n > 0 ? "enc" : ""}`}>{s.map((l, i) => <p key={i}>{l}</p>)}</div><p className={`p-tag ${n > 1 ? "on" : ""}`}><Check size={14} />Only your passphrase opens it</p></div></>;
}
export function SendScreen({ on }: { on: boolean }) {
  const n = useBeat(on, [700, 1500, 2300]);
  return <><Top name="Transfer draft" note="Prepared by an agent (example)" icon={<Send size={17} />} /><div className="p-body"><p className="amount">0.25<small>SOL</small></p><div className="p-card"><Row on={n > 0} k="To" v="Savings wallet" /><Row on={n > 1} k="Network fee" v="0.000005 SOL" /><Row on={n > 1} i={2} k="Test run" v="Passed" c="good" /></div><div className={`sign ${n > 2 ? "on" : ""}`}><p>An agent can write this. Only you can send it.</p><span>Passphrase</span><b>Send</b></div></div></>;
}
export const Phone = ({ children, className = "" }: { children: ReactNode; className?: string }) => <div className={`phone ${className}`}><div className="p-scr">{children}</div></div>;

/** The window in the hero. Its buttons work. */
export function HeroChat({ onAct }: { onAct: (ok: boolean) => void }) {
  const [s, setS] = useState(0), [no, setNo] = useState(false);
  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) { setS(6); return; }
    const d = no ? 3200 : [900, 900, 4200, 650, 650, 800, 7000][s];
    const id = setTimeout(() => { if (no) { setNo(false); setS(0); } else { if (s === 2) onAct(true); setS((s + 1) % 7); } }, d);
    return () => clearTimeout(id);
  }, [s, no]);
  const step = (t: string) => <p key={t} className="h-step"><Check size={17} strokeWidth={2.6} />{t}</p>;
  return <div className="win"><div className="w-top"><b>Ghost Sentinel</b><span><i className="live" />On this device</span></div><div className="w-log">{s > 0 && <p className="p-me">Is this token safe to buy?</p>}{no ? <p className="h-step"><b>Stopped.</b> Nothing was sent.</p> : <>{s === 2 && <div className="ask"><b>It wants to read this token on Solana</b><p>Only the token address is sent.</p><div><button className="btn btn-main btn-sm" onClick={() => { onAct(true); setS(3); }}>Allow once</button><button className="btn btn-side btn-sm" onClick={() => { onAct(false); setNo(true); }}>Don't allow</button></div></div>}{s > 2 && step("Read who can mint more")}{s > 3 && step("Read who can freeze it")}{s > 4 && step("Read the largest wallets")}{s > 5 && <div className="p-card"><Row k="Mint more" v="Nobody can" c="good" /><Row k="Freeze" v="Nobody can" c="good" /><Row k="Top 10 wallets" v="31% (example)" /></div>}</>}</div><div className="p-bar"><span>Ask anything</span><i><ArrowUp size={17} strokeWidth={2.6} /></i></div></div>;
}
