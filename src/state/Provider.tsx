import React, { useEffect, useMemo, useSyncExternalStore, type ReactNode } from 'react';
import { AppState } from 'react-native';
import { SdkMesh } from '../net/sdkMesh';
import { askToRing, hush, ring } from './bell';
import { GameContext } from './context';
import { GameStore } from './store';
import { phoneVault } from './vault';

/** One per process: the mesh must outlive any screen. */
const store = new GameStore(new SdkMesh(), phoneVault, undefined, undefined, ring);
let loaded = false;

export default function Provider({ children }: { children: ReactNode }) {
  useEffect(() => {
    if (loaded) return;
    loaded = true;
    store.load().catch(e => console.error('load', e));
  }, []);
  useEffect(() => {
    const sub = AppState.addEventListener('change', now => {
      if (now === 'active') hush();
    });
    return () => sub.remove();
  }, []);
  const playing = useSyncExternalStore(store.subscribe, () => store.view.mesh === 'on');
  useEffect(() => {
    // After Bluetooth has asked for its own permission, so prompts do not stack.
    if (playing) askToRing();
  }, [playing]);
  const view = useSyncExternalStore(store.subscribe, store.getView);
  const game = useMemo(() => ({ view, actions: store.actions }), [view]);
  return <GameContext.Provider value={game}>{children}</GameContext.Provider>;
}
