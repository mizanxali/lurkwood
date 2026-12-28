import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSyncExternalStore } from 'react';
import { isMuted, setMuted } from '../sound';

const KEY = 'lurkwood.muted';
const listeners = new Set<() => void>();

const apply = (on: boolean) => {
  setMuted(on);
  listeners.forEach(f => f());
};

/** Brings back last time's choice. Resolves before the first note is asked for. */
export const recallMuted = async (): Promise<void> => {
  try {
    apply((await AsyncStorage.getItem(KEY)) === 'yes');
  } catch {
    // Then the game simply starts out loud.
  }
};

export const changeMuted = (on: boolean) => {
  apply(on);
  AsyncStorage.setItem(KEY, on ? 'yes' : 'no').catch(() => {});
};

export const useMuted = (): boolean => useSyncExternalStore(
  f => {
    listeners.add(f);
    return () => {
      listeners.delete(f);
    };
  },
  isMuted,
);
