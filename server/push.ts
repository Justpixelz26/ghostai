import { createECDH, createHmac } from "node:crypto";
import { sendNotification } from "web-push";
import { secret } from "./session.js";
/** The key that signs alerts comes from SESSION_SECRET, so there is no second secret to look after. Changing SESSION_SECRET ends every watch. */
export function vapid() {
  const e = createECDH("prime256v1");
  const d = createHmac("sha256", secret()).update("ghostai web push v1").digest();
  e.setPrivateKey(d);
  return { publicKey: e.getPublicKey().toString("base64url"), privateKey: d.toString("base64url") };
}
/** Only the push services that browsers really use. Anything else could point this server at a private address. */
export function pushHost(s: unknown): s is string {
  if (typeof s !== "string" || s.length > 900) return false;
  try {
    const u = new URL(s), h = u.hostname;
    return u.protocol === "https:" && !u.port && !u.username && (h === "fcm.googleapis.com" || h === "web.push.apple.com" || h.endsWith(".push.apple.com") || h.endsWith(".push.services.mozilla.com") || h.endsWith(".notify.windows.com"));
  } catch { return false; }
}
export type Sub = { endpoint: string; p256dh: string; auth: string };
/** Text is encrypted to the browser that asked for it. Returns "gone" when that browser no longer accepts alerts. */
export async function push(s: Sub, body: { title: string; body: string; url: string }): Promise<"ok" | "gone" | "failed"> {
  if (!pushHost(s.endpoint)) return "gone";
  try {
    await sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, JSON.stringify(body), { vapidDetails: { subject: "https://ghostai-tau.vercel.app", ...vapid() }, TTL: 86400, timeout: 10_000 });
    return "ok";
  } catch (e) {
    const c = (e as { statusCode?: number }).statusCode;
    console.error("push", c ?? (e as Error).name);
    return c === 404 || c === 410 ? "gone" : "failed";
  }
}
