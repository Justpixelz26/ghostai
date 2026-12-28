import { useEffect, useRef } from "react";
/** The GhostAi ghost: one flat shape with heavy eyelids. Drawn in a 400 by 400 space. */
export type Mood = "nod" | "shake" | "sleep" | "wake" | "wide";
const all = new Set<(m: Mood) => void>();
/** Every ghost on the page reacts to what the visitor does. */
export const mood = (m: Mood) => all.forEach((f) => f(m));
const quiet = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

export const bodyPath = (t: number, k = 1) => {
  const w = (p: number, a: number) => +(Math.sin(t * 1.2 + p) * a * k).toFixed(2), a = w(0, 4), b = w(1.4, 5), c = w(2.8, 5);
  return `M207 22C296 22 338 92 342 176C346 252 372 306 388 ${356 + a}C396 ${384 + a} 382 400 360 ${392 + a}C338 ${384 + a} 326 ${372 + b} 300 ${380 + b}C276 ${388 + b} 262 ${402 + b} 236 ${396 + b}C214 ${391 + b} 204 ${378 + b} 180 ${382 + b}C156 ${386 + b} 146 ${402 + c} 120 ${396 + c}C98 ${391 + c} 88 ${376 + c} 64 ${386 + c}C34 ${398 + c} 14 ${384 + c} 22 ${352 + c}C36 300 66 252 70 176C74 92 118 22 207 22Z`;
};
/** One eye. open: 0 shut, 1 heavy-lidded, 1.6 wide awake. */
const eyePath = (cx: number, dir: number, open: number) => {
  const l = cx - 30, r = cx + 30;
  if (open < 0.14) return `M${l} 131Q${cx} 146 ${r} 131L${r} 138Q${cx} 154 ${l} 138Z`;
  const o = Math.min(1, open), up = Math.max(0, open - 1), top = 120 - up * 26, tilt = -1.6 * o * dir, h = 5 + 31 * o;
  return `M${l} ${top - tilt}Q${cx} ${top - up * 44} ${r} ${top + tilt}C${r} ${120 + h * 0.62} ${cx + 17} ${120 + h} ${cx} ${120 + h}C${cx - 17} ${120 + h} ${l} ${120 + h * 0.62} ${l} ${top - tilt}Z`;
};
export const EYES: [number, number][] = [[158, 1], [256, -1]];

type Props = { className?: string; /** viewBox for each frame */ view?: (w: number, h: number) => string; /** 0 looks around, 1 holds still */ calm?: () => number; asleep?: boolean };
export function Ghost({ className = "", view, calm, asleep }: Props) {
  const ref = useRef<SVGSVGElement>(null);
  useEffect(() => {
    const s = ref.current!, body = s.querySelector(".gb")!, face = s.querySelector(".gf")!, eyes = [...s.querySelectorAll(".ge")], still = quiet();
    let raf = 0, last = 0, t = Math.random() * 9, mx = 0, my = 0, ex = 0, ey = 0, seen = -9, sleep = !!asleep, open = sleep ? 0 : 1, blink = 0, next = t + 2, act: Mood | null = null, at = 0, live = true;
    const draw = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000 || 0); last = now; t += dt;
      const c = calm?.() ?? 0, k = 1 - Math.exp(-dt * 7);
      if (t - seen > 3) { mx = Math.sin(t * 0.55) * 0.7; my = Math.sin(t * 0.4) * 0.5; }
      if (still) { ex = ey = 0; } else { ex += (mx - ex) * k; ey += (my - ey) * k; }
      if (t > next) { blink = 1; next = t + 2.6 + Math.random() * 3.5; }
      blink = Math.max(0, blink - dt * 5.5);
      const a = t - at, fade = Math.max(0, 1 - a / 0.8), shake = act === "shake" ? Math.sin(a * 26) * 14 * fade : 0, nod = act === "nod" ? Math.sin(a * 15) * 11 * fade : 0;
      const want = sleep ? 0 : (act === "wide" && a < 1.1) || (act === "wake" && a < 0.8) ? 1.6 : 1;
      open = still ? want : open + (want - open) * (1 - Math.exp(-dt * 11));
      const o = c > 0.01 ? 1 : open * (1 - Math.sin(blink * Math.PI));
      if (view) s.setAttribute("viewBox", view(s.clientWidth, s.clientHeight));
      body.setAttribute("d", bodyPath(t, still ? 0 : 1));
      eyes.forEach((e, i) => e.setAttribute("d", eyePath(EYES[i][0], EYES[i][1], o)));
      const f = 1 - c; face.setAttribute("transform", `translate(${((ex * 15 + shake) * f).toFixed(2)} ${((ey * 9 + nod) * f).toFixed(2)})`);
    };
    const loop = (n: number) => { raf = requestAnimationFrame(loop); if (live && !document.hidden) draw(n); };
    const on = (m: Mood) => { if (m === "sleep") sleep = true; else { sleep = false; act = m; at = t; } if (still) draw(0); };
    const move = (e: PointerEvent) => { const r = s.getBoundingClientRect(); mx = Math.max(-1, Math.min(1, ((e.clientX - r.left) / r.width - 0.5) * 2.2)); my = Math.max(-1, Math.min(1, ((e.clientY - r.top) / r.height - 0.36) * 2)); seen = t; };
    const redraw = () => draw(0);
    all.add(on);
    const io = new IntersectionObserver(([e]) => { live = e.isIntersecting; }); io.observe(s);
    draw(0);
    if (still) { addEventListener("scroll", redraw, { passive: true }); addEventListener("resize", redraw); } else { raf = requestAnimationFrame(loop); addEventListener("pointermove", move, { passive: true }); }
    return () => { cancelAnimationFrame(raf); io.disconnect(); all.delete(on); removeEventListener("pointermove", move); removeEventListener("scroll", redraw); removeEventListener("resize", redraw); };
  }, []);
  return <svg ref={ref} className={className} viewBox="0 0 400 420" aria-hidden="true"><path className="gb" d={bodyPath(0)} fill="var(--ghost)" /><g className="gf" fill="var(--hole)">{EYES.map(([x, d]) => <path key={x} className="ge" d={eyePath(x, d, asleep ? 0 : 1)} />)}</g></svg>;
}
export const Mark = ({ className = "" }: { className?: string }) => <svg className={className} viewBox="10 14 380 392" aria-hidden="true"><path d={bodyPath(0)} fill="var(--ghost)" /><path d="M116 118l78-4c0 32-16 51-38 51s-40-20-40-47zM298 118l-78-4c0 32 16 51 38 51s40-20 40-47z" fill="var(--hole)" /></svg>;
