import { useEffect, type ReactNode, type RefObject } from "react";
import { Mark } from "../ghost/Mark";
export const clamp = (x: number) => Math.max(0, Math.min(1, x));
export const ease = (x: number) => { const v = clamp(x); return v * v * (3 - 2 * v); };
export const mix = (a: number, b: number, k: number) => a + (b - a) * k;
/** A phone with a front, a back and real thickness, so it can turn all the way around. */
export const Phone = ({ children }: { children?: ReactNode }) => (
  <div className="ph-w"><div className="ph">
    {Array.from({ length: 11 }, (_, i) => <i key={i} className="ph-e" style={{ transform: `translateZ(${i * 1.5 - 7.5}px)` }} />)}
    <div className="ph-f"><div className="ph-s">{children}</div></div>
    <div className="ph-b"><span className="ph-c"><b /><b /></span><Mark className="ph-m" /></div>
  </div></div>
);
/** Calls draw with the scroll position inside a tall section, in heights of its pinned part (not the window, which changes when a phone hides its address bar), smoothed so the motion never jumps. */
export function useScrub(ref: RefObject<HTMLElement | null>, draw: (u: number, el: HTMLElement) => void) {
  useEffect(() => {
    const el = ref.current!, still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const pin = el.firstElementChild as HTMLElement;
    let raf = 0, cur = -1, last = 0, live = false;
    const aim = () => Math.max(0, Math.min(el.offsetHeight / pin.offsetHeight - 1, -el.getBoundingClientRect().top / pin.offsetHeight));
    const loop = (n: number) => { raf = live ? requestAnimationFrame(loop) : 0; const dt = Math.min(0.05, (n - last) / 1000 || 0.016); last = n; const a = aim(), old = cur; cur = cur < 0 || still ? a : cur + (a - cur) * (1 - Math.exp(-dt * 13)); if (Math.abs(a - cur) < 0.0004) cur = a; if (cur !== old) draw(cur, el); };
    const again = () => { if (cur < 0) cur = aim(); draw(cur, el); };
    const io = new IntersectionObserver(([e]) => { live = e.isIntersecting; if (live && !raf) raf = requestAnimationFrame(loop); }, { rootMargin: "30%" }); io.observe(el);
    addEventListener("resize", again); draw(aim(), el);
    return () => { live = false; cancelAnimationFrame(raf); io.disconnect(); removeEventListener("resize", again); };
  }, []);
}
/** Places the phone, and opens the page inside its screen. `zoom` is 0 for a phone and 1 when the screen fills the window. */
export function pose(el: HTMLElement, o: { turn: number; tip: number; size: number; zoom: number; centre: number; page: number; lift?: number }) {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) o = { ...o, turn: 0, tip: 0, zoom: Math.round(o.zoom), page: Math.round(o.zoom) };
  const ph = el.querySelector<HTMLElement>(".ph")!, w = el.querySelector<HTMLElement>(".ph-w")!, sc = el.querySelector<HTMLElement>(".ph-s")!, door = el.querySelector<HTMLElement>(".door")!, inn = door.firstElementChild as HTMLElement;
  const pin = door.getBoundingClientRect(), r = w.getBoundingClientRect(), W = pin.width, H = pin.height;
  const full = Math.max(W / sc.offsetWidth, H / sc.offsetHeight) * 1.03, s = o.size * Math.exp(Math.log(full / o.size) * o.zoom);
  const dx = (pin.left + W / 2 - (r.left + r.width / 2)) * o.centre, dy = (pin.top + H / 2 - (r.top + r.height / 2)) * o.centre + (o.lift ?? 0);
  ph.style.transform = `translate(${dx.toFixed(2)}px, ${dy.toFixed(2)}px) scale(${s.toFixed(4)}) rotateX(${o.tip.toFixed(2)}deg) rotateY(${o.turn.toFixed(2)}deg)`;
  ph.style.visibility = o.zoom > 0.995 ? "hidden" : "visible";
  door.style.opacity = `${o.page}`; door.style.visibility = o.page > 0 ? "visible" : "hidden";
  if (o.page > 0) {
    const sw = sc.offsetWidth * s, sh = sc.offsetHeight * s, cx = r.left + r.width / 2 + dx - pin.left, cy = r.top + r.height / 2 + dy - pin.top, k = o.zoom > 0.995 ? 0 : 1, t = Math.max(0, cy - sh / 2) * k, l = Math.max(0, cx - sw / 2) * k, b = Math.max(0, H - cy - sh / 2) * k, q = Math.max(0, W - cx - sw / 2) * k;
    door.style.clipPath = `inset(${t.toFixed(1)}px ${q.toFixed(1)}px ${b.toFixed(1)}px ${l.toFixed(1)}px round ${(parseFloat(getComputedStyle(sc).borderTopLeftRadius) * s * (1 - o.zoom)).toFixed(1)}px)`;
    const f = Math.min(1, sw / W); inn.style.transform = `translate(${(cx - W / 2).toFixed(1)}px, ${(cy - H / 2).toFixed(1)}px) scale(${mix(f, 1, o.zoom > 0.995 ? 1 : 0).toFixed(4)})`;
  }
}
