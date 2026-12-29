import { Component, type ReactNode } from "react";
const KEY = "ghostai-reload";
/** After an update, a page that was already open asks for files that no longer exist. Loading it again fixes that. Never more than once in 20 seconds, so it cannot loop. */
export function reloadOnce() {
  try { const t = Number(sessionStorage.getItem(KEY)); if (Date.now() - t < 20_000) return false; sessionStorage.setItem(KEY, String(Date.now())); } catch { return false; }
  location.reload();
  return true;
}
/** Background fetches may fail quietly. Only something the visitor asked for is worth a reload. */
let quiet = 0;
export const quietly = (f: () => Promise<unknown>) => { quiet++; void f().catch(() => {}).finally(() => { quiet--; }); };
addEventListener("vite:preloadError", (e) => { if (!quiet && reloadOnce()) e.preventDefault(); });
/** Shows a way out instead of an empty page when something breaks. */
export class Catch extends Component<{ children: ReactNode }, { bad: boolean }> {
  state = { bad: false };
  static getDerivedStateFromError() { return { bad: true }; }
  componentDidCatch(e: Error) { if (/import|module|chunk|dynamically|load/i.test(e.message)) reloadOnce(); }
  render() {
    if (!this.state.bad) return this.props.children;
    return <main className="grid min-h-dvh place-content-center gap-4 p-6 text-center"><h1 className="head">This page did not load.</h1><p className="text-soft">Your chats and vault are safe on this device.</p><button className="btn btn-main mx-auto" onClick={() => location.reload()}>Load it again</button><a className="link mx-auto" href="/">Go to the start</a></main>;
  }
}
