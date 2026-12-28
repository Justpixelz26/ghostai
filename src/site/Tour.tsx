import { useEffect, useRef, useState } from "react";
import { Spot, type Shape } from "../ghost/Stage";
import frames from "./phone.json";
import { calm } from "./motion";
type Frame = { src: string; tap: number[] | null };
const F = frames as Record<string, Frame[]>;
const STEPS: { k: string; shape: Shape; t: string; d: string }[] = [
  { k: "research", shape: "coin", t: "Give it a token", d: "Create an agent, paste an address and press Run. It reads price, liquidity and volume from DEX Screener and shows the source." },
  { k: "ask", shape: "shield", t: "It stops and asks", d: "Reading the token on Solana needs your permission here, so the agent waits. Allow it once and it carries on." },
  { k: "limits", shape: "dial", t: "You set the limits", d: "Each tool can be allowed, asked about or off. Cap the steps, the minutes and the runs per day. The model can't change any of it." },
  { k: "vault", shape: "lock", t: "Lock what it knows", d: "Chats, notes and agent wallets are encrypted on your device. Add a passphrase and they stay shut without it." },
  { k: "send", shape: "arrow", t: "You press send", d: "A transfer is tested on Solana first. Then it needs your passphrase. An agent never gets that far by itself." },
];
/** A phone that stays in view and plays recordings of the real app, one per step. */
export function Tour() {
  const sec = useRef<HTMLElement>(null), [i, setI] = useState(0), [f, setF] = useState(0), [on, setOn] = useState(false), [near, setNear] = useState(false);
  useEffect(() => {
    const el = sec.current!, q = () => {
      const r = el.getBoundingClientRect(), p = Math.max(0, Math.min(0.9999, -r.top / Math.max(1, r.height - innerHeight)));
      setI(Math.floor(p * STEPS.length)); setOn(r.top < innerHeight * 0.6 && r.bottom > innerHeight * 0.4); if (r.top < innerHeight * 2.5) setNear(true);
      el.style.setProperty("--p", `${p}`);
    };
    q(); addEventListener("scroll", q, { passive: true }); addEventListener("resize", q);
    return () => { removeEventListener("scroll", q); removeEventListener("resize", q); };
  }, []);
  const s = STEPS[i], list = F[s.k];
  useEffect(() => { setF(0); }, [i]);
  useEffect(() => { if (!on || calm()) return; const id = setTimeout(() => setF((x) => (x + 1) % list.length), f === list.length - 1 ? 4200 : 1900); return () => clearTimeout(id); }, [on, i, f]);
  const go = (n: number) => { const el = sec.current!; scrollTo({ top: el.offsetTop + ((n + 0.4) / STEPS.length) * (el.offsetHeight - innerHeight), behavior: "smooth" }); };
  const tap = list[f]?.tap;
  return (
    <section ref={sec} className="tour" id="app" style={{ height: `${STEPS.length * 90 + 60}svh` }}><div className="tour-in wrap">
      <div className="tour-t"><div className="tour-w">{STEPS.map((x, n) => <div key={x.k} data-on={n === i} data-past={n < i} aria-hidden={n !== i}><h2>{x.t}</h2><p>{x.d}</p></div>)}</div>
        <ol>{STEPS.map((x, n) => <li key={x.k}><button aria-current={n === i ? "step" : undefined} aria-label={x.t} onClick={() => go(n)}><i style={{ transform: `scaleX(calc(clamp(0, var(--p) * ${STEPS.length} - ${n}, 1)))` }} /></button></li>)}</ol>
        <small>Recorded in the app. Market data is from Dec 28, 2026, and the wallet is a test wallet.</small></div>
      <div className="ph-w"><div className="ph" style={{ transform: `rotateY(${[-13, 9, -9, 11, -7][i]}deg) rotateX(${[4, 2, 4, 2, 3][i]}deg)` }}><div className="ph-s">
        {near && STEPS.flatMap((x, n) => F[x.k].map((y, m) => <img key={y.src} src={`${import.meta.env.BASE_URL}phone/${y.src}.webp`} width={390} height={844} alt={n === i && m === f ? `${x.t}: ${x.d}` : ""} data-on={n === i && m === f} data-past={n < i || (n === i && m < f)} decoding="async" />))}
        {tap && <span key={`${i}-${f}`} className="tap" style={{ left: `${tap[0]}%`, top: `${tap[1]}%` }} />}
      </div></div></div>
      <Spot shape={s.shape} className="tour-o" />
    </div></section>
  );
}
