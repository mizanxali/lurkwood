import { useSyncExternalStore } from 'react';

/** Where the player is. A battle covers all of these while it lasts. */
export type Place =
  | { at: 'forest' }
  | { at: 'den' }
  | { at: 'creature'; id: string; from: 'den' | 'forest' }
  | { at: 'journal' };

let place: Place = { at: 'forest' };
const listeners = new Set<() => void>();

export const go = (p: Place) => {
  place = p;
  listeners.forEach(f => f());
};

/** One step back. False at the root, so Android can leave the app. */
export const back = (): boolean => {
  if (place.at === 'forest') return false;
  go(place.at === 'creature' ? { at: place.from } : { at: 'forest' });
  return true;
};

const subscribe = (f: () => void) => {
  listeners.add(f);
  return () => {
    listeners.delete(f);
  };
};

export const usePlace = (): Place => useSyncExternalStore(subscribe, () => place);
