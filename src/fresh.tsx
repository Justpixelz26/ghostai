import { Component, type ReactNode } from "react";
const KEY = "ghostai-reload";
/** After an update, a page that was already open asks for files that no longer exist. Loading it again fixes that. Never more than once in 20 seconds, so it cannot loop. */
export function reloadOnce(why = "") {
  try { const t = Number(sessionStorage.getItem(KEY)); if (Date.now() - t < 20_000) return false; sessionStorage.setItem(KEY, String(Date.now())); } catch { return false; }
  // A browser may have kept the "missing" answer it got in the middle of an update. Asking again past its cache clears that.
  const files = [...performance.getEntriesByType("resource").map((r) => r.name), ...(why.match(/https?:\/\/\S+\.js/g) ?? [])].filter((u) => u.startsWith(`${location.origin}/assets/`) && /\.(js|css)$/.test(u));
  const again = Promise.allSettled([...new Set(files)].map((u) => fetch(u, { cache: "reload" })));
  void Promise.race([again, new Promise((r) => setTimeout(r, 6000))]).then(() => location.reload());
  return true;
}
/** Background fetches may fail quietly. Only something the visitor asked for is worth a reload. */
let quiet = 0;
export const quietly = (f: () => Promise<unknown>) => { quiet++; void f().catch(() => {}).finally(() => { quiet--; }); };
addEventListener("vite:preloadError", (e) => { if (!quiet && reloadOnce(String((e as unknown as { payload?: Error }).payload?.message ?? ""))) e.preventDefault(); });
/** Shows a way out instead of an empty page when something breaks. */
export class Catch extends Component<{ children: ReactNode }, { bad: boolean }> {
  state = { bad: false };
  static getDerivedStateFromError() { return { bad: true }; }
  componentDidCatch(e: Error) { if (/import|module|chunk|dynamically|load/i.test(e.message)) reloadOnce(e.message); }
  render() {
    if (!this.state.bad) return this.props.children;
    return <main className="grid min-h-dvh place-content-center gap-4 p-6 text-center"><h1 className="head">This page did not load.</h1><p className="text-soft">Your chats and vault are safe on this device.</p><button className="btn btn-main mx-auto" onClick={() => location.reload()}>Load it again</button><a className="link mx-auto" href="/">Go to the start</a></main>;
  }
}
