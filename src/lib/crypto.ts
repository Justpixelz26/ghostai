/**
 * Local encryption.
 * One random 256-bit data key encrypts every record with AES-GCM. That key is stored wrapped:
 *  - "device": wrapped by a non-extractable key held in this browser. No password, protects against copied files.
 *  - "passphrase": wrapped by a key derived from your passphrase (Argon2id). Nothing opens without it.
 * A recovery code can hold a second wrapped copy.
 */
import { argon2id } from "hash-wasm";

const te = new TextEncoder();
const td = new TextDecoder();
type Bytes = Uint8Array<ArrayBuffer>;
export type Sealed = { iv: Bytes; ct: Bytes };
export const random = (n: number): Bytes => crypto.getRandomValues(new Uint8Array(n));

const AES = { name: "AES-GCM", length: 256 } as const;
export const newDataKey = () => crypto.subtle.generateKey(AES, true, ["encrypt", "decrypt"]);
export const newDeviceKey = () => crypto.subtle.generateKey(AES, false, ["wrapKey", "unwrapKey"]);

export async function seal(key: CryptoKey, value: unknown, context: string): Promise<Sealed> {
  const iv = random(12);
  const ct = await crypto.subtle.encrypt({ name: "AES-GCM", iv, additionalData: te.encode(context) }, key, te.encode(JSON.stringify(value)));
  return { iv, ct: new Uint8Array(ct) };
}
export async function open<T>(key: CryptoKey, s: Sealed, context: string): Promise<T> {
  const pt = await crypto.subtle.decrypt({ name: "AES-GCM", iv: s.iv, additionalData: te.encode(context) }, key, s.ct);
  return JSON.parse(td.decode(pt)) as T;
}

export async function wrap(dataKey: CryptoKey, by: CryptoKey): Promise<Sealed> {
  const iv = random(12);
  return { iv, ct: new Uint8Array(await crypto.subtle.wrapKey("raw", dataKey, by, { name: "AES-GCM", iv })) };
}
export const unwrap = (s: Sealed, by: CryptoKey) =>
  crypto.subtle.unwrapKey("raw", s.ct, by, { name: "AES-GCM", iv: s.iv }, AES, true, ["encrypt", "decrypt"]);

export const KDF = { memorySize: 65536, iterations: 3, parallelism: 1, hashLength: 32 };
export async function keyFromSecret(secret: string, salt: Bytes, p = KDF): Promise<CryptoKey> {
  const raw = await argon2id({ password: secret.normalize("NFKC"), salt, ...p, outputType: "binary" });
  return crypto.subtle.importKey("raw", new Uint8Array(raw), "AES-GCM", false, ["wrapKey", "unwrapKey", "encrypt", "decrypt"]);
}

const B32 = "ABCDEFGHJKMNPQRSTVWXYZ0123456789";
/** 160 random bits in groups of four. */
export function newRecoveryCode() {
  const b = random(32);
  return Array.from(b, (x) => B32[x & 31]).join("").replace(/(.{4})(?=.)/g, "$1-");
}
export const cleanCode = (s: string) => s.toUpperCase().replace(/[^A-Z0-9]/g, "");
export const b64 = (u: Uint8Array) => { let s = ""; for (const x of u) s += String.fromCharCode(x); return btoa(s); };
export const unb64 = (s: string): Bytes => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
