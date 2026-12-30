import { useEffect, useRef, useState } from "react";
import { Mark } from "../ghost/Mark";
import { clamp, ease, mix, Phone, pose, useScrub } from "./Phone";
import { Spot, type Shape } from "../ghost/Stage";
import frames from "./phone.json";
import { calm } from "./motion";
import { Link } from "wouter";
import { Rise } from "./motion";
type Frame = { src: string; tap: number[] | null };
const F = frames as Record<string, Frame[]>;
const STEPS: { k: string; shape: Shape; t: string; d: string }[] = [
  { k: "chat", shape: "ghost", t: "Ask it anything", d: "Work, health, money or family. The model answers on your own device, and every answer says where it was processed." },
  { k: "model", shape: "dial", t: "Choose where it thinks", d: "In your browser, on your computer through Ollama, or in NEAR AI's sealed cloud hardware, with 20 free messages a day." },
  { k: "vault", shape: "lock", t: "Lock what it knows", d: "Chats, notes and agent wallets are encrypted on your device. Add a passphrase and they stay shut without it." },
  { k: "agent", shape: "shield", t: "Hand over the work", d: "An agent does research in steps. It stops and asks before it does anything you haven't allowed." },
  { k: "send", shape: "arrow", t: "You press send", d: "An agent can prepare a Solana transfer for you. It can't sign or send one. That takes your passphrase." },
];
const IN = 1, EACH = 0.8, OUT = 1.6, N = STEPS.length, LONG = IN + EACH * N + OUT, TURN = [-15, 14, -14, 15, -12];
/** The phone turns to face you, plays recordings of the real app, then opens up into the rest of the page. */
export function Tour() {
  const sec = useRef<HTMLElement>(null), [i, setI] = useState(0), [f, setF] = useState(0), [on, setOn] = useState(false), [near, setNear] = useState(false);
  useScrub(sec, (u, el) => {
    const a = clamp(u / IN), v = Math.max(0, Math.min(N - 0.001, (u - IN) / EACH)), n = Math.floor(v), z = clamp((u - IN - EACH * N) / (OUT - 0.25));
    const swing = ease((v - n - 0.62) / 0.38), next = Math.min(N - 1, n + 1), hold = mix(TURN[n], TURN[next], swing), flat = ease(z / 0.26);
    setI(Math.min(N - 1, Math.floor(v + 0.19))); setOn(a > 0.72 && z < 0.1);
    pose(el, { turn: mix(mix(-205, hold, ease(a)), 0, flat), tip: mix(mix(14, 4, ease(a)), 0, flat), size: mix(0.82, 1, ease(a)), zoom: ease((z - 0.3) / 0.7), centre: ease(z / 0.34), page: clamp((z - 0.2) / 0.12), lift: 0 });
    const t = ease((a - 0.55) / 0.4) * (1 - ease(z / 0.2));
    el.style.setProperty("--t", `${t}`); el.style.setProperty("--v", `${v}`); el.style.setProperty("--i", `${1 - ease((a - 0.3) / 0.25)}`); el.style.setProperty("--x", `${a}`); el.style.setProperty("--d", `${ease((z - 0.36) / 0.22)}`);
  });
  useEffect(() => { const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) setNear(true); }, { rootMargin: "150%" }); io.observe(sec.current!); return () => io.disconnect(); }, []);
  const s = STEPS[i], list = F[s.k];
  useEffect(() => { setF(0); }, [i]);
  useEffect(() => { if (!on || calm()) return; const id = setTimeout(() => setF((x) => (x + 1) % list.length), f === list.length - 1 ? 4200 : 1900); return () => clearTimeout(id); }, [on, i, f]);
  const go = (n: number) => { const el = sec.current!; scrollTo({ top: el.offsetTop + (IN + (n + 0.3) * EACH) * (el.firstElementChild as HTMLElement).offsetHeight, behavior: "smooth" }); };
  const tap = on ? list[f]?.tap : null;
  return (
    <section ref={sec} className="tour" id="app" style={{ height: `${(LONG + 1) * 100}lvh` }}><div className="tour-pin"><div className="tour-in wrap">
      <div className="tour-i" aria-hidden="true">This is<br />the app</div>
      <div className="tour-t"><div className="tour-w">{STEPS.map((x, n) => <div key={x.k} data-on={n === i} data-past={n < i} aria-hidden={n !== i}><h2>{x.t}</h2><p>{x.d}</p></div>)}</div>
        <ol>{STEPS.map((x, n) => <li key={x.k}><button aria-current={n === i ? "step" : undefined} aria-label={x.t} onClick={() => go(n)}><i style={{ transform: `scaleX(calc(clamp(0, var(--v) - ${n}, 1)))` }} /></button></li>)}</ol>
        <small>Recorded in the app on a computer. The answer is from Qwen3 0.6B, a very small model. The wallet is a test one, and token data is from Dec 28, 2026.</small></div>
      <Phone>
        {near && STEPS.flatMap((x, n) => F[x.k].map((y, m) => <img key={y.src} src={`${import.meta.env.BASE_URL}phone/${y.src}.webp`} width={390} height={844} alt={n === i && m === f ? `${x.t}: ${x.d}` : ""} data-on={n === i && m === f} data-past={n < i || (n === i && m < f)} decoding="async" />))}
        {tap && <span key={`${i}-${f}`} className="tap" style={{ left: `${tap[0]}%`, top: `${tap[1]}%` }} />}
      </Phone>
      <Spot shape={s.shape} className="tour-o" />
    </div><div className="door lit"><div><h2>Now use it yourself</h2><p>The tools below run<br />the same code as the app.</p></div></div></div></section>
  );
}
/** The way out: the page shrinks back into the phone, which turns away. */
export function Outro() {
  const sec = useRef<HTMLElement>(null);
  useScrub(sec, (u, el) => {
    const z = 1 - ease(u / 0.95), b = ease((u - 1) / 0.75);
    pose(el, { turn: mix(0, -205, b), tip: mix(0, 5, b), size: 1, zoom: z, centre: 1 - ease((u - 0.75) / 0.6), page: 1 - clamp((u - 0.92) / 0.14) });
    el.style.setProperty("--t", `${ease((u - 1.15) / 0.45)}`);
  });
  return <section ref={sec} className="outro" id="open" style={{ height: "290lvh" }}><div className="tour-pin"><div className="tour-in wrap"><div className="tour-t fin"><Rise>Open it and look around</Rise><p>No account, no wallet and nothing to install.</p><Link href="/app" className="btn btn-main">Open app</Link></div><Phone><div className="ph-off"><Mark className="door-m" /></div></Phone><Spot shape="ghost" className="tour-o big" /></div><div className="door dim"><div><Mark className="door-m" /></div></div></div></section>;
}
