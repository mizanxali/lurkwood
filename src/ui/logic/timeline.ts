import type { BattleEvent, BattleState, Side } from '../../core/battle';
import type { Element } from '../../core/elements';
import { elementOf } from '../../core/creature';

/**
 * Turns the events of one round into beats to play one after another.
 *
 * Invariant: showing a round's events on top of the state before it ends at the
 * state after it. The screen can therefore animate from what it shows, and
 * never has to look at the new state until the last beat has played.
 */

export interface Shown {
  active: [number, number];
  hp: [number[], number[]];
  burn: [number[], number[]];
  stunned: [boolean[], boolean[]];
}

export const shownOf = (s: BattleState): Shown => ({
  active: [s.active[0], s.active[1]],
  hp: [s.teams[0].map(f => f.hp), s.teams[1].map(f => f.hp)],
  burn: [s.teams[0].map(f => f.burn), s.teams[1].map(f => f.burn)],
  stunned: [s.teams[0].map(f => f.stunned), s.teams[1].map(f => f.stunned)],
});

export const applyEvent = (s: Shown, e: BattleEvent): Shown => {
  const put = <T>(pair: [T[], T[]], side: Side, i: number, v: T): [T[], T[]] => {
    const next: [T[], T[]] = [[...pair[0]], [...pair[1]]];
    next[side][i] = v;
    return next;
  };
  switch (e.t) {
    case 'damage':
    case 'heal':
      return { ...s, hp: put(s.hp, e.side, s.active[e.side], e.hp) };
    case 'burned':
      return { ...s, burn: put(s.burn, e.side, s.active[e.side], 3) };
    case 'burn-tick': {
      const i = s.active[e.side];
      return {
        ...s,
        hp: put(s.hp, e.side, i, e.hp),
        burn: put(s.burn, e.side, i, Math.max(0, s.burn[e.side][i] - 1)),
      };
    }
    case 'stunned':
      return { ...s, stunned: put(s.stunned, e.side, s.active[e.side], true) };
    case 'stun-skip':
      return { ...s, stunned: put(s.stunned, e.side, s.active[e.side], false) };
    case 'swap': {
      const active: [number, number] = [s.active[0], s.active[1]];
      const stunned = put(s.stunned, e.side, active[e.side], false);
      active[e.side] = e.index;
      return { ...s, active, stunned };
    }
    default:
      return s;
  }
};

export interface Beat {
  e: BattleEvent;
  /** When it starts, from the start of the round, and how long it holds the stage. */
  at: number;
  ms: number;
  /** What the skill before this blow was, so the hit can look the part. */
  element: Element | null;
  /** Who was out on each side when it began. */
  active: readonly [number, number];
}

export const SNARE_FLY = 620;
export const SNARE_SHAKE = 620;
export const SNARE_END = 950;

export const holdOf = (e: BattleEvent, next: BattleEvent | undefined): number => {
  switch (e.t) {
    case 'skill': return e.kind === 'physical' ? 330 : e.kind === 'elemental' ? 560 : 620;
    // Quick hits in a row run together.
    case 'damage': return next?.t === 'damage' && next.side === e.side ? 260 : 620;
    case 'miss': return 620;
    case 'heal': return 700;
    case 'stage': return 560;
    case 'burned':
    case 'stunned': return 560;
    case 'burn-tick': return 620;
    case 'stun-skip': return 760;
    case 'faint': return 900;
    case 'swap': return 780;
    case 'snare': return SNARE_FLY + e.shakes * SNARE_SHAKE + SNARE_END;
    case 'end': return 350;
  }
};

export const beatsOf = (events: readonly BattleEvent[], before: BattleState | null): Beat[] => {
  let at = 0;
  let element: Element | null = null;
  let shown = before && shownOf(before);
  return events.map((e, i) => {
    if (e.t === 'skill') {
      const f = before && shown ? before.teams[e.side][shown.active[e.side]] : null;
      element = f && e.kind !== 'physical' ? elementOf(f.c) : null;
    }
    const beat: Beat = { e, at, ms: holdOf(e, events[i + 1]), element, active: shown?.active ?? [0, 0] };
    at += beat.ms;
    if (shown) shown = applyEvent(shown, e);
    return beat;
  });
};

export const lengthOf = (beats: readonly Beat[]): number => {
  const last = beats[beats.length - 1];
  return last ? last.at + last.ms : 0;
};
