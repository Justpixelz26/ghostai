import { useEffect, useState } from "react";
import { SITE } from "../config";
import { Copy } from "./ui";
/** The full contract address. It says "Not live yet" until the token exists on Solana, and checks every 20 seconds until then. */
export function useLive() {
  const [live, setLive] = useState<boolean | null>(null);
  useEffect(() => {
    let t: number | undefined, here = true;
    const look = async () => { const r = await fetch("/api/live").then((x) => x.json() as Promise<{ live: boolean | null }>).catch(() => ({ live: null })); if (!here) return; setLive((o) => r.live ?? o); if (!r.live) t = window.setTimeout(look, 20_000); };
    void look(); return () => { here = false; clearTimeout(t); };
  }, []);
  return live;
}
export default function Contract() {
  const live = useLive();
  if (!SITE.contractAddress) return null;
  return <div className="relative"><Copy text={SITE.contractAddress} label={`$${SITE.ticker} contract`} />{live !== null && <span role="status" className={`absolute right-0 top-0 text-[.88rem] font-semibold ${live ? "text-good" : "text-warn"}`}>{live ? "Live" : "Not live yet"}</span>}</div>;
}
