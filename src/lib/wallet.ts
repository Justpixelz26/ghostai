import { getWallets } from "@wallet-standard/app";
import { base58 } from "@scure/base";
type Account = { address: string; publicKey: Uint8Array; chains: readonly string[]; features: readonly string[] };
export type Wallet = { name: string; icon: string; chains: readonly string[]; accounts: readonly Account[]; features: Record<string, any> };
export type WalletState = { wallets: Wallet[]; wallet: Wallet | null; account: Account | null; session: string | null; busy: boolean; error?: string };
let st: WalletState = { wallets: [], wallet: null, account: null, session: null, busy: false };
const subs = new Set<() => void>();
const set = (p: Partial<WalletState>) => { st = { ...st, ...p }; subs.forEach((f) => f()); };
export const walletState = () => st;
export const onWallet = (f: () => void) => { subs.add(f); return () => { subs.delete(f); }; };
let off: (() => void) | undefined;
let began = false;
export function startWallets() {
  if (began) return; began = true;
  const api = getWallets();
  const scan = () => set({ wallets: (api.get() as unknown as Wallet[]).filter((w) => w.chains.some((c) => c.startsWith("solana:")) && w.features["standard:connect"] && w.features["solana:signMessage"]) });
  api.on("register", scan); api.on("unregister", scan); scan();
  void fetch("/api/auth/session").then((r) => r.json()).then((j) => set({ session: j.address ?? null })).catch(() => {});
}
const nice = (e: unknown) => { const m = (e as Error)?.message ?? String(e); return /reject|denied|cancel|declin/i.test(m) ? "You cancelled in the wallet." : m; };
export async function connect(w: Wallet) {
  set({ busy: true, error: undefined });
  try {
    const { accounts } = await w.features["standard:connect"].connect();
    const account = accounts[0] as Account | undefined;
    if (!account) throw new Error("That wallet shared no account.");
    off?.();
    off = w.features["standard:events"]?.on("change", ({ accounts: a }: { accounts?: Account[] }) => { if (a && a[0]?.address !== st.account?.address) set({ account: a[0] ?? null, wallet: a[0] ? w : null }); });
    set({ wallet: w, account, busy: false });
  } catch (e) { set({ busy: false, error: nice(e) }); }
}
export async function signIn() {
  const { wallet: w, account: a } = st;
  if (!w || !a) return;
  set({ busy: true, error: undefined });
  try {
    const post = async (path: string, body: object) => { const r = await fetch(path, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) }); const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.error ?? "Sign-in is unavailable right now."); return j; };
    const { nonce, message } = await post("/api/auth/nonce", { address: a.address });
    // Only sign text that names this site and this wallet.
    if (!String(message).startsWith(`${location.host} wants you to sign in with your Solana account:\n${a.address}\n`)) throw new Error("The sign-in text did not match this site.");
    const [{ signature }] = await w.features["solana:signMessage"].signMessage({ account: a, message: new TextEncoder().encode(message) });
    const { address } = await post("/api/auth/verify", { address: a.address, nonce, signature: base58.encode(new Uint8Array(signature)) });
    set({ session: address, busy: false });
  } catch (e) { set({ busy: false, error: nice(e) }); }
}
export async function disconnect() {
  off?.(); off = undefined;
  await st.wallet?.features["standard:disconnect"]?.disconnect().catch(() => {});
  await fetch("/api/auth/session", { method: "DELETE" }).catch(() => {});
  set({ wallet: null, account: null, session: null, error: undefined });
}
