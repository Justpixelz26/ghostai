import { useEffect, useState } from "react";
import { ArrowLeft } from "lucide-react";
import { Link } from "wouter";
import { flag, listShared, unlist, type Listed } from "../lib/directory";
import { useWallet } from "./state";
import { Confirm, Err, useAct } from "./ui";
import { WalletButton } from "./WalletButton";
/** Agents other people made public. Opening one shows everything it is told to do before it can be added. */
export default function Directory() {
  const [list, setList] = useState<Listed[] | null>(null), [q, setQ] = useState(""), [said, setSaid] = useState("");
  const { error, act } = useAct(), w = useWallet();
  const load = () => void act(async () => setList(await listShared()));
  useEffect(load, [w.session]);
  const show = (list ?? []).filter((a) => `${a.name} ${a.about}`.toLowerCase().includes(q.trim().toLowerCase()));
  return (
    <div className="page">
      <Link href="/app/agents" className="inline-flex min-h-11 items-center gap-2 text-soft hover:text-text"><ArrowLeft size={17} aria-hidden /> All agents</Link>
      <h1 className="title mt-1">Public agents</h1>
      <p className="mt-2 max-w-prose text-soft">Made by other people and not checked by us. You see an agent's full instructions before you add it, and it asks before each step. To list one of yours, open it and press Share.</p>
      <div className="mt-4"><Err>{error}</Err>{error && !list && <button className="btn btn-side btn-sm mt-3" onClick={load}>Try again</button>}{said && <p role="status" className="text-good">{said}</p>}</div>
      {!list && !error && <p role="status" className="mt-4">Loading…</p>}
      {list?.length === 0 && <div className="panel mt-4 px-5 py-5"><p className="font-semibold">Nobody has listed an agent yet</p><p className="mt-1 text-soft">Yours can be the first.</p><Link className="btn btn-side btn-sm mt-4" href="/app/agents">Go to my agents</Link></div>}
      {!!list?.length && <><input className="field mt-2 max-w-md" type="search" aria-label="Search public agents" placeholder="Search" value={q} onChange={(e) => setQ(e.target.value)} />
        <ul className="rows mt-3">{show.map((a) => <li key={a.id} className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 py-4">
          <div className="min-w-0 max-w-prose flex-1 basis-64"><p className="break-words font-semibold">{a.name}</p><p className="break-words text-soft">{a.about}</p><p className="hint mt-0.5">By {a.mine ? "you" : a.by}{a.adds ? `, added by ${a.adds} ${a.adds === 1 ? "person" : "people"}` : ""}</p></div>
          <div className="flex flex-wrap items-center gap-2"><Link className="btn btn-side btn-sm" href={`/app/agents/add?from=${a.id}#${a.card}`}>View and add</Link>
            {a.mine ? <Confirm className="btn btn-text btn-sm" label="Remove" yes="Remove from the directory" ask="Copies people already added stay with them." onYes={() => act(async () => { await unlist(a.id); setList(await listShared()); setSaid("Removed."); })} />
              : w.session ? <Confirm className="btn btn-text btn-sm" label="Report" yes="Report this agent" ask="Report it if it misleads people or tries to scam them. Three reports hide it." onYes={() => act(async () => { await flag(a.id); setSaid("Reported. Thank you."); })} /> : null}</div>
        </li>)}</ul>{!show.length && <p className="mt-4 text-soft">Nothing matches that.</p>}
        {!w.session && <div className="mt-6 flex flex-wrap items-center gap-3"><WalletButton /><p className="hint">Sign in to report an agent or manage yours.</p></div>}</>}
    </div>
  );
}
