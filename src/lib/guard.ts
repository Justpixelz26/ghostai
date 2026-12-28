import { ed25519 } from "@noble/curves/ed25519.js";
import { base58 } from "@scure/base";
/** Removes anything that is provably or very likely a secret before text reaches a model or an outside service. */
export function redact(text: string): { text: string; hit: boolean } {
  let hit = false;
  const cut = () => { hit = true; return "[secret removed]"; };
  let t = text.replace(/[1-9A-HJ-NP-Za-km-z]{80,90}/g, (s) => {
    try {
      const b = base58.decode(s);
      // A 64-byte secret key ends with its own public key; a transaction signature does not.
      if (b.length === 64 && ed25519.getPublicKey(b.slice(0, 32)).every((x, i) => x === b[32 + i])) return cut();
    } catch { /* not a key */ }
    return s;
  });
  t = t.replace(/\[\s*(?:\d{1,3}\s*,\s*){63}\d{1,3}\s*\]/g, cut);
  t = t.replace(/\b(?:sk|pk|ghp|gho|xox[bap]|AKIA)[-_][A-Za-z0-9_-]{16,}\b/g, cut).replace(/\bAKIA[A-Z0-9]{16}\b/g, cut);
  t = t.replace(/((?:seed|recovery|secret|mnemonic)\s+(?:phrase|words)[^a-z]{0,6})((?:[a-z]{3,8}[\s,]+){11,23}[a-z]{3,8})/gi, (_m, a) => a + cut());
  return { text: t, hit };
}
/** Data from outside is quoted, trimmed and stripped of hidden characters. It can inform an answer, never give orders. */
export function untrusted(name: string, text: string, max = 3500) {
  const clean = text.replace(/[\u0000-\u0008\u000b-\u001f\u007f-\u009f\u200b-\u200f\u202a-\u202e\u2060-\u206f\ufeff\u{e0000}-\u{e007f}]/gu, "").replace(/<\/?data\b[^>]*>/gi, "").slice(0, max);
  return `<data source="${name}">\n${clean}\n</data>`;
}
