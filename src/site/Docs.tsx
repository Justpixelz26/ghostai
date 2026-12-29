import { Mark } from "../ghost/Mark";
import { useEffect } from "react";
import { Link } from "wouter";
import { SITE, WATCHING } from "../config";
const TOC = [["what", "What it is"], ["start", "Quick start"], ["private", "What stays private"], ["agents", "How agents work"], ["runtimes", "Ollama and IronClaw"], ["near", "NEAR AI Cloud"], ["wallets", "Wallets"], ["token", "Token and treasury"], ["limits", "Limits and costs"], ["fail", "When something fails"], ["risks", "Known risks"], ["faq", "Questions"]];
export default function Docs() {
  useEffect(() => { document.title = `Docs | ${SITE.name}`; if (location.hash) document.getElementById(location.hash.slice(1))?.scrollIntoView(); else scrollTo(0, 0); }, []);
  return (
    <div className="mx-auto max-w-6xl px-5 pb-24">
      <header className="flex items-center justify-between py-4"><Link href="/" className="brand text-[1.3rem] font-semibold tracking-[-0.03em]"><Mark />{SITE.name}</Link><Link href="/app" className="btn btn-main btn-sm">Launch</Link></header>
      <div className="mt-6 gap-14 lg:grid lg:grid-cols-[13rem_1fr]">
        <nav aria-label="On this page" className="mb-8 lg:sticky lg:top-8 lg:mb-0 lg:self-start"><ul className="columns-2 gap-6 lg:columns-1">{TOC.map(([i, n]) => <li key={i}><a className="block py-1.5 text-soft hover:text-text" href={`#${i}`}>{n}</a></li>)}</ul></nav>
        <main className="doc">
          <h1 className="head">Docs</h1>
          <h2 id="what">What it is</h2>
          <p>{SITE.name} is an app for private AI chat and AI agents. The AI model can run inside your browser or on your own computer, so your words do not have to go anywhere. Agents can do research for you within limits you set, including on Solana tokens, wallets and projects.</p>
          <h2 id="start">Quick start</h2>
          <ol><li>Open <Link href="/app">the app</Link> in a current version of Chrome, Edge or Firefox on a computer.</li><li>Press Choose a model. Qwen3 0.6B works on almost any computer. The faster ones need a good graphics card.</li><li>Download one. It is saved for next time.</li><li>Ask something.</li><li>Go to Ghost Agents and create the Analyst. Paste a token address and press Run.</li></ol>
          <p>On a phone, most models are too large. Agents still work there without a model: they collect the data and show it as it is.</p>
          <h2 id="private">What stays private</h2>
          <table><thead><tr><th>You use</th><th>Where the model runs</th><th>Who can read your text</th></tr></thead><tbody><tr><td>This browser</td><td>Your device</td><td>Only you</td></tr><tr><td>Ollama</td><td>Your computer</td><td>Only you, unless you pick one of Ollama's cloud models. Those are marked.</td></tr><tr><td>IronClaw</td><td>Your computer, with the model you set up in it</td><td>You, and the model provider you chose in IronClaw</td></tr><tr><td>NEAR AI Cloud</td><td>Sealed cloud hardware</td><td>You. The text is encrypted to the machine that runs the model.</td></tr></tbody></table>
          <p>Each answer shows how it was really processed. "Confidential inference verified" appears only after the hardware check and the signature on that answer both passed.</p>
          <p>Some things do leave your device, whichever model you use:</p>
          <ul><li>Model files download from Hugging Face, which sees your internet address and the model name.</li><li>When an agent uses a tool, the address or search words go to that source. Each permission says which. Holder checks pass the token address through our server to RugCheck. If the free Solana endpoint refuses your browser, Solana lookups pass through our server too. It stores nothing.</li><li>Signing in with a wallet sends its public address to {SITE.name}. A one-time code is stored for up to five minutes, with a scrambled form of your internet address to limit abuse.</li>{WATCHING && <li>If you turn on background watching, our server stores the wallet addresses you watch. Alerts are encrypted to your browser and delivered by its maker, such as Google, Apple or Mozilla.</li>}<li>Vercel, our host, sees normal web requests, such as which page you opened.</li></ul>
          <p>Chats, notes, agents and agent wallets are encrypted with AES-256-GCM in your browser's storage. Without a passphrase, the key sits in the same browser. With one, the key is wrapped using Argon2id and nothing opens without your passphrase or recovery code.</p>
          <h2 id="agents">How agents work</h2>
          <p>An agent is a set of instructions, a model, a list of tools and a list of limits. When you run it:</p>
          <ol><li>The model picks one step from the tools you allowed.</li><li>The app checks that step in ordinary code: is the tool on the list, is the permission on, is the input valid? If you chose Ask each time, it waits for you.</li><li>The tool runs and the result is shown with its source and time.</li><li>This repeats until the model has enough or a limit is reached.</li><li>The model writes the answer from what was collected.</li></ol>
          <p>Agents that use an AI model work only while the app is open, because the model runs on your device. If you close the tab, they stop.</p>
          {WATCHING && <p>A Watcher can carry on. When you turn on "Keep watching when GhostAi is closed", our server checks its wallets every 10 minutes and sends an alert to your browser. On a very busy wallet it reads only the newest 20 transactions at each check, so it can miss some. For the alerts it stores the wallet addresses, your SOL limit, the agent's name, your browser's alert address and the moves it found in the last 7 days. It stores no chats, notes or keys. Stopping the watch deletes all of it, and so do 30 days without opening the app. On an iPhone you first add GhostAi to the Home Screen.</p>}
          <p>You can share an agent with a link. The link itself holds the agent's name, instructions, objective, tools and limits, and it is not saved on our server. A shared agent asks before each step until you change its permissions.</p>
          <p>Each agent has its own notes, settings and history. This separation is done by the app. Agents in the browser share one browser tab, so it is not a hardware or process barrier.</p>
          <h2 id="runtimes">Ollama and IronClaw</h2>
          <p><Link href="/app/settings">Settings</Link> has the exact steps for both. In short: install it, add this website to its allowed list, and press Connect. Only addresses on your own computer are accepted.</p>
          <p>With IronClaw, {SITE.name}'s Solana tools are offered to the agent and still follow your permissions here. IronClaw also has tools and memory of its own. Those follow IronClaw's settings, not ours. IronClaw encrypts the credentials it stores. We have not confirmed that it encrypts its memory files, so use disk encryption if that matters to you.</p>
          <h2 id="near">NEAR AI Cloud</h2>
          <p>You bring your own key and pay NEAR AI directly. The app uses NEAR's official inference SDK with end-to-end encryption switched on. Before it sends a prompt, the SDK checks proof from the Intel and NVIDIA hardware. If that fails, nothing is sent.</p>
          <p>A browser cannot see the server's TLS certificate, so that one extra check, which the SDK does outside browsers, is not possible here. The evidence files also come through NEAR's relay, because Intel and NVIDIA do not accept requests from websites. Your browser still checks the signatures inside them.</p>
          <p>{SITE.name} is independent. It is not affiliated with, endorsed by or a partner of NEAR.</p>
          <h2 id="shared">Free private AI</h2>
          <p>When the project has funded it, the NEAR AI tab in the model picker offers a small free allowance. If you don't see it there, it is off.</p>
          <ul><li>You sign in with a wallet so the allowance can be shared fairly.</li><li>Your browser checks NEAR's hardware and encrypts what you wrote. Our server passes it on and cannot read it. It can see your wallet address, the time, the number of messages in the chat and their size.</li><li>We store your wallet address, a daily count and the date you agreed. Counts are deleted after about two days.</li><li>There is a limit for each day and for each month. When the month's budget is gone, the allowance stops.</li><li>Don't use it to break the law, harm people, resell access or get around the limits. NEAR AI's <a href="https://near.ai/terms-of-service" target="_blank" rel="noopener noreferrer">terms</a> apply too.</li></ul>
          <h2 id="wallets">Wallets</h2>
          <p>Connecting Phantom, Solflare or another Solana wallet is optional and never starts a transaction. Signing in means signing one line of text that names this site, works once and expires after five minutes.</p>
          <p>An agent can also have its own wallet, made on your device. Its private key is encrypted, is never shown to a model and is only used when you type your passphrase. Agents can prepare a transfer if you allow it. They cannot sign or send. The wallet that sends pays the Solana network fee.</p>
          <p>Solana is public. {SITE.name} does not make transactions anonymous.</p>
          <h2 id="token">Token and treasury</h2>
          <p>{SITE.contractAddress ? <>The contract address is {SITE.contractAddress}.</> : "The token has not launched, so there is no contract address yet."} Creator fees are meant for development and infrastructure. The owner decides on each expense, and nothing is spent automatically. There are no buybacks, burns or holder rewards.</p>
          <p>The <Link href="/app/treasury">treasury page</Link> counts a payment as a creator fee only when a Pump.fun program reports it in a confirmed transaction. Trading volume and ordinary transfers are not counted. Each transaction is counted once.</p>
          <h2 id="limits">Limits and costs</h2>
          <table><tbody><tr><th>Price</th><td>Free. You pay only for things you add yourself, such as NEAR AI Cloud or a Solana network fee.</td></tr><tr><th>Small models</th><td>Browser models are much weaker than the large online ones and can state wrong facts with confidence. Check anything that matters.</td></tr><tr><th>Free data</th><td>Prices come from DEX Screener and Solana data from public endpoints. They limit requests and can be down.</td></tr><tr><th>Watching</th><td>Up to 5 wallets per agent, 15 transactions per check.</td></tr><tr><th>Safari</th><td>Cannot reach Ollama or IronClaw on your computer.</td></tr></tbody></table>
          <h2 id="fail">When something fails</h2>
          <ul><li>If a data source does not answer, the result says unavailable. Nothing is filled in.</li><li>If a model download stops, start it again. Finished parts are kept.</li><li>If a run is interrupted, its steps stay in the history and it is marked as stopped.</li><li>If sign-in is down, everything except sign-in works.</li><li>If you forget both the passphrase and the recovery code, the vault cannot be opened by anyone.</li></ul>
          <h2 id="risks">Known risks</h2>
          <ul><li>This code has not had a professional security audit.</li><li>Malware or a bad browser extension on your device can read what you can read.</li><li>Clearing browser data deletes your vault. Export a copy, and back up agent wallets.</li><li>Text from websites can try to trick a model. Tools and permissions are checked outside the model, so a trick can spoil an answer but cannot sign, send or switch on a permission.</li><li>Risk checks find some warning signs, not all. A clean result does not mean a token is safe. Nothing here is investment advice.</li></ul>
          <h2 id="faq">Questions</h2>
          <h3>Do I need an account?</h3><p>No.</p>
          <h3>Can you read my chats?</h3><p>No. They are never sent to us.</p>
          <h3>Can an agent trade for me?</h3><p>No. It can research, watch and draft a SOL transfer. You sign everything.</p>
          <h3>Is this ghostai.fi?</h3><p>No. That is a different project, a mobile wallet. We are also not connected to other tokens with a similar name.</p>
        </main>
      </div>
    </div>
  );
}
