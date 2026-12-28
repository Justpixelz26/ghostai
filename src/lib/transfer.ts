import { base58 } from "@scure/base";
import { rpc, SOL } from "./solana";
import { walletState } from "./wallet";
import { uid, type AgentWallet } from "./types";
import * as V from "./vault";

/** Makes a normal Solana keypair on this device. The key is stored encrypted and is never shown to a model. */
export async function createAgentWallet(agentId: string): Promise<AgentWallet> {
  const { ed25519 } = await import("@noble/curves/ed25519.js");
  const seed = crypto.getRandomValues(new Uint8Array(32));
  const w: AgentWallet = { id: uid(), agentId, address: base58.encode(ed25519.getPublicKey(seed)), seed: base58.encode(seed), backedUp: false, created: Date.now() };
  await V.put("wallets", w);
  seed.fill(0);
  return w;
}
/** The format Phantom and Solflare import. */
export async function exportKey(w: AgentWallet) {
  const { ed25519 } = await import("@noble/curves/ed25519.js");
  const seed = base58.decode(w.seed), full = new Uint8Array(64);
  full.set(seed); full.set(ed25519.getPublicKey(seed), 32);
  return base58.encode(full);
}
export type Prepared = { fee: number; ok: boolean; error?: string; send: () => Promise<string> };
/** Builds and simulates. Nothing leaves until send() runs, which only a person's click does. */
export async function prepare(from: { kind: "agent"; wallet: AgentWallet } | { kind: "connected" }, to: string, sol: number): Promise<Prepared> {
  const k = await import("@solana/kit");
  const { getTransferSolInstruction } = await import("@solana-program/system");
  const lamports = BigInt(Math.round(sol * SOL));
  if (lamports <= 0n) throw new Error("Enter an amount above zero.");
  const { value: bh } = await rpc<{ value: { blockhash: string; lastValidBlockHeight: number } }>("getLatestBlockhash", [{ commitment: "confirmed" }]);
  const own = from.kind === "agent" ? await k.createKeyPairSignerFromPrivateKeyBytes(base58.decode(from.wallet.seed)) : null;
  const acct = walletState().account;
  if (!own && !acct) throw new Error("Connect a wallet first.");
  const signer = own ?? k.createNoopSigner(k.address(acct!.address));
  const msg = k.pipe(
    k.createTransactionMessage({ version: 0 }),
    (m) => k.setTransactionMessageFeePayerSigner(signer, m),
    (m) => k.setTransactionMessageLifetimeUsingBlockhash({ blockhash: k.blockhash(bh.blockhash), lastValidBlockHeight: BigInt(bh.lastValidBlockHeight) }, m),
    (m) => k.appendTransactionMessageInstruction(getTransferSolInstruction({ source: signer, destination: k.address(to), amount: k.lamports(lamports) }), m),
  );
  const compiled = k.compileTransaction(msg);
  const wire = k.getBase64EncodedWireTransaction(compiled);
  const sim = await rpc<{ value: { err: unknown; logs?: string[] } }>("simulateTransaction", [wire, { encoding: "base64", sigVerify: false, commitment: "confirmed" }]);
  const why = sim.value.err ? (JSON.stringify(sim.value.err).includes("InsufficientFunds") || sim.value.logs?.some((l) => /insufficient/i.test(l)) || JSON.stringify(sim.value.err).includes("AccountNotFound") ? "This wallet does not hold enough SOL." : `Solana would reject this: ${JSON.stringify(sim.value.err)}`) : undefined;
  return {
    fee: 5000 / SOL, ok: !why, error: why,
    async send() {
      if (own) { const signed = await k.signTransactionMessageWithSigners(msg); return rpc<string>("sendTransaction", [k.getBase64EncodedWireTransaction(signed), { encoding: "base64", preflightCommitment: "confirmed" }]); }
      const { wallet, account } = walletState();
      const bytes = new Uint8Array(k.getTransactionEncoder().encode(compiled));
      const f = wallet!.features["solana:signAndSendTransaction"];
      if (!f) throw new Error("This wallet cannot send from a website.");
      const [{ signature }] = await f.signAndSendTransaction({ account, chain: "solana:mainnet", transaction: bytes });
      return base58.encode(new Uint8Array(signature));
    },
  };
}
export async function confirmed(sig: string) {
  for (let i = 0; i < 30; i++) {
    const s = (await rpc<{ value: ({ confirmationStatus: string; err: unknown } | null)[] }>("getSignatureStatuses", [[sig]])).value[0];
    if (s?.err) throw new Error("The transaction failed on Solana.");
    if (s && s.confirmationStatus !== "processed") return true;
    await new Promise((r) => setTimeout(r, 2000));
  }
  return false;
}
