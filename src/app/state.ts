import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import * as V from "../lib/vault";
import { loadState, onLoad, savedModels, settings } from "../lib/inference";
import type { Settings } from "../lib/types";
import { onWallet, walletState } from "../lib/wallet";
export const useVault = () => useSyncExternalStore(V.subscribe, V.getState);
export const useLoad = () => useSyncExternalStore(onLoad, loadState);
export const useWallet = () => useSyncExternalStore(onWallet, walletState);
export function useStore<T>(s: V.Store): T[] | null {
  const [v, set] = useState<T[] | null>(null);
  useEffect(() => { let on = true; const f = () => { void V.all<T>(s).then((x) => on && set(x)).catch(() => {}); }; f(); const u = V.subscribeStore(s, f); return () => { on = false; u(); }; }, [s]);
  return v;
}
export function useSettings(): Settings | null {
  const [v, set] = useState<Settings | null>(null);
  useEffect(() => { let on = true; const f = () => { void settings().then((x) => on && set(x)).catch(() => {}); }; f(); const u = V.subscribeStore("settings", f); return () => { on = false; u(); }; }, []);
  return v;
}
export function useSaved() {
  const [v, set] = useState<string[]>([]);
  const l = useLoad();
  const refresh = useCallback(() => { void savedModels().then(set).catch(() => {}); }, []);
  useEffect(refresh, [refresh, l.model]);
  return { saved: v, refresh };
}
