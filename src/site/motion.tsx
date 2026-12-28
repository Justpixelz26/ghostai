import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import Lenis from "lenis";
import { useEffect, useRef, type ElementType } from "react";
gsap.registerPlugin(ScrollTrigger);
export const calmMotion = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
/** Even wheel scrolling on computers. Phones keep their own scrolling. */
export function useSmooth() {
  useEffect(() => {
    if (calmMotion() || !matchMedia("(pointer: fine)").matches) return;
    const l = new Lenis({ lerp: 0.12, anchors: true }), f = (t: number) => l.raf(t * 1000);
    l.on("scroll", ScrollTrigger.update); gsap.ticker.add(f); gsap.ticker.lagSmoothing(0);
    return () => { gsap.ticker.remove(f); l.destroy(); };
  }, []);
}
/** A headline whose words rise into place the first time it is seen. */
export function Rise({ as: T = "h2", className = "", children, now }: { as?: ElementType; className?: string; children: string; now?: boolean }) {
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    if (calmMotion()) return;
    const c = gsap.context(() => { gsap.from(".rw > span", { yPercent: 112, rotate: 5, duration: 0.95, ease: "power4.out", stagger: 0.055, delay: now ? 0.15 : 0, scrollTrigger: now ? undefined : { trigger: ref.current!, start: "top 86%" } }); }, ref);
    return () => c.revert();
  }, []);
  return <T ref={ref} className={className} aria-label={children}>{children.split(" ").map((w, i) => <span key={i} aria-hidden="true"><span className="rw"><span>{w}</span></span>{" "}</span>)}</T>;
}
/** A paragraph that lights up as it is read. */
export function Light({ children, className = "" }: { children: string; className?: string }) {
  const ref = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    if (calmMotion()) return;
    const c = gsap.context(() => { gsap.fromTo(".lw", { opacity: 0.16 }, { opacity: 1, stagger: 0.1, ease: "none", scrollTrigger: { trigger: ref.current!, start: "top 78%", end: "bottom 48%", scrub: 0.4 } }); }, ref);
    return () => c.revert();
  }, []);
  return <p ref={ref} className={className}>{children.split(" ").map((w, i) => <span key={i} className="lw">{w} </span>)}</p>;
}
/** 0 to 1 through a tall section with a pinned inside. */
export const through = (el: HTMLElement) => { const r = el.getBoundingClientRect(); return Math.max(0, Math.min(1, -r.top / Math.max(1, r.height - innerHeight))); };
