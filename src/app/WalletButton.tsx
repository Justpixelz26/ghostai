import { useState } from "react";
import { connect, disconnect, signIn } from "../lib/wallet";
import { useWallet } from "./state";
import { Copy, Dialog, Err } from "./ui";
const phone = () => /Android|iPhone|iPad/i.test(navigator.userAgent);
export function WalletButton({ className = "btn btn-side btn-sm" }: { className?: string }) {
  const w = useWallet();
  const [open, setOpen] = useState(false);
  const a = w.account?.address ?? w.session;
  const signed = !!w.session && (!w.account || w.session === w.account.address);
  return (<>
    <button className={className} onClick={() => setOpen(true)}>{a ? <span className="tnum">{a.slice(0, 4)}…{a.slice(-4)}</span> : "Connect wallet"}</button>
    <Dialog open={open} onClose={() => setOpen(false)} title={a ? "Your wallet" : "Connect a wallet"}>
      {!a ? <>
        <p className="text-soft">Optional. It links your agents to your wallet. Connecting never sends a transaction.</p>
        {w.wallets.length ? <ul className="mt-4 grid gap-2">{w.wallets.map((x) => <li key={x.name}><button className="btn btn-side w-full !justify-start" disabled={w.busy} onClick={() => void connect(x)}>{/^data:image\//.test(x.icon) && <img src={x.icon} alt="" width={24} height={24} className="rounded" />}{x.name}</button></li>)}</ul>
          : <div className="mt-4"><p>No Solana wallet was found in this browser.</p>{phone() ? <div className="mt-4 flex flex-wrap gap-3"><a className="btn btn-main" href={`https://phantom.app/ul/browse/${encodeURIComponent(location.href)}?ref=${encodeURIComponent(location.origin)}`}>Open in Phantom</a><a className="btn btn-side" href={`https://solflare.com/ul/v1/browse/${encodeURIComponent(location.href)}?ref=${encodeURIComponent(location.origin)}`}>Open in Solflare</a></div> : <p className="mt-3">Install <a className="link" href="https://phantom.com/download" target="_blank" rel="noopener noreferrer">Phantom</a> or <a className="link" href="https://solflare.com/download" target="_blank" rel="noopener noreferrer">Solflare</a>, then reload this page.</p>}</div>}
      </> : <>
        <Copy text={a} label="Address" />
        {signed ? <p className="mt-4 text-good">Signed in with this wallet.</p> : <><p className="mt-4">Sign a message to prove this wallet is yours. It is free and moves nothing.</p><button className="btn btn-main mt-4" disabled={w.busy} onClick={() => void signIn()}>{w.busy ? "Waiting for your wallet…" : "Sign in"}</button></>}
        <div><button className="btn btn-side btn-sm mt-5" onClick={() => { void disconnect(); setOpen(false); }}>Disconnect</button></div>
      </>}
      <div className="mt-3"><Err>{w.error}</Err></div>
    </Dialog>
  </>);
}
