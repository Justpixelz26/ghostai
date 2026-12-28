import { useEffect, useRef, useState } from "react";
import { Link } from "wouter";
import { ROADMAP, SITE } from "../config";
import { fit, LOCAL_MODELS, probe, type Device } from "../lib/models";
import { CHAPTERS } from "../scene/chapters";
import type { Stage } from "../scene/stage";
import { Copy } from "../app/ui";

const NAMES = ["Start", "Ghost Network", "Ghost Agents", "Ghost Vault", "NEAR technology", "Roadmap and funding", "Launch"];
const ids = ["start", "network", "agents", "vault", "near", "roadmap", "launch"];

function useStage() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [shown, setShown] = useState(false);
  const [at, setAt] = useState(0);
  useEffect(() => {
    let stage: Stage | null = null, raf = 0, dead = false, target = 0, cur = -1, last = 0;
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const secs = [...document.querySelectorAll<HTMLElement>(".chapter")];
    const measure = () => {
      const y = scrollY;
      let p = CHAPTERS - 1;
      for (let i = 0; i < secs.length - 1; i++) { const a = secs[i].offsetTop, b = secs[i + 1].offsetTop; if (y < b) { p = i + Math.max(0, (y - a) / (b - a)); break; } }
      target = still ? Math.round(p) : p;
      setAt(Math.round(p));
      // Each chapter holds its words while the cloth rests, then clears them while the cloth is in the air.
      secs.forEach((s, i) => {
        const d = Math.abs(p - i), o = still ? 1 : Math.min(1, Math.max(0, (0.34 - d) / 0.16));
        s.style.setProperty("--o", o.toFixed(3));
        s.style.setProperty("--v", o > 0.02 ? "visible" : "hidden");
      });
    };
    const c = canvas.current!;
    const size = () => { stage?.setSize(c.clientWidth, c.clientHeight); measure(); };
    const loop = (t: number) => {
      raf = requestAnimationFrame(loop);
      if (!stage || document.hidden) return;
      const dt = Math.min(0.05, (t - last) / 1000); last = t;
      cur = cur < 0 || still ? target : cur + (target - cur) * (1 - Math.exp(-dt * 9));
      stage.setProgress(cur);
      stage.render(still ? 0 : t / 1000, dt);
    };
    let drag: number | null = null;
    const down = (e: PointerEvent) => { if (e.pointerType === "mouse" && e.button === 0) { drag = e.clientX; c.setPointerCapture(e.pointerId); } };
    const move = (e: PointerEvent) => {
      if (!stage) return;
      if (drag !== null) { stage.turn((drag - e.clientX) * 0.005); drag = e.clientX; }
      const r = c.getBoundingClientRect();
      stage.point(((e.clientX - r.left) / r.width) * 2 - 1, -(((e.clientY - r.top) / r.height) * 2 - 1));
    };
    const up = () => { drag = null; stage?.release(); };
    void (async () => {
      try {
        const { createStage } = await import("../scene/stage");
        if (dead) return;
        stage = createStage(c, { pixelRatio: Math.min(devicePixelRatio || 1, innerWidth < 700 ? 1.5 : 1.75) });
        size();
        await stage.loadFirst();
        if (dead) return;
        stage.setProgress(0); stage.render(0); setShown(true);
        raf = requestAnimationFrame(loop);
        await stage.loadRest();
      } catch (e) { console.warn("3D scene unavailable:", (e as Error).message); }
    })();
    const ro = new ResizeObserver(size); ro.observe(c);
    addEventListener("scroll", measure, { passive: true });
    c.addEventListener("pointerdown", down); addEventListener("pointermove", move); addEventListener("pointerup", up); addEventListener("pointercancel", up);
    measure();
    return () => { dead = true; cancelAnimationFrame(raf); ro.disconnect(); removeEventListener("scroll", measure); removeEventListener("pointermove", move); removeEventListener("pointerup", up); removeEventListener("pointercancel", up); stage?.dispose(); };
  }, []);
  return { canvas, shown, at };
}

function DeviceCheck() {
  const [d, setD] = useState<Device | "busy" | null>(null);
  if (!d) return <button className="btn btn-side" onClick={() => { setD("busy"); void probe().then(setD); }}>Check this device</button>;
  if (d === "busy") return <p role="status">Checking…</p>;
  const best = LOCAL_MODELS.filter((m) => fit(m, d).fit === "good").sort((a, b) => b.memF16 - a.memF16)[0];
  return (
    <div role="status" className="text-text">
      {best ? <p><strong className="font-semibold">Yes, it can run here.</strong> The largest model that should run well on this device is {best.name}, a {(best.size / 1000).toFixed(1)} GB download.</p>
        : <p><strong className="font-semibold">Not in this browser.</strong> {d.reason ?? "This device has too little graphics memory."} You can still use agents without a model, Ollama on a computer, or your own NEAR AI Cloud key.</p>}
    </div>
  );
}

export function Landing() {
  const { canvas, shown, at } = useStage();
  const go = (i: number) => document.getElementById(ids[i])!.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  return (
    <>
      <canvas ref={canvas} className="stage" aria-hidden="true" />
      <div className="poster" style={{ opacity: shown ? 0 : 1, pointerEvents: "none" }} aria-hidden="true" />
      <header className="fixed inset-x-0 top-0 z-10 flex items-center justify-between gap-4 px-[clamp(1.25rem,6vw,6.5rem)] py-4">
        <a href="/" className="text-[1.3rem] font-semibold tracking-[-0.03em]">{SITE.name}</a>
        <nav className="flex items-center gap-1 sm:gap-4" aria-label="Main">
          <Link href="/docs" className="btn btn-sm !px-2">Docs</Link>
          <Link href="/app/treasury" className="btn btn-sm hidden !px-2 sm:inline-flex">Treasury</Link>
          {SITE.xHandle && <a className="btn btn-sm !px-2" href={`https://x.com/${SITE.xHandle}`} rel="noopener noreferrer" target="_blank">X</a>}
          <Link href="/app" className="btn btn-sm btn-side">Launch</Link>
        </nav>
      </header>
      <main className="relative">
        <section className="chapter" id="start"><div><div className="words">
          <h1 className="display">Intelligence without exposure.</h1>
          <p className="lede mt-6">Private AI chat and agents for Solana. The model runs on your own device, so your words stay with you.</p>
          <div className="mt-8 flex flex-wrap items-center gap-x-5 gap-y-3">
            <Link href="/app" className="btn btn-main min-h-12 px-6 text-[1.05rem]">Launch {SITE.name}</Link>
            <button className="btn btn-text" onClick={() => go(1)}>Explore the technology</button>
          </div>
          {SITE.contractAddress && <div className="mt-8"><Copy text={SITE.contractAddress} label={`$${SITE.ticker} contract address`} /></div>}
        </div></div></section>

        <section className="chapter right" id="network"><div><div className="words">
          <h2 className="head">The model comes to you.</h2>
          <p className="lede mt-5">Pick an open model in Ghost Network. It downloads once, then answers inside your browser. There is no account, no API bill, and no server reading along.</p>
          <p className="mt-4 text-soft">On a computer with Ollama, you can use the larger models you already have.</p>
          <div className="mt-6"><DeviceCheck /></div>
        </div></div></section>

        <section className="chapter" id="agents"><div><div className="words">
          <h2 className="head">Agents that ask first.</h2>
          <p className="lede mt-5">Give an agent a job, its tools and its limits. It works in steps you can watch, and it stops for your yes when you want it to.</p>
          <dl className="mt-6 grid gap-3">
            {[["Ghost Analyst", "Reads a token's market, liquidity and holders"], ["Ghost Watcher", "Tracks wallets and reports large moves"], ["Ghost Researcher", "Compares projects and public sources"], ["Ghost Sentinel", "Checks who can mint, freeze or dump"]].map(([a, b]) => <div key={a}><dt className="font-semibold">{a}</dt><dd className="text-soft">{b}</dd></div>)}
          </dl>
        </div></div></section>

        <section className="chapter right" id="vault"><div><div className="words">
          <h2 className="head">Only you can open it.</h2>
          <p className="lede mt-5">Chats, agent memory and agent wallets are encrypted and kept in your browser. Set a passphrase, and nobody opens them without it, including us.</p>
          <p className="mt-4 text-soft">You can read what an agent remembers, delete any of it, or take an encrypted copy with you. Solana itself is public: anything a wallet does on-chain can be seen by everyone.</p>
        </div></div></section>

        <section className="chapter" id="near"><div><div className="words">
          <h2 className="head">Bigger models, still sealed.</h2>
          <p className="lede mt-5">For harder questions, connect your own NEAR AI Cloud key. Your browser checks the hardware first, then encrypts your prompt so it opens only inside the sealed machine that runs the model.</p>
          <p className="mt-4 text-soft">Agents can also run on IronClaw, the open-source agent runtime from NEAR AI, installed on your own computer. {SITE.name} is independent and not affiliated with NEAR.</p>
        </div></div></section>

        <section className="chapter right" id="roadmap"><div><div className="words">
          <h2 className="head">One step is built. Four wait for funding.</h2>
          <p className="lede mt-5">Creator fees from the {SITE.name} token are meant to pay for the next steps. The first one works without them.</p>
          <ol className="mt-6 grid gap-2.5">
            {ROADMAP.map((r) => <li key={r.name} className="flex items-baseline justify-between gap-4"><span><strong className="font-semibold">{r.name}</strong> <span className="hidden text-soft sm:inline">{r.summary.split(".")[0]}.</span></span><span className={`shrink-0 text-[.95rem] ${r.status === "Available" ? "text-good" : "text-soft"}`}>{r.status}</span></li>)}
          </ol>
          <Link href="/app/treasury" className="btn btn-text mt-5 !px-0">See the treasury</Link>
        </div></div></section>

        <section className="chapter mid" id="launch"><div><div className="words">
          <h2 className="head">Nothing left behind.</h2>
          <p className="lede mx-auto mt-5 max-w-md">Erase your data and it is gone. There was never a copy under here.</p>
          <Link href="/app" className="btn btn-main mt-7 min-h-12 px-6 text-[1.05rem]">Launch {SITE.name}</Link>
          <p className="mx-auto mt-6 max-w-md text-[.9rem] text-soft">Not connected to ghostai.fi or to other tokens with a similar name. <Link className="link" href="/docs">Docs</Link></p>
        </div></div></section>
      </main>
      <nav className="map" aria-label="Chapters">{NAMES.map((n, i) => <a key={n} href={`#${ids[i]}`} aria-label={n} title={n} aria-current={at === i ? "true" : undefined} onClick={(e) => { e.preventDefault(); go(i); }}><i /></a>)}</nav>
    </>
  );
}
