import { catchChance, type BattleState } from '../../core/battle';
import { capacity, type Save } from '../../core/save';
import { SHIELDLESS_HEAT } from '../../core/tuning';
import type { NearbyTrainer, WildCreature } from '../../state/types';
import { countdown } from './format';

export interface Chance {
  ok: boolean;
  line: string;
}

/**
 * Why a creature can or cannot be stolen right now, as far as this phone can
 * tell. The owner's phone has the last word.
 */
export const canSteal = (s: Save, t: NearbyTrainer, w: WildCreature, now: number): Chance => {
  const no = (line: string): Chance => ({ ok: false, line });
  if (w.starter) return no(`${t.alias}'s first. It would never leave.`);
  if (w.raided) return no('Someone is already after it.');
  if (s.hunt) return no('Finish the hunt you are on first.');
  if (w.bubble && t.heat < SHIELDLESS_HEAT) return no('Its bubble is up. Wait for the pop.');
  if (!w.revenge) {
    if (t.mercy) return no(`${t.alias} was just robbed. Have a heart.`);
    if (t.coolUntil > now) return no(`${t.alias} is onto you. Try again in ${countdown(t.coolUntil - now)}.`);
  }
  if (s.snares < 1) return no('No snares left. They grow back.');
  if (s.creatures.length >= capacity(s)) return no('Your den is full. Make some room first.');
  if (w.revenge) return { ok: true, line: 'It was yours. Go and get it.' };
  if (t.wanted) return { ok: true, line: `${t.alias} is wanted. There is a reward in it.` };
  return { ok: true, line: 'Nobody is looking. Off you go.' };
};

export interface Odds {
  /** 0 to 1, for the dial. */
  part: number;
  word: string;
}

const WORDS: [number, string][] = [
  [0.15, 'No way'], [0.3, 'Slim'], [0.5, 'Maybe'], [0.7, 'Good'], [2, 'Now!'],
];

export const oddsOf = (s: BattleState): Odds => {
  const part = catchChance(s) / 1000;
  return { part, word: WORDS.find(([top]) => part < top)![1] };
};
