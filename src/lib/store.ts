import type { CacheManager } from "@wllama/wllama";

/** Private windows and some in-app browsers refuse file storage. There a model is held in memory until the page closes. */
class InMemory {
  files = new Map<string, Blob>();
  isSupported() { return true; }
  canWriteAt() { return false; }
  async read(key: string) { return this.files.get(key) ?? null; }
  async write(key: string, stream: ReadableStream) {
    const rd = stream.getReader(), parts: Blob[] = [];
    let hold: BlobPart[] = [], held = 0;
    // Joined in pieces, so the browser can move them out of the page's own memory.
    const flush = () => { if (held) parts.push(new Blob(hold)); hold = []; held = 0; };
    for (;;) { const { done, value } = await rd.read(); if (done) break; hold.push(value as BlobPart); held += (value as Uint8Array).length; if (held > 16e6) flush(); }
    flush();
    this.files.set(key, new Blob(parts));
  }
  async getSize(key: string) { return this.files.get(key)?.size ?? -1; }
  async list() { return [...this.files].map(([key, b]) => ({ key, size: b.size })); }
  async delete(key: string) { this.files.delete(key); }
}
let memory = false, store: Promise<CacheManager> | undefined;
export const heldInMemory = () => memory;
export const modelStore = () => (store ??= (async () => {
  const { CacheManager } = await import("@wllama/wllama");
  try { await navigator.storage.getDirectory(); return new CacheManager(); } catch { memory = true; return new CacheManager([new InMemory()]); }
})());
