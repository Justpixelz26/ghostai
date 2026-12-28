import { base58 } from "@scure/base";
/**
 * Reads creator fees from confirmed Pump.fun transactions.
 * A payment counts only when a Pump.fun program itself reports it in an event. Transfers and trading volume never count.
 * Layouts: @pump-fun/pump-sdk public IDLs, read 28 Dec 2026.
 */
export const PUMP = "6EF8rrecthR5Dkzon8Nwu78hRvfCKubJ14M5uBEwF6P";
export const PUMP_AMM = "pAMMBay6oceH9fJKBRHGP5D4bD4sWpmSwMn52FMfXEA";
const WSOL = "So11111111111111111111111111111111111111112";
const SYSTEM = "11111111111111111111111111111111";
const EVENT_TAG = "e445a52e51cb9a1d"; // Anchor's marker for a self-reported event
const EV = { collectCurve: "7a027f010ebf0caf", collectPool: "e8f5c2eeeada3a59", distribute: "a537817004b3ca28" };

export type RawTx = { slot?: number; blockTime: number | null; meta: { err: unknown; preBalances: number[]; postBalances: number[]; innerInstructions?: { index: number; instructions: Ix[] }[] | null } | null; transaction: { signatures: string[]; message: { accountKeys: { pubkey: string }[]; instructions: Ix[] } } };
type Ix = { programId?: string; data?: string; parsed?: { type?: string; info?: Record<string, any> }; program?: string };
export type Entry = { id: string; signature: string; at: number | null; kind: "creator-fee" | "deposit" | "spend"; lamports: number; note: string };
const hex = (b: Uint8Array) => Buffer.from(b).toString("hex");
const key = (b: Uint8Array, o: number) => base58.encode(b.slice(o, o + 32));
const u64 = (b: Uint8Array, o: number) => Number(Buffer.from(b).readBigUInt64LE(o));

/** Creator fees paid to `wallet` inside one transaction, in lamports. */
export function creatorFees(tx: RawTx, wallet: string): number {
  if (!tx.meta || tx.meta.err) return 0;
  let sum = 0;
  for (const g of tx.meta.innerInstructions ?? []) for (const ix of g.instructions) {
    if ((ix.programId !== PUMP && ix.programId !== PUMP_AMM) || !ix.data) continue;
    let d: Uint8Array;
    try { d = base58.decode(ix.data); } catch { continue; }
    if (d.length < 24 || hex(d.slice(0, 8)) !== EVENT_TAG) continue;
    const id = hex(d.slice(8, 16)), b = d.slice(16);
    if (ix.programId === PUMP && id === EV.collectCurve && key(b, 8) === wallet) {
      const quote = b.length >= 80 ? key(b, 48) : WSOL;
      if (quote === WSOL || quote === SYSTEM) sum += u64(b, 40);
    } else if (ix.programId === PUMP_AMM && id === EV.collectPool && key(b, 8) === wallet) sum += u64(b, 40);
    else if (ix.programId === PUMP && id === EV.distribute) {
      // timestamp, mint, curve, config, admin, then the list of {wallet, share in basis points}, then the total
      let o = 8 + 32 * 4;
      const n = Buffer.from(b).readUInt32LE(o); o += 4;
      if (n > 10 || b.length < o + n * 34 + 8) continue;
      let bps = 0;
      for (let i = 0; i < n; i++, o += 34) if (key(b, o) === wallet) bps += Buffer.from(b).readUInt16LE(o + 32);
      const quote = b.length >= o + 40 ? key(b, o + 8) : WSOL;
      if (bps && (quote === WSOL || quote === SYSTEM)) sum += Math.floor((u64(b, o) * bps) / 10000);
    }
  }
  return sum;
}
/** One transaction makes at most one entry per kind and wallet, so replays and overlaps cannot count twice. */
export function classify(tx: RawTx, wallets: string[]): Entry[] {
  if (!tx.meta || tx.meta.err) return [];
  const sig = tx.transaction.signatures[0], at = tx.blockTime ? tx.blockTime * 1000 : null, out: Entry[] = [];
  const set = [...new Set(wallets.filter(Boolean))];
  const fee = set.reduce((s, w) => s + creatorFees(tx, w), 0);
  if (fee) out.push({ id: `${sig}:creator-fee`, signature: sig, at, kind: "creator-fee", lamports: fee, note: "Reported by Pump.fun" });
  // Net change across the project's own wallets: moving money between them is neither income nor spending.
  const delta = tx.transaction.message.accountKeys.reduce((s, k, i) => (set.includes(k.pubkey) ? s + tx.meta!.postBalances[i] - tx.meta!.preBalances[i] : s), 0);
  const rest = delta - fee;
  if (rest > 0) out.push({ id: `${sig}:deposit`, signature: sig, at, kind: "deposit", lamports: rest, note: "Other deposit" });
  // With a fee claim, a small shortfall is the network fee or fees still held as wrapped SOL.
  else if (rest < 0 && !fee) out.push({ id: `${sig}:spend`, signature: sig, at, kind: "spend", lamports: -rest, note: "Left the treasury" });
  return out;
}
export function merge(entries: Entry[]) { return [...new Map(entries.map((e) => [e.id, e])).values()].sort((a, b) => (b.at ?? 0) - (a.at ?? 0)); }
export const total = (e: Entry[], k: Entry["kind"]) => e.filter((x) => x.kind === k).reduce((s, x) => s + x.lamports, 0);
