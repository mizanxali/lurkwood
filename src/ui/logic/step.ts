import type { Creature } from '../../core/creature';
import { artKey } from '../art/key';
import REACH from '../art/small/reach.json';

/** For a creature whose sheet has not been measured. */
const USUAL = [0.4, 0.48];

export const reachOf = (c: Pick<Creature, 'species' | 'level'>): readonly number[] =>
  (REACH as Record<string, number[]>)[artKey(c.species, c.level)] ?? USUAL;

/** How deep a blow may land in the foe, as a part of the screen width. */
const BITE = 0.13;
const LEAST = 0.07;
const MOST = 0.28;

/**
 * How far an attacker slides towards its foe, as a part of the screen width.
 * The sheets already lean forward by themselves, the big ones up to the edge of
 * the frame, so each goes only as far as leaves the two of them side by side.
 */
export const stepOf = (
  me: Pick<Creature, 'species' | 'level'>, foe: Pick<Creature, 'species' | 'level'>,
  gap: number, mySize: number, foeSize: number,
): number => {
  const half = reachOf(foe)[0] * foeSize;
  const room = gap - reachOf(me)[1] * mySize - half;
  // Never past the middle of a small one.
  return Math.max(LEAST, Math.min(MOST, room + Math.min(BITE, half * 0.7)));
};
