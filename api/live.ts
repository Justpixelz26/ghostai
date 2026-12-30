import { SITE } from "../src/config.js";
import { rpc } from "../server/chain.js";
/** Says whether the token exists on Solana yet, so the site's label changes by itself at launch. */
export async function GET() {
  const say = (live: boolean | null, age: number) => new Response(JSON.stringify({ live }), { headers: { "content-type": "application/json", "cache-control": `public, max-age=0, s-maxage=${age}` } });
  if (!SITE.contractAddress) return say(false, 60);
  try {
    const a = await rpc<{ value: { owner: string } | null }>("getAccountInfo", [SITE.contractAddress, { encoding: "base64", commitment: "confirmed" }]);
    return say(!!a.value && a.value.owner.startsWith("Token"), a.value ? 3600 : 10);
  } catch { return say(null, 5); }
}
