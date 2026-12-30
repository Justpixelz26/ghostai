import { b64, unb64 } from "./crypto";
/** Reports written while the app is closed arrive encrypted to a key that only this browser has. The other half is in server/sealed.ts. */
const EC = { name: "ECDH", namedCurve: "P-256" };
export type Report = { goal: string; answer: string; found: { tool: string; label: string; q: string; ok: boolean; text: string; name: string; url: string }[] };
export async function newReader() {
  const k = (await crypto.subtle.generateKey(EC, true, ["deriveBits"])) as CryptoKeyPair;
  return { pub: b64(new Uint8Array(await crypto.subtle.exportKey("raw", k.publicKey))), key: await crypto.subtle.exportKey("jwk", k.privateKey) };
}
export async function openReport(key: JsonWebKey, body: string): Promise<Report> {
  const b = unb64(body), mine = await crypto.subtle.importKey("jwk", key, EC, false, ["deriveBits"]), theirs = await crypto.subtle.importKey("raw", b.slice(0, 65), EC, false, []);
  const h = await crypto.subtle.importKey("raw", await crypto.subtle.deriveBits({ name: "ECDH", public: theirs }, mine, 256), "HKDF", false, ["deriveKey"]);
  const k = await crypto.subtle.deriveKey({ name: "HKDF", hash: "SHA-256", salt: new Uint8Array(), info: new TextEncoder().encode("ghostai report v1") }, h, { name: "AES-GCM", length: 256 }, false, ["decrypt"]);
  return JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: "AES-GCM", iv: b.slice(65, 77) }, k, b.slice(77))));
}
