import { Link } from "wouter";
import { ROADMAP, SITE } from "../config";
import { Copy } from "../app/ui";
import { GhostLayer, Spot } from "../ghost/GhostLayer";
import { AgentDemo, DeviceDemo, TrickDemo, VaultDemo, WordsDemo } from "./demos";

const AGENTS: [string, string, string][] = [
  ["Analyst", "Reads a token's price, liquidity and largest holders, then writes a short report.", "“What is going on with this token?”"],
  ["Watcher", "Checks up to five wallets on a schedule and reports large moves. It needs no AI model.", "“Tell me when these wallets move more than 1 SOL.”"],
  ["Researcher", "Compares projects using their code, their docs and public discussion, and names each source.", "“How do these two projects differ?”"],
  ["Sentinel", "Checks who can create more of a token, who can freeze it, and how much a few wallets hold.", "“What could go wrong with this one?”"],
];
const HIDES: [string, string][] = [
  ["What you ask", "With a model in your browser, it never leaves your device."],
  ["What it answers", "Saved encrypted, in this browser only."],
  ["What an agent remembers", "Yours to read, correct or delete."],
  ["An agent wallet's private key", "Encrypted here, and never shown to a model."],
];
const SHOWS: [string, string][] = [
  ["Anything a wallet does on Solana", "The chain is public. We cannot make transactions anonymous."],
  ["The token an agent looks up", "The address goes to the source it reads, and each permission names that source."],
  ["The model you download", "It comes from Hugging Face, which sees the request."],
  ["That you opened this website", "Our host sees normal web visits, like any site."],
];
const FAQ: [string, string][] = [
  ["What does it cost?", "Nothing. There is no account and no subscription. You pay only for things you choose to add yourself, such as your own NEAR AI Cloud key or a Solana network fee."],
  ["Can an agent spend my SOL?", "No. If you allow it, an agent can prepare a transfer. It cannot sign or send one. You do that yourself."],
  ["Does it work on a phone?", "Agents do, because they can collect data without a model. Most models are too large for a phone, so private chat works best on a computer."],
  ["Is a small model as good as the big ones?", "No. A model that fits in a browser is weaker and can be confidently wrong. Use it for private, everyday questions, and check anything that matters."],
  ["Do agents keep working when I close the tab?", "Not yet. Agents in the browser stop when the app closes. Agents that run all day are on the roadmap and need funding."],
  ["Has the code been audited?", "No. It has not had a professional security audit. The docs list the known risks."],
  ["Is this ghostai.fi?", "No. That is a separate project, a mobile wallet. We are not connected to it, or to other tokens with a similar name."],
];
const Big = ({ children = `Launch ${SITE.name}` }: { children?: string }) => <Link href="/app" className="btn btn-main min-h-12 px-6 text-[1.05rem]">{children}</Link>;

export function Landing() {
  return (
    <div className="site">
      <GhostLayer />
      <header className="absolute inset-x-0 top-0 z-10"><div className="wrap flex items-center justify-between gap-4 py-4">
        <a href="/" className="text-[1.3rem] font-semibold tracking-[-0.03em]">{SITE.name}</a>
        <nav className="flex items-center gap-1 sm:gap-4" aria-label="Main">
          <a href="#agents" className="btn btn-sm hidden !px-2 md:inline-flex">Agents</a>
          <a href="#vault" className="btn btn-sm hidden !px-2 md:inline-flex">Vault</a>
          <Link href="/docs" className="btn btn-sm !px-2">Docs</Link>
          <Link href="/app/treasury" className="btn btn-sm hidden !px-2 sm:inline-flex">Treasury</Link>
          {SITE.xHandle && <a className="btn btn-sm !px-2" href={`https://x.com/${SITE.xHandle}`} rel="noopener noreferrer" target="_blank">X</a>}
          <Link href="/app" className="btn btn-sm btn-side">Launch</Link>
        </nav>
      </div></header>
      <main>
        <section className="wrap flex min-h-svh flex-col justify-end pb-10 pt-20 lg:grid lg:grid-cols-[1.1fr_1fr] lg:items-center lg:gap-6 lg:py-20" id="start">
          <Spot pose="hello" className="h-[46svh] w-full lg:order-2 lg:h-[82svh]" />
          <div className="over">
            <h1 className="display">Intelligence without exposure.</h1>
            <p className="lede mt-5">Private AI chat and agents for Solana. The model runs on your own device, so your words stay with you.</p>
            <div className="mt-7 flex flex-wrap items-center gap-x-5 gap-y-3"><Big /><a className="btn btn-text" href="#words">See how it works</a></div>
            {SITE.contractAddress && <div className="mt-8"><Copy text={SITE.contractAddress} label={`$${SITE.ticker} contract address`} /></div>}
          </div>
        </section>

        <section className="wrap sect" id="words">
          <div className="grid items-end gap-6 lg:grid-cols-[1.5fr_1fr]">
            <div className="over lg:pb-14"><h2 className="head">Most AI apps can read what you type.</h2><p className="lede mt-5">Your question travels to a company's server as plain words. {SITE.name} brings the model to you instead. Type something and switch between the three.</p></div>
            <Spot pose="hush" className="mx-auto h-80 w-60 lg:h-[27rem] lg:w-full" />
          </div>
          <WordsDemo />
        </section>

        <section className="wrap sect grid items-center gap-8 lg:grid-cols-[1fr_1.35fr] lg:gap-14" id="network">
          <Spot pose="point-right" className="mx-auto h-80 w-60 lg:h-[34rem] lg:w-full" />
          <div className="over">
            <h2 className="head">Download a mind once. Keep it.</h2>
            <p className="lede mb-8 mt-5">Ghost Network is a set of open models that run inside your browser. Each one downloads once, then answers with no account and no bill. On a computer you can also use the larger models you already have in Ollama.</p>
            <DeviceDemo />
          </div>
        </section>

        <section className="wrap sect grid items-center gap-8 lg:grid-cols-[1.35fr_1fr] lg:gap-14" id="agents">
          <Spot pose="point-left" className="mx-auto h-80 w-60 lg:order-2 lg:h-[34rem] lg:w-full" />
          <div className="over">
            <h2 className="head">An agent that asks before it acts.</h2>
            <p className="lede mb-8 mt-5">Give it a job, its tools and its limits. Every step is shown, and it stops for your yes whenever you want it to. Change the permission, then run it.</p>
            <AgentDemo />
          </div>
        </section>

        <section className="wrap sect over !pt-0">
          <h2 className="head">Four to start with, or write your own.</h2>
          <ul className="rows mt-8 border-y border-line">{AGENTS.map(([n, d, q]) => <li key={n} className="grid gap-x-8 gap-y-1.5 py-6 md:grid-cols-[1fr_1.4fr_1.1fr] md:items-baseline"><h3 className="text-[1.7rem] font-[520] leading-tight tracking-[-.02em]">Ghost {n}</h3><p>{d}</p><p className="text-sky">{q}</p></li>)}</ul>
          <p className="mt-6 max-w-2xl text-[#ced1d3]">You choose which tools an agent has, how many steps it may take, how long it may run and how often it wakes up. It can also run on IronClaw, the open-source agent runtime from NEAR AI, installed on your own computer.</p>
        </section>

        <section className="wrap sect text-center" id="limits">
          <div className="over"><h2 className="head">Go on, try to trick it.</h2><p className="lede mx-auto mt-5">An AI can be talked into things. So the AI does not decide what is allowed. Ordinary code does, and it does not listen to stories.</p></div>
          <Spot pose="present" className="mx-auto -mb-8 mt-4 h-80 w-full max-w-md lg:h-[28rem]" />
          <TrickDemo />
        </section>

        <section className="wrap sect grid items-center gap-8 lg:grid-cols-[1fr_1.35fr] lg:gap-14" id="vault">
          <Spot pose="rest" className="mx-auto h-80 w-60 lg:h-[34rem] lg:w-full" />
          <div className="over">
            <h2 className="head">Lock it, and even we can't look.</h2>
            <p className="lede mb-8 mt-5">Ghost Vault keeps chats, agent notes and agent wallets encrypted in your browser. Set a passphrase and nothing opens without it. This is the same lock the app uses, so try it.</p>
            <VaultDemo />
            <p className="mt-5 text-soft">In the app you also get a recovery code. If you lose both, nobody can open the vault for you.</p>
          </div>
        </section>

        <section className="wrap sect grid items-center gap-8 lg:grid-cols-[1.2fr_1fr] lg:gap-14" id="near">
          <Spot pose="peek" className="mx-auto h-80 w-60 lg:order-2 lg:h-[34rem] lg:w-full" />
          <div className="over">
            <h2 className="head">Bigger questions go to a sealed machine.</h2>
            <p className="lede mt-5">Some questions need a model that is too large for your device. Connect your own NEAR AI Cloud key, and this happens each time you ask:</p>
            <ol className="mt-7 grid max-w-xl gap-5">{[["The machine proves what it is.", "Your browser checks signed evidence from the Intel and NVIDIA hardware. If the check fails, nothing is sent."], ["Your words are locked for that machine only.", "They travel encrypted, so the network in between cannot read them."], ["The answer comes back signed.", "The app says “verified” only when the hardware check and the signature both pass."]].map(([a, b], i) => <li key={a} className="grid grid-cols-[2rem_1fr] gap-x-3"><span className="text-[1.35rem] leading-tight text-sky" aria-hidden="true">{i + 1}</span><div><p className="font-semibold">{a}</p><p className="mt-0.5 text-[#ced1d3]">{b}</p></div></li>)}</ol>
            <p className="mt-7 text-soft">You pay NEAR AI directly. {SITE.name} is independent and not affiliated with NEAR.</p>
          </div>
        </section>

        <section className="wrap sect over" id="honest">
          <h2 className="head max-w-3xl">What it hides, and what it can't.</h2>
          <div className="mt-10 grid gap-10 md:grid-cols-2 md:gap-14">{([["Stays with you", HIDES, "text-good"], ["Others can still see", SHOWS, "text-warn"]] as const).map(([t, l, c]) => <div key={t}><h3 className={`text-[1.35rem] font-semibold ${c}`}>{t}</h3><dl className="rows mt-3">{l.map(([a, b]) => <div key={a} className="py-4"><dt className="font-semibold">{a}</dt><dd className="mt-0.5 text-[#ced1d3]">{b}</dd></div>)}</dl></div>)}</div>
        </section>

        <section className="wrap sect grid items-center gap-8 lg:grid-cols-[1fr_1.6fr] lg:gap-14" id="roadmap">
          <Spot pose="idle" className="mx-auto h-80 w-60 lg:h-[34rem] lg:w-full" />
          <div className="over">
            <h2 className="head">One step is built. Four wait for funding.</h2>
            <p className="lede mt-5">Creator fees from the {SITE.name} token are meant to pay for the next steps. What you can use today works without them.</p>
            <ol className="rows mt-7 border-y border-line">{ROADMAP.map((r) => <li key={r.name} className="grid grid-cols-[1fr_auto] gap-x-6 py-4"><h3 className="text-[1.2rem] font-semibold">{r.name}</h3><span className={r.status === "Available" ? "text-good" : "text-soft"}>{r.status}</span><p className="col-span-2 mt-0.5 text-[#ced1d3]">{r.summary}</p></li>)}</ol>
            <Link href="/app/treasury" className="btn btn-text mt-4 !px-0">See the treasury</Link>
          </div>
        </section>

        <section className="wrap sect over grid gap-8 lg:grid-cols-[1fr_1.6fr] lg:gap-14" id="questions">
          <h2 className="head">Fair questions.</h2>
          <div className="faq rows border-y border-line">{FAQ.map(([q, a]) => <details key={q}><summary>{q}</summary><p>{a}</p></details>)}</div>
        </section>

        <section className="wrap flex min-h-svh flex-col items-center justify-center pb-16 pt-10 text-center" id="launch">
          <Spot pose="hello" className="h-[52svh] w-full max-w-xl" />
          <div className="over"><h2 className="display">Say it here.</h2><p className="lede mx-auto mt-5">With a model in your browser, it goes no further.</p><div className="mt-7"><Big /></div></div>
        </section>
      </main>
      <footer className="wrap over flex flex-wrap items-baseline justify-between gap-x-8 gap-y-2 border-t border-line py-7 text-[.95rem] text-soft"><p>{SITE.name}. Nothing here is investment advice.</p><nav className="flex gap-6" aria-label="Footer"><Link className="link" href="/docs">Docs</Link><Link className="link" href="/app/treasury">Treasury</Link><Link className="link" href="/app">App</Link></nav></footer>
    </div>
  );
}
