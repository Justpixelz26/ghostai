import { useState } from "react";
import { Link } from "wouter";
import { Copy } from "../app/ui";
import { ROADMAP, SITE } from "../config";
import { Cipher } from "../ghost/Cipher";
import { Mark } from "../ghost/Mark";
import { TokenCheck } from "./Check";
import { LockNote, Models } from "./Parts";

const AGENTS = [["Analyst", "Price, liquidity and holders of a token, written up as a short report.", "Yes"], ["Sentinel", "Who can mint, freeze or dump a token, with each risk explained.", "Yes"], ["Watcher", "Up to five wallets on a schedule. Reports large moves.", "Not needed"], ["Researcher", "Compares projects from code, docs and public discussion, with sources.", "Yes"]];
const WHO = [["In your browser", "Your device", "Only you"], ["Ollama", "Your computer", "Only you, unless you pick one of its cloud models"], ["NEAR AI Cloud, your key", "Sealed cloud hardware", "Only you. It is encrypted to the machine that runs the model"], ["IronClaw", "Your computer", "You, and the model provider you set up in it"]];
const FAQ: [string, string][] = [
  ["What does it cost?", "Nothing. There is no account or subscription. You pay only for things you add yourself, such as a NEAR AI Cloud key or a Solana network fee."],
  ["Can an agent spend my SOL?", "No. If you allow it, an agent can prepare a transfer. It cannot sign or send one."],
  ["Does it work on a phone?", "Token checks and agents do. Most models are too large for a phone, so private chat needs a computer."],
  ["Are small models any good?", "They are fine for everyday questions and weaker than the large online ones. They can be confidently wrong, so check anything that matters."],
  ["Do agents run when the tab is closed?", "No. They stop when the app closes. Hosted agents are on the roadmap and not built."],
  ["Has the code been audited?", "No. It has not had a professional security audit. The docs list the known risks."],
  ["Is this ghostai.fi?", "No. That is a separate project. We are not connected to it, or to other tokens with a similar name."],
];
const Shot = ({ name, alt, w = 1180, h = 760 }: { name: string; alt: string; w?: number; h?: number }) => <picture className="shot"><source media="(max-width: 700px)" srcSet={`${import.meta.env.BASE_URL}screens/${name}-n.webp`} width={390} height={700} /><img src={`${import.meta.env.BASE_URL}screens/${name}-w.webp`} width={w} height={h} alt={alt} decoding="async" /></picture>;

const SCREENS = [
  { k: "ask", t: "Asking permission", d: "Analyst has read Jupiter's market data. It needs your answer before it reads the token on Solana.", alt: "Ghost Analyst showing Jupiter's market data and waiting for permission" },
  { k: "settings", t: "Setting limits", d: "Instructions, model, tools, permissions and limits are all in one place. The agent cannot edit them.", alt: "Agent settings with its instructions, objective and model" },
  { k: "send", t: "Sending", d: "A drafted transfer has passed a test run on Solana. It waits for your passphrase.", alt: "A prepared transfer of 0.25 SOL waiting for the vault passphrase" },
  { k: "vault", t: "Your data", d: "Everything stored on this device, with counts, a lock and a delete button.", alt: "Ghost Vault, locked with a passphrase, listing what is stored" },
];
function Screens() {
  const [i, setI] = useState(0);
  return <div className="scs"><div className="scs-t" role="tablist" aria-label="App screens">{SCREENS.map((s, n) => <button key={s.k} role="tab" aria-selected={n === i} onClick={() => setI(n)}>{s.t}</button>)}</div><p className="scs-d">{SCREENS[i].d}</p><div role="tabpanel">{SCREENS.map((s, n) => <div key={s.k} hidden={n !== i}><Shot name={s.k} alt={s.alt} /></div>)}</div></div>;
}

export function Landing() {
  return (
    <div className="site">
      <header className="top"><div className="wrap"><a href="/" className="brand"><Mark />{SITE.name}</a><nav aria-label="Main"><a href="#agents">Agents</a><a href="#privacy">Privacy</a><Link href="/docs">Docs</Link><Link href="/app/treasury">Treasury</Link>{SITE.xHandle && <a href={`https://x.com/${SITE.xHandle}`} rel="noopener noreferrer" target="_blank">X</a>}</nav><Link href="/app" className="btn btn-main btn-sm">Open app</Link></div></header>
      <main>
        <section className="hero"><Cipher className="hero-g" /><div className="wrap"><div className="hero-c">
          <h1>Private AI for Solana</h1>
          <p className="lead">Check tokens, watch wallets and ask questions with AI that runs on your own device. No account.</p>
          <TokenCheck />
          {SITE.contractAddress && <div className="mt-6"><Copy text={SITE.contractAddress} label={`$${SITE.ticker} contract address`} /></div>}
        </div></div></section>

        <section className="wrap sec" id="agents">
          <div className="hd"><h2>Agents that ask before they act</h2><p>You pick the tools, the number of steps and what needs your approval. The app enforces it in code, outside the model. No agent can sign or send.</p></div>
          <Screens />
          <div className="tbl"><table><thead><tr><th>Agent</th><th>What it does</th><th>Uses a model</th></tr></thead><tbody>{AGENTS.map(([a, b, c]) => <tr key={a}><td><b>{a}</b></td><td>{b}</td><td data-l="Uses a model">{c}</td></tr>)}</tbody></table></div>
        </section>

        <section className="wrap sec duo" id="models"><div className="hd"><h2>The model runs on your machine</h2><p>Pick one of seven open models. It downloads once and then answers inside your browser. If you use Ollama, your own models work too.</p></div><Models /></section>

        <section className="wrap sec" id="privacy">
          <div className="hd"><h2>Who can read what you type</h2><p>It depends on where the model runs, so the app labels every answer with how it was processed.</p></div>
          <div className="tbl"><table><thead><tr><th>You use</th><th>The model runs on</th><th>Who can read your text</th></tr></thead><tbody>{WHO.map(([a, b, c]) => <tr key={a}><td><b>{a}</b></td><td data-l="Runs on">{b}</td><td data-l="Read by">{c}</td></tr>)}</tbody></table></div>
          <p className="aside">Some things always leave your device: the address an agent looks up, model downloads from Hugging Face, and anything a wallet does on Solana, which is public. <Link className="link" href="/docs#private">Full list</Link></p>
        </section>

        <section className="wrap sec duo" id="vault"><div className="hd"><h2>Encrypted where it is stored</h2><p>Chats, agent notes and agent wallets are kept in your browser under AES-256. With a passphrase set, nobody can open them without it, including us. Try it on a note.</p></div><LockNote /></section>

        <section className="wrap sec duo" id="status"><div className="hd"><h2>What is built, and what is not</h2><p>Creator fees from the {SITE.name} token are meant to fund the rest. Everything available today works without them.</p><Link href="/app/treasury" className="btn btn-side btn-sm">Treasury</Link></div>
          <ul className="st">{ROADMAP.map((r) => <li key={r.name}><b>{r.name}</b><span className={r.status === "Available" ? "ok" : ""}>{r.status}</span><p>{r.summary}</p></li>)}</ul></section>

        <section className="wrap sec duo" id="questions"><div className="hd"><h2>Questions</h2></div><div className="faq">{FAQ.map(([q, a]) => <details key={q}><summary>{q}</summary><p>{a}</p></details>)}</div></section>
        <section className="fin"><Cipher className="fin-g" /><div className="wrap"><h2>Open it and look around</h2><p>No account, no wallet and nothing to install.</p><Link href="/app" className="btn btn-main">Open app</Link></div></section>
      </main>
      <footer className="ft"><div className="wrap"><div><a href="/" className="brand"><Mark />{SITE.name}</a><p>Nothing here is investment advice. Independent of NEAR, Solana and the data sources it reads.</p></div><nav aria-label="Footer"><Link href="/app">App</Link><Link href="/docs">Docs</Link><Link href="/app/treasury">Treasury</Link></nav></div></footer>
    </div>
  );
}
