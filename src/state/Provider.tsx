import React, { useEffect, useMemo, useSyncExternalStore, type ReactNode } from 'react';
import { SdkMesh } from '../net/sdkMesh';
import { GameContext } from './context';
import { GameStore } from './store';
import { phoneVault } from './vault';

/** One per process: the mesh must outlive any screen. */
const store = new GameStore(new SdkMesh(), phoneVault);
let loaded = false;

export default function Provider({ children }: { children: ReactNode }) {
  useEffect(() => {
    if (loaded) return;
    loaded = true;
    store.load().catch(e => console.error('load', e));
  }, []);
  const view = useSyncExternalStore(store.subscribe, store.getView);
  const game = useMemo(() => ({ view, actions: store.actions }), [view]);
  return <GameContext.Provider value={game}>{children}</GameContext.Provider>;
}
