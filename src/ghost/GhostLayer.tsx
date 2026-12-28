import { useEffect, useRef, useState } from "react";
import type { Ghost, Pose, Reaction } from "./ghost";
let ghost: Ghost | null = null;
/** Lets any part of the page make the ghost respond. Safe to call when it is not there. */
export const react = (r: Reaction) => ghost?.react(r);

/** An empty space the ghost can stand in. It flies to whichever one is nearest the middle of the screen. */
export const Spot = ({ pose = "idle", className = "" }: { pose?: Pose; className?: string }) => <div data-ghost={pose} className={className} aria-hidden="true" />;

export function GhostLayer() {
  const ref = useRef<HTMLCanvasElement>(null);
  const [on, setOn] = useState(false);
  useEffect(() => {
    let raf = 0, dead = false, last = 0, cur: Element | null = null, since = 9;
    const c = ref.current!, still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    let g: Ghost | null = null;
    const size = () => g?.setSize(c.clientWidth, c.clientHeight);
    const place = () => {
      let best: Element | null = null, bd = Infinity, br: DOMRect | null = null;
      for (const s of document.querySelectorAll("[data-ghost]")) { const r = s.getBoundingClientRect(); if (!r.height) continue; const d = Math.abs(r.top + r.height / 2 - innerHeight / 2); if (d < bd) { bd = d; best = s; br = r; } }
      if (!g || !best || !br) return;
      if (best !== cur) { if (cur) since = 0; cur = best; g.setPose((best as HTMLElement).dataset.ghost as Pose); }
      const wide = cur === null ? false : /hello|present/.test((cur as HTMLElement).dataset.ghost!);
      // a raised hand needs room at the side
      const tall = Math.min(br.height, br.width * (wide ? 1.05 : 1.3));
      g.goTo(br.left + br.width / 2 - (/hello/.test((best as HTMLElement).dataset.ghost!) ? tall * 0.05 : 0), br.top + br.height / 2, tall);
    };
    const loop = (t: number) => {
      raf = requestAnimationFrame(loop);
      if (!g || document.hidden) { last = t; return; }
      const dt = Math.min(0.05, (t - last) / 1000); last = t; since += dt;
      place();
      g.frame(dt, since < 1.4 ? 3.6 + since * 6 : 16);
    };
    const move = (e: PointerEvent) => g?.point(e.clientX, e.clientY);
    const tap = (e: PointerEvent) => { if (g?.over(e.clientX, e.clientY) && !(e.target as Element).closest("a,button,input,textarea,summary")) g.react("giggle"); };
    void import("./ghost").then(({ createGhost }) => {
      if (dead) return;
      try { g = createGhost(c); } catch (e) { console.warn("3D is unavailable:", (e as Error).message); return; }
      ghost = g; size(); place(); g.settle(150); g.frame(0); setOn(true);
      if (still) { const f = () => { place(); g?.frame(0, 1e6); }; addEventListener("scroll", f, { passive: true }); return; }
      last = performance.now(); raf = requestAnimationFrame(loop);
    });
    const ro = new ResizeObserver(size); ro.observe(c);
    if (!still) { addEventListener("pointermove", move, { passive: true }); addEventListener("pointerdown", tap); }
    return () => { dead = true; cancelAnimationFrame(raf); ro.disconnect(); removeEventListener("pointermove", move); removeEventListener("pointerdown", tap); g?.dispose(); if (ghost === g) ghost = null; };
  }, []);
  return <canvas ref={ref} className="ghost" style={{ opacity: on ? 1 : 0 }} aria-hidden="true" />;
}
