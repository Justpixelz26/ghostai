import { Link } from "wouter";
import Contract from "../app/Contract";
import { CLOSED_AI, ROADMAP, SITE } from "../config";
import { Mark } from "../ghost/Mark";
import { Spot, Stage } from "../ghost/Stage";
import { Ask } from "./Ask";
import { TokenCheck } from "./Check";
import { Rise, useSmooth } from "./motion";
import { Fits, Inject, Journey, LockNote, Rules } from "./Tools";
import { Outro, Tour } from "./Tour";

const SOURCES = [["DEX Screener", "Prices and pools"], ["Solana RPC", "Tokens and wallets"], ["GitHub", "Code and READMEs"], ["DefiLlama", "Value locked"], ["Hacker News", "Discussion"], ["Wikipedia", "Background"]];
const FAQ: [string, string][] = [
  ["What does it cost?", "Nothing. There is no subscription. The free cloud AI needs a wallet sign-in, which costs nothing. You pay only for things you add yourself, such as a NEAR AI Cloud key or a Solana network fee."],
  ["Can an agent spend my SOL?", "No. If you allow it, an agent can prepare a transfer. It cannot sign or send one."],
  ["Does it work on a phone?", "Agents and token checks do. For private chat, open the site in a wallet app such as Phantom and use the free cloud AI. Models that run on the device mostly need a computer."],
  ["Are small models any good?", "They are fine for everyday questions and weaker than the large online ones. They can be confidently wrong, so check anything that matters."],
  ["Do agents run when the tab is closed?", !CLOSED_AI ? "A Watcher can. Turn it on and our server checks its wallets every 10 minutes and sends you an alert. Other agents stop when the app closes." : "Yes, if you turn it on. A Watcher checks wallets every 10 minutes and sends alerts. Any other agent can write you a report once a day. For that our server has to read the task while it works. Everything else stops when you close the app."],
  ["Has the code been audited?", "No. It has not had a professional security audit. The docs list the known risks."],
  ["Is this ghostai.fi?", "No. That is a separate project. We are not connected to it, or to other tokens with a similar name."],
];

export function Landing() {
  useSmooth();
  return (
    <div className="site"><Stage />
      <header className="top"><div className="wrap"><a href="/" className="brand"><Mark />{SITE.name}</a><nav aria-label="Main"><a href="#app">The app</a><a href="#privacy">Privacy</a><a href="#solana">Solana</a><Link href="/docs">Docs</Link><Link href="/app/treasury">Treasury</Link></nav><div className="flex items-center gap-2">{SITE.xHandle && <a className="grid size-11 place-items-center text-soft hover:text-text" href={`https://x.com/${SITE.xHandle}`} rel="noopener noreferrer" target="_blank" aria-label={`${SITE.name} on X`}><svg width="19" height="19" viewBox="0 0 24 24" fill="currentColor" aria-hidden><path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" /></svg></a>}<Link href="/app" className="btn btn-main btn-sm">Open app</Link></div></div></header>
      <main>
        <section className="hero wrap"><Spot shape="ghost" className="hero-o" /><div className="hero-c">
          <Rise as="h1" now>Private AI that runs on your device</Rise>
          <p className="lead">Chat about anything without handing it to an AI company. When you want more, give the work to an agent. Free, with no account.</p>
          {SITE.contractAddress && <div className="hero-ca"><Contract /></div>}
          <Ask />
        </div></section>

        <Tour />

        <section className="lite" id="tools"><div className="wrap">
          <div className="bento">
            <article className="c5"><h3>Models you can keep</h3><p>Download one once. It answers in your browser from then on.</p><Fits /></article>
            <article className="c7 dark"><h3>Lock a note</h3><p>Real AES-256, the same as your saved chats.</p><LockNote /></article>
            <article className="c7"><h3>You decide what an agent may do</h3><p>Move a switch and see what changes.</p><Rules /></article>
            <article className="c5 dark"><h3>A web page can't give orders</h3><Inject /></article>
          </div>
        </div></section>

        <section className="priv wrap" id="privacy"><div className="priv-h"><div className="hd"><Rise>Follow your question</Rise><p>Where the model runs decides who can read what you type. Switch between them.</p></div><Spot shape="lock" className="priv-o" /></div><Journey />
          <p className="aside">Some things always leave your device: the address an agent looks up, model downloads from Hugging Face, and anything a wallet does on Solana, which is public. <Link className="link" href="/docs#private">Full list</Link></p></section>

        <section className="sol wrap" id="solana"><div className="duo"><div className="hd"><Rise>It also knows Solana</Rise><p>Ready-made agents research tokens, compare them, watch wallets and check who made a token. Others explain topics or find free software, and you can build your own.</p><Link href="/app/agents" className="btn btn-side">See the agents</Link><Spot shape="coin" className="sol-o" /></div><TokenCheck /></div>
          <dl className="srcs">{SOURCES.map(([a, b]) => <div key={a}><dt>{a}</dt><dd>{b}</dd></div>)}</dl></section>

        <section className="grey" id="status"><div className="wrap duo"><div className="hd"><Rise>What is built, and what is not</Rise><p>Creator fees from the {SITE.name} token are meant to fund what comes next. Everything available today works without them.</p><Link href="/app/treasury" className="btn btn-side">Treasury</Link></div>
          <ol className="st">{ROADMAP.map((r) => <li key={r.name} data-done={r.status === "Available"}><b>{r.name}</b><span>{r.status}</span><p>{r.summary}</p></li>)}</ol></div>
          <div className="wrap duo" id="questions"><div className="hd"><Rise>Questions</Rise></div><div className="faq">{FAQ.map(([q, a]) => <details key={q}><summary>{q}</summary><p>{a}</p></details>)}</div></div></section>

        <Outro />
      </main>
      <footer className="ft"><div className="wrap"><div><a href="/" className="brand"><Mark />{SITE.name}</a><p>Nothing here is investment advice. Independent of NEAR, Solana and the data sources it reads.</p></div><nav aria-label="Footer"><Link href="/app">App</Link><Link href="/docs">Docs</Link><Link href="/app/treasury">Treasury</Link>{SITE.xHandle && <a href={`https://x.com/${SITE.xHandle}`} rel="noopener noreferrer" target="_blank">X (@{SITE.xHandle})</a>}</nav></div></footer>
    </div>
  );
}
