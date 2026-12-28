import { Link } from "wouter";
import { Copy } from "../app/ui";
import { ROADMAP, SITE } from "../config";
import { Mark } from "../ghost/Mark";
import { Spot, Stage } from "../ghost/Stage";
import { TokenCheck } from "./Check";
import { Rise, useSmooth } from "./motion";
import { Fits, Inject, Journey, LockNote, Rules } from "./Tools";
import { Tour } from "./Tour";

const SOURCES = [["DEX Screener", "Prices and pools"], ["Solana RPC", "Tokens and wallets"], ["GitHub", "Code and READMEs"], ["DefiLlama", "Value locked"], ["Hacker News", "Discussion"], ["Wikipedia", "Background"]];
const FAQ: [string, string][] = [
  ["What does it cost?", "Nothing. There is no account or subscription. You pay only for things you add yourself, such as a NEAR AI Cloud key or a Solana network fee."],
  ["Can an agent spend my SOL?", "No. If you allow it, an agent can prepare a transfer. It cannot sign or send one."],
  ["Does it work on a phone?", "Token checks and agents do. Most models are too large for a phone, so private chat needs a computer."],
  ["Are small models any good?", "They are fine for everyday questions and weaker than the large online ones. They can be confidently wrong, so check anything that matters."],
  ["Do agents run when the tab is closed?", "No. They stop when the app closes. Hosted agents are on the roadmap and not built."],
  ["Has the code been audited?", "No. It has not had a professional security audit. The docs list the known risks."],
  ["Is this ghostai.fi?", "No. That is a separate project. We are not connected to it, or to other tokens with a similar name."],
];

export function Landing() {
  useSmooth();
  return (
    <div className="site"><Stage />
      <header className="top"><div className="wrap"><a href="/" className="brand"><Mark />{SITE.name}</a><nav aria-label="Main"><a href="#app">The app</a><a href="#tools">Try it</a><a href="#privacy">Privacy</a><Link href="/docs">Docs</Link><Link href="/app/treasury">Treasury</Link>{SITE.xHandle && <a href={`https://x.com/${SITE.xHandle}`} rel="noopener noreferrer" target="_blank">X</a>}</nav><Link href="/app" className="btn btn-main btn-sm">Open app</Link></div></header>
      <main>
        <section className="hero wrap"><Spot shape="ghost" className="hero-o" /><div className="hero-c">
          <Rise as="h1" now>Private AI for Solana</Rise>
          <p className="lead">Check tokens, watch wallets and ask questions with AI that runs on your own device. No account.</p>
          <TokenCheck />
          {SITE.contractAddress && <div className="mt-6"><Copy text={SITE.contractAddress} label={`$${SITE.ticker} contract address`} /></div>}
        </div></section>

        <Tour />

        <section className="lite" id="tools"><div className="wrap">
          <div className="hd"><Rise>Don't take our word for it</Rise><p>Everything here is live and runs the same code as the app, right in this page.</p></div>
          <div className="bento">
            <article className="c7"><h3>Set the rules, then test them</h3><p>Change what the agent may do and give it an order.</p><Rules /></article>
            <article className="c5 dark"><h3>A web page can't give orders</h3><Inject /></article>
            <article className="c5"><h3>Seven models you can keep</h3><p>Download one once. It answers in your browser from then on.</p><Fits /></article>
            <article className="c7 dark"><h3>Lock a note</h3><p>Real AES-256, the same as the vault.</p><LockNote /></article>
          </div>
          <dl className="srcs">{SOURCES.map(([a, b]) => <div key={a}><dt>{a}</dt><dd>{b}</dd></div>)}</dl>
        </div></section>

        <section className="priv wrap" id="privacy"><div className="priv-h"><div className="hd"><Rise>Follow your question</Rise><p>Where the model runs decides who can read what you type. Switch between them.</p></div><Spot shape="lock" className="priv-o" /></div><Journey />
          <p className="aside">Some things always leave your device: the address an agent looks up, model downloads from Hugging Face, and anything a wallet does on Solana, which is public. <Link className="link" href="/docs#private">Full list</Link></p></section>

        <section className="grey" id="status"><div className="wrap duo"><div className="hd"><Rise>What is built, and what is not</Rise><p>Creator fees from the {SITE.name} token are meant to fund the rest. Everything available today works without them.</p><Link href="/app/treasury" className="btn btn-side">Treasury</Link></div>
          <ol className="st">{ROADMAP.map((r) => <li key={r.name} data-done={r.status === "Available"}><b>{r.name}</b><span>{r.status}</span><p>{r.summary}</p></li>)}</ol></div>
          <div className="wrap duo" id="questions"><div className="hd"><Rise>Questions</Rise></div><div className="faq">{FAQ.map(([q, a]) => <details key={q}><summary>{q}</summary><p>{a}</p></details>)}</div></div></section>

        <section className="fin wrap"><div><Rise>Open it and look around</Rise><p>No account, no wallet and nothing to install.</p><Link href="/app" className="btn btn-main">Open app</Link></div><Spot shape="ghost" className="fin-o" /></section>
      </main>
      <footer className="ft"><div className="wrap"><div><a href="/" className="brand"><Mark />{SITE.name}</a><p>Nothing here is investment advice. Independent of NEAR, Solana and the data sources it reads.</p></div><nav aria-label="Footer"><Link href="/app">App</Link><Link href="/docs">Docs</Link><Link href="/app/treasury">Treasury</Link></nav></div></footer>
    </div>
  );
}
