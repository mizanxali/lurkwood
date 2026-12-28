import type { Creature, Stats } from './creature';
import { elementOf, loyaltyPercent, skillsOf, statsOf } from './creature';
import { matchup } from './elements';
import { Rng } from './rng';
import type { Skill, StageStat } from './skills';
import { RARITY_CATCH } from './species';
import { MAX_ROUNDS } from './tuning';

/**
 * The battle engine. Pure and deterministic: the same setup and the same moves
 * always end the same way, on any phone. A steal is only honoured because the
 * victim's phone can replay the thief's moves here and reach the same end.
 */

export type Side = 0 | 1;
export const other = (s: Side): Side => (s === 0 ? 1 : 0);

export type Action =
  | { t: 'skill'; i: number }
  | { t: 'swap'; i: number }
  | { t: 'snare' }
  | { t: 'flee' };

export interface Fighter {
  c: Creature;
  stats: Stats;
  hp: number;
  /** Rounds left of burning. */
  burn: number;
  stunned: boolean;
  /** -3 to +3 per stat, lost on swapping out. */
  stages: Record<StageStat, number>;
  /** Rounds left per skill slot. */
  cooldowns: number[];
  /** Took part in the fight, so it earns XP. */
  fought: boolean;
}

export interface BattleSetup {
  seed: string;
  /** `raid`: side 1 is one creature that can be snared. `duel`: nothing at stake. */
  mode: 'raid' | 'duel';
  teams: [Creature[], Creature[]];
  /** Snares side 0 may throw. */
  snares: number;
  /** Extra catch chance in percent, 100 for none. */
  catchPercent?: number;
}

export type Ending = 'caught' | 'won' | 'lost' | 'fled' | 'draw';

export type BattleEvent =
  | { t: 'skill'; side: Side; slot: number; name: string; kind: Skill['kind'] }
  | { t: 'miss'; side: Side }
  | { t: 'damage'; side: Side; amount: number; hp: number; crit: boolean; matchup: number }
  | { t: 'heal'; side: Side; amount: number; hp: number }
  | { t: 'stage'; side: Side; stat: StageStat; by: number }
  | { t: 'burned'; side: Side }
  | { t: 'burn-tick'; side: Side; amount: number; hp: number }
  | { t: 'stunned'; side: Side }
  | { t: 'stun-skip'; side: Side }
  | { t: 'faint'; side: Side; index: number }
  | { t: 'swap'; side: Side; index: number }
  | { t: 'snare'; caught: boolean; shakes: number; left: number }
  | { t: 'end'; ending: Ending };

export interface BattleState {
  setup: BattleSetup;
  round: number;
  teams: [Fighter[], Fighter[]];
  active: [number, number];
  snares: number;
  thrown: number;
  ending: Ending | null;
}

const fighter = (c: Creature): Fighter => {
  const stats = statsOf(c);
  return {
    c, stats, hp: stats.hp, burn: 0, stunned: false,
    stages: { attack: 0, defense: 0, speed: 0, accuracy: 0 },
    cooldowns: [0, 0, 0, 0], fought: false,
  };
};

export const startBattle = (setup: BattleSetup): BattleState => {
  const teams: [Fighter[], Fighter[]] = [
    setup.teams[0].map(fighter),
    setup.teams[1].map(fighter),
  ];
  teams[0][0].fought = true;
  teams[1][0].fought = true;
  return { setup, round: 0, teams, active: [0, 0], snares: setup.snares, thrown: 0, ending: null };
};

export const activeOf = (s: BattleState, side: Side): Fighter => s.teams[side][s.active[side]];

/** Stage -3..3 as a percentage. */
const staged = (value: number, stage: number): number =>
  Math.floor((value * (100 + stage * 25)) / 100);

export const canUse = (f: Fighter, slot: number): boolean => {
  const skill = skillsOf(f.c)[slot];
  return !!skill && f.c.level >= skill.unlock && f.cooldowns[slot] === 0;
};

/** Everything `side` may do now. Never empty while the battle runs. */
export const legalActions = (s: BattleState, side: Side): Action[] => {
  const out: Action[] = [];
  const me = activeOf(s, side);
  if (me.hp > 0) {
    for (let i = 0; i < 4; i++) if (canUse(me, i)) out.push({ t: 'skill', i });
  }
  s.teams[side].forEach((f, i) => {
    if (i !== s.active[side] && f.hp > 0) out.push({ t: 'swap', i });
  });
  if (side === 0 && s.setup.mode === 'raid' && s.snares > 0 && me.hp > 0) out.push({ t: 'snare' });
  if (side === 0 || s.setup.mode === 'duel') out.push({ t: 'flee' });
  return out;
};

export const isLegal = (s: BattleState, side: Side, a: Action): boolean =>
  legalActions(s, side).some(
    b => b.t === a.t && (!('i' in b) || ('i' in a && b.i === a.i)),
  );

/** Chance per thousand that a snare holds right now. */
export const catchChance = (s: BattleState): number => {
  const foe = activeOf(s, 1);
  const base = RARITY_CATCH[foe.c.rarity];
  // Full health: 1x the base. Nearly down: 3x.
  const hurt = 100 + Math.floor(((foe.stats.hp - foe.hp) * 200) / foe.stats.hp);
  // A creature that does not love its owner yet comes along more easily.
  const loyalty = 130 - Math.floor((foe.c.loyalty * 50) / 100);
  const status = foe.stunned ? 130 : foe.burn > 0 ? 115 : 100;
  const bonus = s.setup.catchPercent ?? 100;
  const p = Math.floor((((((base * hurt) / 100) * loyalty) / 100) * status * bonus) / 10000);
  return Math.max(20, Math.min(950, p));
};

const damage = (att: Fighter, def: Fighter, skill: Skill, rng: Rng, crit: boolean, mult: number) => {
  const el = skill.kind === 'elemental';
  const a = staged(el ? att.stats.ea : att.stats.pa, att.stages.attack);
  const d = staged(el ? def.stats.ed : def.stats.pd, def.stages.defense);
  let n = Math.floor((skill.power * (a + 12) * (att.c.level + 16)) / ((d + 12) * 26));
  n = Math.floor((n * mult) / 100);
  n = Math.floor((n * loyaltyPercent(att.c.loyalty)) / 100);
  n = Math.floor((n * rng.range(90, 110)) / 100);
  if (crit) n = Math.floor((n * 3) / 2);
  return Math.max(1, n);
};

const useSkill = (s: BattleState, side: Side, slot: number, rng: Rng, out: BattleEvent[]) => {
  const me = activeOf(s, side);
  const foe = activeOf(s, other(side));
  const skill = skillsOf(me.c)[slot];
  const form = me.c.level >= 20 ? 2 : me.c.level >= 10 ? 1 : 0;
  // +1 because every cooldown drops by one when the round closes.
  if (skill.cooldown) me.cooldowns[slot] = skill.cooldown + 1;
  out.push({ t: 'skill', side, slot, name: skill.names[form], kind: skill.kind });

  const aim = staged(skill.accuracy, me.stages.accuracy);
  const hostile = skill.power > 0 || skill.effects.some(e => e.t === 'lower' || e.t === 'stun' || e.t === 'burn');
  if (hostile && rng.int(100) >= aim) {
    out.push({ t: 'miss', side });
    return;
  }

  let dealt = 0;
  if (skill.power > 0) {
    const hits = skill.hits ? rng.range(skill.hits[0], skill.hits[1]) : 1;
    const mult = skill.kind === 'elemental' ? matchup(elementOf(me.c), elementOf(foe.c)) : 100;
    for (let h = 0; h < hits && foe.hp > 0; h++) {
      const crit = rng.chance(skill.critPermille ?? 60);
      const n = Math.min(foe.hp, damage(me, foe, skill, rng, crit, mult));
      foe.hp -= n;
      dealt += n;
      out.push({ t: 'damage', side: other(side), amount: n, hp: foe.hp, crit, matchup: mult });
    }
  }

  for (const e of skill.effects) {
    if (e.t === 'heal') {
      const n = Math.min(me.stats.hp - me.hp, Math.floor((me.stats.hp * e.percent) / 100));
      me.hp += n;
      out.push({ t: 'heal', side, amount: n, hp: me.hp });
    } else if (e.t === 'raise') {
      me.stages[e.stat] = Math.min(3, me.stages[e.stat] + e.by);
      out.push({ t: 'stage', side, stat: e.stat, by: e.by });
    } else if (e.t === 'recoil') {
      const n = Math.min(me.hp - 1, Math.floor((dealt * e.percent) / 100));
      if (n > 0) {
        me.hp -= n;
        out.push({ t: 'damage', side, amount: n, hp: me.hp, crit: false, matchup: 100 });
      }
    } else if (foe.hp > 0) {
      if (e.t === 'lower') {
        foe.stages[e.stat] = Math.max(-3, foe.stages[e.stat] - e.by);
        out.push({ t: 'stage', side: other(side), stat: e.stat, by: -e.by });
      } else if (e.t === 'burn' && foe.burn === 0 && rng.chance(e.permille)) {
        foe.burn = 3;
        out.push({ t: 'burned', side: other(side) });
      } else if (e.t === 'stun' && !foe.stunned && rng.chance(e.permille)) {
        foe.stunned = true;
        out.push({ t: 'stunned', side: other(side) });
      }
    }
  }
};

const swapIn = (s: BattleState, side: Side, index: number, out: BattleEvent[]) => {
  const leaving = activeOf(s, side);
  leaving.stages = { attack: 0, defense: 0, speed: 0, accuracy: 0 };
  leaving.stunned = false;
  s.active[side] = index;
  activeOf(s, side).fought = true;
  out.push({ t: 'swap', side, index });
};

const finish = (s: BattleState, ending: Ending, out: BattleEvent[]) => {
  s.ending = ending;
  out.push({ t: 'end', ending });
};

/** After any hit: report a faint, bring in the next one, or end the battle. */
const settleFaint = (s: BattleState, side: Side, out: BattleEvent[]) => {
  if (s.ending || activeOf(s, side).hp > 0) return;
  out.push({ t: 'faint', side, index: s.active[side] });
  const next = s.teams[side].findIndex(f => f.hp > 0);
  if (next < 0) finish(s, side === 0 ? 'lost' : 'won', out);
  else swapIn(s, side, next, out);
};

const throwSnare = (s: BattleState, rng: Rng, out: BattleEvent[]) => {
  s.snares--;
  s.thrown++;
  const p = catchChance(s);
  const roll = rng.int(1000);
  const caught = roll < p;
  const shakes = caught ? 3 : roll < p + 150 ? 2 : roll < p + 400 ? 1 : 0;
  out.push({ t: 'snare', caught, shakes, left: s.snares });
  if (caught) finish(s, 'caught', out);
};

const clone = (s: BattleState): BattleState => {
  const copy = (f: Fighter): Fighter => ({
    ...f, stages: { ...f.stages }, cooldowns: [...f.cooldowns],
  });
  return {
    ...s,
    teams: [s.teams[0].map(copy), s.teams[1].map(copy)],
    active: [s.active[0], s.active[1]],
  };
};

export interface Round {
  state: BattleState;
  events: BattleEvent[];
}

/** Plays one round with both sides' choices. An illegal choice throws. */
export const playRound = (prev: BattleState, a0: Action, a1: Action): Round => {
  if (prev.ending) throw new Error('battle is over');
  if (!isLegal(prev, 0, a0) || !isLegal(prev, 1, a1)) throw new Error('illegal move');
  const s = clone(prev);
  s.round++;
  const rng = new Rng(`${s.setup.seed}:${s.round}`);
  const out: BattleEvent[] = [];
  const acts: [Action, Action] = [a0, a1];

  if (a0.t === 'flee') {
    finish(s, 'fled', out);
    return { state: s, events: out };
  }
  if (a1.t === 'flee') {
    finish(s, 'won', out);
    return { state: s, events: out };
  }

  // Swaps and snares come before any blow.
  for (const side of [0, 1] as const) {
    const a = acts[side];
    if (a.t === 'swap') swapIn(s, side, a.i, out);
  }
  if (a0.t === 'snare') throwSnare(s, rng, out);

  if (!s.ending) {
    const speed = ([0, 1] as const).map(x => {
      const f = activeOf(s, x);
      return staged(f.stats.spd, f.stages.speed);
    });
    const first: Side = speed[0] === speed[1] ? (rng.int(2) as Side) : speed[0] > speed[1] ? 0 : 1;
    const who = [s.active[0], s.active[1]];
    for (const side of [first, other(first)]) {
      const a = acts[side];
      if (s.ending || a.t !== 'skill') continue;
      // One that fainted this round was replaced; the newcomer does not act.
      if (s.active[side] !== who[side]) continue;
      const me = activeOf(s, side);
      if (me.stunned) {
        me.stunned = false;
        out.push({ t: 'stun-skip', side });
        continue;
      }
      useSkill(s, side, a.i, rng, out);
      settleFaint(s, other(side), out);
    }
  }

  for (const side of [0, 1] as const) {
    if (s.ending) break;
    const f = activeOf(s, side);
    if (f.burn > 0) {
      f.burn--;
      const n = Math.min(f.hp, Math.max(1, Math.floor(f.stats.hp / 14)));
      f.hp -= n;
      out.push({ t: 'burn-tick', side, amount: n, hp: f.hp });
      settleFaint(s, side, out);
    }
  }
  for (const team of s.teams) {
    for (const f of team) f.cooldowns = f.cooldowns.map(c => (c > 0 ? c - 1 : 0));
  }
  if (!s.ending && s.round >= MAX_ROUNDS) finish(s, 'draw', out);
  return { state: s, events: out };
};

/**
 * What a creature does when its owner is not playing. Reads only the state, so
 * both phones work out the same answer.
 */
export const instinct = (s: BattleState, side: Side): Action => {
  const rng = new Rng(`${s.setup.seed}:ai:${side}:${s.round}`);
  const me = activeOf(s, side);
  const foe = activeOf(s, other(side));
  const mult = matchup(elementOf(me.c), elementOf(foe.c));
  let best: Action = { t: 'skill', i: 0 };
  let bestScore = -1;
  for (const a of legalActions(s, side)) {
    if (a.t !== 'skill') continue;
    const skill = skillsOf(me.c)[a.i];
    const el = skill.kind === 'elemental';
    const hits = skill.hits ? (skill.hits[0] + skill.hits[1]) / 2 : 1;
    let score = 0;
    if (skill.power) {
      const att = el ? me.stats.ea : me.stats.pa;
      const def = el ? foe.stats.ed : foe.stats.pd;
      score = Math.floor((skill.power * hits * skill.accuracy * (att + 12) * (el ? mult : 100)) / ((def + 12) * 1000));
    }
    for (const e of skill.effects) {
      if (e.t === 'heal') score += me.hp * 2 < me.stats.hp ? 260 : 0;
      if (e.t === 'raise') score += me.stages[e.stat] < 1 && me.hp * 2 > me.stats.hp ? 90 : 0;
      if (e.t === 'lower') score += foe.stages[e.stat] > -1 ? 80 : 0;
      if (e.t === 'stun') score += foe.stunned ? 0 : 60;
      if (e.t === 'burn') score += foe.burn ? 0 : 30;
    }
    score += rng.int(50);
    if (score > bestScore) {
      bestScore = score;
      best = a;
    }
  }
  return best;
};

/** One round of a finished fight. `d` is set only when the defender chose. */
export interface LoggedRound {
  a: Action;
  d?: Action;
}

/** Plays a whole log. Throws when it holds an illegal move or runs on too long. */
export const replay = (setup: BattleSetup, log: readonly LoggedRound[]): BattleState => {
  if (log.length > MAX_ROUNDS) throw new Error('log too long');
  let s = startBattle(setup);
  for (const r of log) s = playRound(s, r.a, r.d ?? instinct(s, 1)).state;
  return s;
};
