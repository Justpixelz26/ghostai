import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import Lenis from "lenis";
import { useEffect, useRef, type ElementType } from "react";
gsap.registerPlugin(ScrollTrigger);
export const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
/** Even wheel scrolling on computers. Phones keep their own. */
export function useSmooth() {
  useEffect(() => {
    if (calm() || !matchMedia("(pointer: fine)").matches) return;
    const l = new Lenis({ lerp: 0.11, anchors: { offset: -64 } }), f = (t: number) => l.raf(t * 1000);
    l.on("scroll", ScrollTrigger.update); gsap.ticker.add(f); gsap.ticker.lagSmoothing(0);
    return () => { gsap.ticker.remove(f); l.destroy(); };
  }, []);
}
/** Headline words slide up out of a clipped line, once. */
export function Rise({ as: T = "h2", children, now }: { as?: ElementType; children: string; now?: boolean }) {
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    if (calm()) return;
    const c = gsap.context(() => { gsap.from(".rw > span", { yPercent: 110, duration: 0.85, ease: "power3.out", stagger: 0.045, delay: now ? 0.1 : 0, scrollTrigger: now ? undefined : { trigger: ref.current!, start: "top 88%" } }); }, ref);
    return () => c.revert();
  }, []);
  return <T ref={ref} aria-label={children}>{children.split(" ").map((w, i) => <span key={i} aria-hidden="true"><span className="rw"><span>{w}</span></span>{" "}</span>)}</T>;
}
