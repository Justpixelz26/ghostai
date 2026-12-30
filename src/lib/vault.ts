import { openDB, type IDBPDatabase } from "idb";
import * as C from "./crypto";

export type Store = "conversations" | "agents" | "memories" | "runs" | "wallets" | "drafts" | "watch" | "settings";
export const STORES: Store[] = ["conversations", "agents", "memories", "runs", "wallets", "drafts", "watch", "settings"];
type Row = { id: string; at: number; data: C.Sealed };
type Meta = {
  id: "vault";
  mode: "device" | "passphrase";
  device?: { key: CryptoKey; wrapped: C.Sealed };
  pass?: { salt: Uint8Array<ArrayBuffer>; wrapped: C.Sealed };
  recovery?: { salt: Uint8Array<ArrayBuffer>; wrapped: C.Sealed };
  idleMinutes: number;
};
export type VaultState = { status: "loading" | "locked" | "open" | "error"; mode: "device" | "passphrase"; recovery: boolean; idleMinutes: number; error?: string };

let db: IDBPDatabase | null = null;
let key: CryptoKey | null = null;
let meta: Meta | null = null;
let state: VaultState = { status: "loading", mode: "device", recovery: false, idleMinutes: 30 };
const subs = new Set<() => void>();
const dataSubs = new Map<Store, Set<() => void>>();
const channel = typeof BroadcastChannel === "undefined" ? null : new BroadcastChannel("ghostai");
channel?.addEventListener("message", (e) => {
  if (e.data === "lock") lock(false);
  else if (e.data === "reload") location.reload();
  else dataSubs.get(e.data as Store)?.forEach((f) => f());
});

const emit = (patch: Partial<VaultState> = {}) => {
  state = { ...state, mode: meta?.mode ?? "device", recovery: !!meta?.recovery, idleMinutes: meta?.idleMinutes ?? 30, ...patch };
  subs.forEach((f) => f());
};
export const getState = () => state;
export const subscribe = (f: () => void) => { subs.add(f); return () => { subs.delete(f); }; };
export const subscribeStore = (s: Store, f: () => void) => {
  if (!dataSubs.has(s)) dataSubs.set(s, new Set());
  dataSubs.get(s)!.add(f);
  return () => { dataSubs.get(s)!.delete(f); };
};
const changed = (s: Store) => { dataSubs.get(s)?.forEach((f) => f()); channel?.postMessage(s); };

async function database() {
  db ??= await openDB("ghostai", 1, {
    upgrade(d) { d.createObjectStore("meta", { keyPath: "id" }); for (const s of STORES) d.createObjectStore(s, { keyPath: "id" }); },
    blocking() { db?.close(); db = null; },
  });
  return db;
}

export async function start() {
  try {
    const d = await database();
    meta = ((await d.get("meta", "vault")) as Meta | undefined) ?? null;
    if (!meta) {
      const dk = await C.newDataKey();
      const dev = await C.newDeviceKey();
      meta = { id: "vault", mode: "device", device: { key: dev, wrapped: await C.wrap(dk, dev) }, idleMinutes: 30 };
      await d.put("meta", meta);
      key = dk;
      void navigator.storage?.persist?.();
      return emit({ status: "open" });
    }
    if (meta.mode === "device") { key = await C.unwrap(meta.device!.wrapped, meta.device!.key); return emit({ status: "open" }); }
    emit({ status: "locked" });
  } catch (e) {
    emit({ status: "error", error: `This browser would not open local storage (${(e as Error).message}). Private windows often block it.` });
  }
}

export async function unlock(secret: string, kind: "pass" | "recovery" = "pass") {
  const slot = kind === "pass" ? meta?.pass : meta?.recovery;
  if (!slot) throw new Error("No recovery code was set up for this vault.");
  try { key = await C.unwrap(slot.wrapped, await C.keyFromSecret(kind === "pass" ? secret : C.cleanCode(secret), slot.salt)); }
  catch { throw new Error(kind === "pass" ? "That passphrase does not open this vault." : "That recovery code does not open this vault."); }
  emit({ status: "open" });
}
export function lock(tell = true) {
  if (meta?.mode !== "passphrase") return;
  key = null;
  if (tell) channel?.postMessage("lock");
  emit({ status: "locked" });
}

/** Turns on the passphrase and returns a fresh recovery code. The passwordless copy of the key is removed. */
export async function setPassphrase(pass: string) {
  if (pass.length < 10) throw new Error("Use at least 10 characters.");
  const k = need();
  const salt = C.random(16), rsalt = C.random(16), code = C.newRecoveryCode();
  const next: Meta = {
    id: "vault", mode: "passphrase", idleMinutes: meta?.idleMinutes ?? 30,
    pass: { salt, wrapped: await C.wrap(k, await C.keyFromSecret(pass, salt)) },
    recovery: { salt: rsalt, wrapped: await C.wrap(k, await C.keyFromSecret(C.cleanCode(code), rsalt)) },
  };
  await (await database()).put("meta", next);
  meta = next;
  emit();
  return code;
}
export async function setIdle(minutes: number) { meta = { ...meta!, idleMinutes: minutes }; await (await database()).put("meta", meta); emit(); }
/** Re-checks the passphrase before something sensitive, even when the vault is already open. */
export async function confirmPassphrase(pass: string) {
  if (!meta?.pass) throw new Error("Set a vault passphrase first.");
  try { await C.unwrap(meta.pass.wrapped, await C.keyFromSecret(pass, meta.pass.salt)); } catch { throw new Error("That passphrase is not right."); }
}

const need = () => { if (!key) throw new Error("The vault is locked."); return key; };
export async function put<T extends { id: string }>(s: Store, v: T) {
  const data = await C.seal(need(), v, `${s}/${v.id}`);
  await (await database()).put(s, { id: v.id, at: Date.now(), data } satisfies Row);
  changed(s);
}
export async function get<T>(s: Store, id: string): Promise<T | undefined> {
  const r = (await (await database()).get(s, id)) as Row | undefined;
  return r && C.open<T>(need(), r.data, `${s}/${r.id}`);
}
export async function all<T>(s: Store): Promise<T[]> {
  const k = need();
  const rows = (await (await database()).getAll(s)) as Row[];
  rows.sort((a, b) => b.at - a.at);
  return Promise.all(rows.map((r) => C.open<T>(k, r.data, `${s}/${r.id}`)));
}
export async function del(s: Store, id: string) { await (await database()).delete(s, id); changed(s); }
export async function count(s: Store) { return (await database()).count(s); }
export async function raw(s: Store) { return (await database()).getAll(s) as Promise<Row[]>; }

/** Erases every record, the keys, and downloaded models. */
export async function eraseAll() {
  key = null;
  const d = await database();
  d.close(); db = null;
  // This also ends this browser's alerts, so a background watch stops even when the vault was locked.
  for (const r of (await globalThis.navigator?.serviceWorker?.getRegistrations?.().catch(() => [])) ?? []) { await r.pushManager?.getSubscription().then((s) => s?.unsubscribe()).catch(() => {}); await r.unregister().catch(() => {}); }
  await new Promise<void>((res, rej) => { const r = indexedDB.deleteDatabase("ghostai"); r.onsuccess = () => res(); r.onerror = () => rej(r.error); r.onblocked = () => res(); });
  for (const k of (await globalThis.caches?.keys?.()) ?? []) if (k.startsWith("webllm")) await caches.delete(k);
  try { localStorage.clear(); sessionStorage.clear(); } catch { /* storage may be off */ }
  channel?.postMessage("reload");
}

type Backup = { app: "ghostai"; version: 1; salt: string; iv: string; ct: string };
/** Private agent keys are left out on purpose; they have their own backup step. */
export async function exportAll(pass: string, only?: Store[]): Promise<string> {
  if (pass.length < 10) throw new Error("Use at least 10 characters.");
  const out: Record<string, unknown[]> = {};
  for (const s of only ?? STORES.filter((x) => x !== "wallets" && x !== "settings")) out[s] = await all(s);
  const salt = C.random(16);
  const x = await C.seal(await C.keyFromSecret(pass, salt), out, "backup");
  return JSON.stringify({ app: "ghostai", version: 1, salt: C.b64(salt), iv: C.b64(x.iv), ct: C.b64(x.ct) } satisfies Backup);
}
export async function importAll(text: string, pass: string) {
  let b: Backup;
  try { b = JSON.parse(text); } catch { throw new Error("That file is not a GhostAi backup."); }
  if (b.app !== "ghostai" || b.version !== 1) throw new Error("That file is not a GhostAi backup.");
  let d: Record<string, { id: string }[]>;
  try { d = await C.open(await C.keyFromSecret(pass, C.unb64(b.salt)), { iv: C.unb64(b.iv), ct: C.unb64(b.ct) }, "backup"); }
  catch { throw new Error("That passphrase does not open this backup."); }
  let n = 0;
  for (const s of STORES) if (s !== "wallets" && s !== "settings") for (const v of d[s] ?? []) if (typeof v?.id === "string") { if (s === "agents") { delete (v as { hosted?: unknown }).hosted; delete (v as { job?: unknown }).job; } await put(s, v); n++; }
  return n;
}
