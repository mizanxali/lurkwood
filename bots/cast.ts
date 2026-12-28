import type { Rng } from '../src/core/rng';
import { newSave, type Save } from '../src/core/save';
import type { SpeciesId } from '../src/core/species';

const S = 1000;
const MIN = 60 * S;

/** Who a trainer is: what it starts with, and how it behaves. */
export interface Temper {
  alias: string;
  starter: SpeciesId;
  /** Level of the starter, then of the two that can be stolen. */
  levels: [number, number, number];
  eggs: number;
  /** Shortest and longest time it thinks over a move. */
  pace: [number, number];
  /** About how often it puts up a bubble, and goes stealing if it may. */
  bubbleEvery: number;
  stealEvery: number;
  /** Throws a snare once the prey is below this share of its health. */
  snareBelow: number;
}

export const CAST: Record<string, Temper> = {
  bramwick: {
    alias: 'Old Bramwick', starter: 'jackalope', levels: [9, 6, 5], eggs: 1,
    pace: [1500, 3000], bubbleEvery: 8 * MIN, stealEvery: 15 * MIN, snareBelow: 0.35,
  },
  nettle: {
    alias: 'Nettle', starter: 'fox', levels: [8, 5, 5], eggs: 1,
    pace: [500, 1200], bubbleEvery: 20 * MIN, stealEvery: 3 * MIN, snareBelow: 0.6,
  },
  pip: {
    alias: 'Pip', starter: 'axolotl', levels: [4, 2, 2], eggs: 5,
    pace: [900, 2600], bubbleEvery: 6 * MIN, stealEvery: 10 * MIN, snareBelow: 0.8,
  },
};

/** Anyone else is an ordinary trainer with the name you give. */
export const temperOf = (name: string): Temper =>
  CAST[name.toLowerCase()] ?? {
    alias: name.slice(0, 16), starter: 'fox', levels: [5, 4, 3], eggs: 1,
    pace: [900, 2000], bubbleEvery: 10 * MIN, stealEvery: 8 * MIN, snareBelow: 0.5,
  };

/** A first save, as the game makes it, then set to the trainer's strength. */
export const firstSave = (t: Temper, me: string, now: number, rng: Rng): Save => {
  const s = newSave(t.alias, me, t.starter, now, rng);
  const creatures = s.creatures.map((c, i) => ({ ...c, level: t.levels[i] ?? c.level }));
  const [first] = s.eggs;
  const eggs = Array.from({ length: t.eggs }, (_, i) => ({
    ...first, id: rng.hex(12), hatchAt: now + (i + 1) * MIN,
  }));
  return { ...s, creatures, eggs };
};
