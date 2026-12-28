import { Eye, FileSearch, LineChart, ScanSearch } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Link } from "wouter";
import { Copy } from "../app/ui";
import { ROADMAP, SITE } from "../config";
import { EYES, Ghost, Mark, mood } from "../ghost/Ghost";
import { Fits, Journey, LiveLook, Trick, VaultLock } from "./live";
import { Light, Rise, through, useSmooth } from "./motion";
import { AskScreen, CheckScreen, HeroChat, LimitScreen, LockScreen, Phone, SendScreen, WatchScreen } from "./screens";

const TOUR = [
  { t: "Ask in private.", d: "Pick an open model. It downloads once, then answers inside your browser with no account and no bill.", S: AskScreen },
  { t: "Check before you buy.", d: "Sentinel reads the token on Solana and tells you who can mint more, who can freeze it and who holds the most.", S: CheckScreen },
  { t: "Watch the wallets.", d: "Watcher checks up to five wallets on a schedule and reports large moves. It doesn't even need an AI model.", S: WatchScreen },
  { t: "Set the limits.", d: "Allow a tool, ask every time, or switch it off. Ordinary code enforces it, so the agent can't talk its way out.", S: LimitScreen },
  { t: "Lock it all away.", d: "Chats, agent notes and agent wallets are encrypted on your device. Your passphrase is the only way in.", S: LockScreen },
  { t: "Send it yourself.", d: "An agent can prepare a transfer if you let it. It can't sign one. The last step is always yours.", S: SendScreen },
];
const FAQ: [string, string][] = [
  ["What does it cost?", "Nothing. There is no account and no subscription. You pay only for things you choose to add, such as your own NEAR AI Cloud key or a Solana network fee."],
  ["Can an agent spend my SOL?", "No. If you allow it, an agent can prepare a transfer. It cannot sign or send one. You do that yourself."],
  ["Does it work on a phone?", "Agents do, because they can collect data without a model. Most models are too large for a phone, so private chat works best on a computer."],
  ["Is a small model as good as the big ones?", "No. A model that fits in a browser is weaker and can be confidently wrong. Check anything that matters."],
  ["Do agents keep working when I close the tab?", "Not yet. Agents in the browser stop when the app closes. Agents that run all day are on the roadmap and need funding."],
  ["Has the code been audited?", "No. It has not had a professional security audit. The docs list the known risks."],
  ["Is this ghostai.fi?", "No. That is a separate project, a mobile wallet. We are not connected to it, or to other tokens with a similar name."],
];
const Launch = ({ children = "Launch app" }: { children?: string }) => <Link href="/app" className="btn btn-main btn-lg">{children}</Link>;

/** On phones the ghost and its chat first slide up into full view. */
const lift = (v: number) => { const x = Math.min(1, v / 0.17); return x * x * (3 - 2 * x); };
/** The hero. Scrolling flies into the ghost's left eye, and the rest of the site is inside. */
function Hero() {
  const sec = useRef<HTMLElement>(null), p = useRef(0);
  useEffect(() => {
    const el = sec.current!, copy = el.querySelector<HTMLElement>(".h-copy")!, win = el.querySelector<HTMLElement>(".h-win")!, inn = el.querySelector<HTMLElement>(".h-in")!;
    const f = () => {
      const v = (p.current = through(el)), small = innerWidth <= 860, A = lift(v), c = small ? Math.min(1, v / 0.15) : Math.min(1, v / 0.3), a = small ? Math.max(0, Math.min(1, (v - 0.36) / 0.14)) : c, b = Math.max(0, Math.min(1, (v - 0.66) / 0.14));
      copy.style.opacity = `${1 - c}`; copy.style.transform = `translateY(${-c * 70}px)`; copy.style.visibility = c >= 1 ? "hidden" : "visible";
      win.style.opacity = `${1 - a * a}`; win.style.transform = `translateY(${a * 45 - (small ? A * 37 : 0)}svh) scale(${1 - a * 0.12})`; win.style.visibility = a >= 1 ? "hidden" : "visible";
      inn.style.opacity = `${b}`; inn.style.transform = `scale(${0.86 + b * 0.14})`;
    };
    f(); addEventListener("scroll", f, { passive: true }); addEventListener("resize", f);
    return () => { removeEventListener("scroll", f); removeEventListener("resize", f); };
  }, []);
  const view = (w: number, h: number) => {
    const wide = w > 860, r = h / w, z = Math.max(0, Math.min(1, wide ? (p.current - 0.04) / 0.66 : (p.current - 0.38) / 0.34)), e = z * z * (3 - 2 * z);
    // the ghost starts large at the right on computers, and across the width on phones
    const w0 = wide ? Math.max(560, 372 / Math.max(0.5, r) * 1.02) : 330, cx = wide ? 207 - w0 * 0.215 : 207, cy = wide ? 14 + (w0 * r) / 2 - w0 * r * 0.1 : 22 + w0 * r * (0.5 - (h < 740 ? 0.52 : 0.49) + 0.37 * lift(p.current));
    const s = Math.exp(Math.log(Math.min(22, 21 / r) / w0) * e), W = w0 * s, X = EYES[0][0] + (cx - EYES[0][0]) * s, Y = 137 + (cy - 137) * s;
    return `${X - W / 2} ${Y - (W * r) / 2} ${W} ${W * r}`;
  };
  return (
    <section ref={sec} className="hero" id="start"><div className="h-pin">
      <Ghost className="h-ghost" view={view} calm={() => Math.max(0, Math.min(1, innerWidth > 860 ? p.current * 7 : (p.current - 0.3) * 9))} />
      <div className="wrap h-copy"><Rise as="h1" className="display" now>{"It knows. It\u00a0won't\u00a0tell."}</Rise><p className="lede">Private AI chat and Solana agents that run on your own device.</p><div className="acts"><Launch /><a className="btn btn-side btn-lg" href="#tour">See it work</a></div>{SITE.contractAddress && <div className="mt-6"><Copy text={SITE.contractAddress} label={`$${SITE.ticker} contract address`} /></div>}</div>
      <div className="h-win"><HeroChat onAct={(ok) => mood(ok ? "nod" : "shake")} /></div>
      <p className="h-in display" aria-hidden="true">Come inside.</p>
    </div></section>
  );
}
function Tour() {
  const sec = useRef<HTMLElement>(null), [i, setI] = useState(-1), [seen, setSeen] = useState(false);
  useEffect(() => {
    const el = sec.current!, f = () => { const r = el.getBoundingClientRect(); setSeen(r.top < innerHeight * 0.55 && r.bottom > 0); setI(Math.min(TOUR.length - 1, Math.floor(through(el) * TOUR.length))); };
    f(); addEventListener("scroll", f, { passive: true }); return () => removeEventListener("scroll", f);
  }, []);
  const go = (n: number) => { const el = sec.current!; scrollTo({ top: el.offsetTop + ((n + 0.45) / TOUR.length) * (el.offsetHeight - innerHeight), behavior: "smooth" }); };
  return (
    <section ref={sec} className="tour" id="tour" style={{ height: `${TOUR.length * 85 + 100}svh` }}><div className="t-pin wrap">
      <ol className="t-list">{TOUR.map((s, n) => <li key={s.t} data-on={n === i}><button onClick={() => go(n)}><h2>{s.t}</h2></button><div><p>{s.d}</p></div></li>)}</ol>
      <Phone className="t-phone">{TOUR.map(({ S, t }, n) => <div key={t} className="scr" data-on={n === i} data-past={n < i}><S on={seen && n === i} /></div>)}</Phone>
      <div className="t-dots" aria-hidden="true">{TOUR.map((s, n) => <i key={s.t} data-on={n === i} />)}</div>
    </div></section>
  );
}

export function Landing() {
  useSmooth();
  return (
    <div className="site">
      <header className="nav"><div><a href="/" className="brand"><Mark />{SITE.name}</a>
        <nav aria-label="Main"><a href="#tour">App</a><a href="#agents">Agents</a><a href="#vault">Vault</a><Link href="/docs">Docs</Link><Link href="/app/treasury">Treasury</Link>{SITE.xHandle && <a href={`https://x.com/${SITE.xHandle}`} rel="noopener noreferrer" target="_blank">X</a>}</nav>
        <Link href="/app" className="btn btn-main btn-sm">Launch app</Link></div></header>
      <main>
        <Hero />
        <section className="wrap say-it"><Light className="big">Most AI apps send every word you type to a company's server. GhostAi brings the model to you, so your questions can stay on your own device.</Light></section>
        <Tour />

        <section className="ice" id="private"><div className="wrap"><div className="i-head"><Rise className="head">Who gets to read it?</Rise><p className="lede">Type a question, then switch between the three and follow it.</p></div><Journey /></div></section>

        <section className="wrap sect agents" id="agents">
          <div className="s-head"><Rise className="head">Four agents. Each knows one job.</Rise><p className="lede">Start with these or write your own. You choose the tools, the steps and how long it may run.</p></div>
          <div className="bento">
            <article className="b1"><span className="ic"><LineChart /></span><h3>Analyst</h3><p>Reads price, liquidity and the largest holders, then writes a short report.</p><LiveLook /></article>
            <article className="b2"><span className="ic"><ScanSearch /></span><h3>Sentinel</h3><p>Looks for the ways a token could hurt you.</p><ul className="flags"><li><i className="g" />Can't mint more</li><li><i className="y" />Can freeze wallets</li><li><i className="g" />Pools look deep</li></ul></article>
            <article className="b3"><span className="ic"><Eye /></span><h3>Watcher</h3><p>Checks wallets on a schedule and speaks up when one moves.</p><div className="pulse" aria-hidden="true"><i /><i /><i /><i /><i /><i /><i /><i /><i /><i /><i /><i /><i /><i /><i /><i /><i /><i /></div></article>
            <article className="b4"><span className="ic"><FileSearch /></span><h3>Researcher</h3><p>Compares projects using their code, docs and public discussion. It names every source.</p><ul className="src"><li>Code</li><li>Documentation</li><li>Discussion</li><li>Protocol data</li></ul></article>
          </div>
        </section>

        <section className="face" id="limits"><div className="wrap"><Rise className="head">Go on. Try to talk it into something.</Rise><Ghost className="f-ghost" /><Trick /></div></section>

        <section className="wrap sect two" id="vault"><div><Rise className="head">Lock it, and even we can't look.</Rise><p className="lede">Write a note, make up a passphrase and lock it. This is the vault's real encryption, running in this page.</p><p className="fine">In the app you also get a recovery code. Lose both and nobody can open it for you.</p></div><VaultLock /></section>

        <section className="wrap sect two flip" id="models"><div><Rise className="head">Download a mind. Keep it.</Rise><p className="lede">The models are open and yours to keep. On a computer you can also use the larger ones you already have in Ollama.</p></div><Fits /></section>

        <section className="ice sealed" id="near"><div className="wrap two"><div><Rise className="head">Big questions go to a sealed machine.</Rise><p className="lede">Too much for your device? Add your own NEAR AI Cloud key. You pay NEAR AI directly.</p><p className="fine">{SITE.name} is independent and not affiliated with NEAR.</p></div><ol>{[["The machine proves what it is.", "Your browser checks signed evidence from the Intel and NVIDIA hardware. If that fails, nothing is sent."], ["Your words are locked for it alone.", "The network in between carries only scrambled text."], ["The answer comes back signed.", "It says verified only when both checks pass."]].map(([a, b], i) => <li key={a}><span>{i + 1}</span><div><b>{a}</b><p>{b}</p></div></li>)}</ol></div></section>

        <section className="wrap sect" id="honest"><Rise className="head">What it can't hide.</Rise><div className="cant">{[["Solana is public.", "Anyone can see what a wallet does. We can't make transactions anonymous."], ["Lookups leave your device.", "A token's address goes to the source an agent reads. Each permission names it."], ["Downloads are visible.", "Models come from Hugging Face, which sees the request."]].map(([a, b]) => <div key={a}><h3>{a}</h3><p>{b}</p></div>)}</div></section>

        <section className="wrap sect road" id="roadmap"><div className="s-head"><Rise className="head">One step is built. Four wait for funding.</Rise><p className="lede">Creator fees from the {SITE.name} token are meant to pay for the rest. What works today works without them.</p></div>
          <ol>{ROADMAP.map((r) => <li key={r.name} data-done={r.status === "Available"}><h3>{r.name}</h3><p>{r.summary}</p><span>{r.status}</span></li>)}</ol><Link href="/app/treasury" className="btn btn-side">See the treasury</Link></section>

        <section className="wrap sect two top" id="questions"><Rise className="head">Fair questions.</Rise><div className="faq">{FAQ.map(([q, a]) => <details key={q}><summary>{q}</summary><p>{a}</p></details>)}</div></section>

        <section className="finale" id="launch"><div className="wrap"><Rise className="display">Tell it anything.</Rise><Launch /></div><Ghost className="e-ghost" /></section>
      </main>
      <footer><div className="wrap"><p>{SITE.name}. Nothing here is investment advice.</p><nav aria-label="Footer"><Link href="/docs">Docs</Link><Link href="/app/treasury">Treasury</Link><Link href="/app">App</Link></nav></div></footer>
    </div>
  );
}
