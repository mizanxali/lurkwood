import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useSyncExternalStore } from 'react';

/**
 * Whether the "how to play" cards are up. They open by themselves once for every
 * new trainer, and again whenever the journal asks.
 */

const KEY = 'lurkwood.taught';

interface Lesson {
  /** `createdAt` of the last trainer who has seen it. Undefined until read. */
  taught: number | null | undefined;
  asked: boolean;
}

let now: Lesson = { taught: undefined, asked: false };
const listeners = new Set<() => void>();
const set = (p: Partial<Lesson>) => {
  now = { ...now, ...p };
  listeners.forEach(f => f());
};

/** Says nothing until the phone has answered, so nobody sees it flash by. */
export const isDue = (l: Lesson, trainer: number | undefined): boolean =>
  trainer !== undefined && (l.asked || (l.taught !== undefined && l.taught !== trainer));

export const askLesson = () => set({ asked: true });

export const endLesson = (trainer: number) => {
  set({ asked: false, taught: trainer });
  AsyncStorage.setItem(KEY, String(trainer)).catch(() => {});
};

const recall = async () => {
  if (now.taught !== undefined) return;
  const raw = await AsyncStorage.getItem(KEY).catch(() => null);
  if (now.taught === undefined) set({ taught: raw === null ? null : Number(raw) });
};

export const useLesson = (trainer: number | undefined): boolean => {
  useEffect(() => {
    recall();
  }, []);
  const l = useSyncExternalStore(
    f => {
      listeners.add(f);
      return () => {
        listeners.delete(f);
      };
    },
    () => now,
  );
  return isDue(l, trainer);
};
