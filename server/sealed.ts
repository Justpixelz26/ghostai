import { createCipheriv, createDecipheriv, hkdfSync, randomBytes, webcrypto } from "node:crypto";
import { secret } from "./session.js";
/** A task waits encrypted with a key made from SESSION_SECRET, so a copy of the database alone shows nothing. */
const taskKey = () => Buffer.from(hkdfSync("sha256", secret(), "", "ghostai background task v1", 32));
export function lock(v: unknown) { const iv = randomBytes(12), c = createCipheriv("aes-256-gcm", taskKey(), iv), b = Buffer.concat([c.update(JSON.stringify(v), "utf8"), c.final()]); return Buffer.concat([iv, c.getAuthTag(), b]).toString("base64"); }
export function unlock<T>(s: string): T { const b = Buffer.from(s, "base64"), d = createDecipheriv("aes-256-gcm", taskKey(), b.subarray(0, 12)); d.setAuthTag(b.subarray(12, 28)); return JSON.parse(Buffer.concat([d.update(b.subarray(28)), d.final()]).toString("utf8")); }
const { subtle } = webcrypto, EC = { name: "ECDH", namedCurve: "P-256" };
export const goodPub = (s: unknown): s is string => typeof s === "string" && /^[A-Za-z0-9+/]{87}=$/.test(s) && Buffer.from(s, "base64")[0] === 4;
/** A report is encrypted to a key that only the reader's browser holds. After this the server cannot open it. Its other half is in src/lib/hosted.ts. */
export async function sealTo(pub: string, v: unknown) {
  const theirs = await subtle.importKey("raw", Buffer.from(pub, "base64"), EC, false, []), mine = await subtle.generateKey(EC, true, ["deriveBits"]);
  const bits = await subtle.deriveBits({ name: "ECDH", public: theirs }, mine.privateKey, 256), h = await subtle.importKey("raw", bits, "HKDF", false, ["deriveKey"]);
  const k = await subtle.deriveKey({ name: "HKDF", hash: "SHA-256", salt: new Uint8Array(), info: new TextEncoder().encode("ghostai report v1") }, h, { name: "AES-GCM", length: 256 }, false, ["encrypt"]);
  const iv = randomBytes(12), ct = await subtle.encrypt({ name: "AES-GCM", iv }, k, new TextEncoder().encode(JSON.stringify(v)));
  return Buffer.concat([Buffer.from(await subtle.exportKey("raw", mine.publicKey)), iv, Buffer.from(ct)]).toString("base64");
}
