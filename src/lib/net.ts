/** Every outside request from tools goes through here. The model never chooses a host. */
export const HOSTS = ["api.dexscreener.com", "api.github.com", "raw.githubusercontent.com", "hn.algolia.com", "api.llama.fi", "en.wikipedia.org"] as const;
export class NetError extends Error {}
export async function getJson<T>(url: string, signal?: AbortSignal, max = 2_000_000): Promise<T> { return JSON.parse(await getText(url, signal, max)) as T; }
export async function getText(url: string, signal?: AbortSignal, max = 2_000_000): Promise<string> {
  const u = new URL(url);
  if (u.protocol !== "https:" || !(HOSTS as readonly string[]).includes(u.hostname) || u.port || u.username) throw new NetError(`Blocked: ${u.hostname} is not an approved data source.`);
  const timer = AbortSignal.timeout(15_000);
  let r: Response;
  try { r = await fetch(u, { signal: signal ? AbortSignal.any([signal, timer]) : timer, credentials: "omit", referrerPolicy: "no-referrer", redirect: "error" }); }
  catch (e) { if (signal?.aborted) throw e; throw new NetError(`${u.hostname} did not answer.`); }
  if (r.status === 429) throw new NetError(`${u.hostname} is limiting requests. Wait a minute and try again.`);
  if (!r.ok) throw new NetError(`${u.hostname} answered with error ${r.status}.`);
  const t = await r.text();
  if (t.length > max) return t.slice(0, max);
  return t;
}
/** Local runtimes must be on this computer. */
export function loopback(url: string) {
  let u: URL;
  try { u = new URL(url); } catch { throw new Error("Enter a full address such as http://127.0.0.1:11434"); }
  if (!["127.0.0.1", "localhost", "[::1]"].includes(u.hostname)) throw new Error("Only an address on this computer is allowed (127.0.0.1 or localhost).");
  if (u.protocol !== "http:" && u.protocol !== "https:") throw new Error("The address must start with http://");
  return u.origin;
}
export const localFetch = (url: string, init: RequestInit = {}) => {
  loopback(url);
  return fetch(url, { ...init, credentials: "omit", redirect: "error", targetAddressSpace: "loopback" } as RequestInit);
};
