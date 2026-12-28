import type { Rng } from './rng';
import { SKILLS, type Skill } from './skills';
import {
  RARITIES, RARITY_BONUS, RARITY_ODDS, SPECIES, SPECIES_IDS, STAT_KEYS,
  type Rarity, type SpeciesId, type StatKey,
} from './species';
import { RELICS } from './relics';
import { EVOLVE_AT, MAX_LEVEL } from './tuning';

/** One hand-over, signed by the player who gave the creature up. */
export interface Link {
  from: string;
  to: string;
  /** Alias of `from`, for the creature's story. */
  alias: string;
  at: number;
  /** Position in the creature's whole history, starting at 1. */
  n: number;
  /** Public key of `from` and its signature, both base64. */
  key: string;
  sig: string;
}

export interface Creature {
  id: string;
  species: SpeciesId;
  rarity: Rarity;
  level: number;
  xp: number;
  /** 0 to 100. Low loyalty means weaker in a fight and easier to steal. */
  loyalty: number;
  training: Partial<Record<StatKey, number>>;
  relic?: string;
  /** Starters can never be stolen. */
  starter?: boolean;
  bornAt: number;
  bornTo: string;
  /** Hand-overs in its whole life. `chain` keeps only the latest few. */
  thefts: number;
  chain: Link[];
}

export type Stats = Record<StatKey, number>;

/** Links kept on the creature. More would make it slow to send over Bluetooth. */
export const CHAIN_KEEP = 6;

export const formOf = (level: number): 0 | 1 | 2 =>
  level >= EVOLVE_AT[1] ? 2 : level >= EVOLVE_AT[0] ? 1 : 0;

export const nameOf = (c: Pick<Creature, 'species' | 'level'>): string =>
  SPECIES[c.species].forms[formOf(c.level)];

export const elementOf = (c: Pick<Creature, 'species'>) => SPECIES[c.species].element;

export const skillsOf = (c: Pick<Creature, 'species'>): readonly Skill[] => SKILLS[elementOf(c)];

export const unlockedSkills = (c: Pick<Creature, 'species' | 'level'>): Skill[] =>
  skillsOf(c).filter(s => c.level >= s.unlock);

export const statsOf = (c: Creature): Stats => {
  const { base } = SPECIES[c.species];
  const relic = c.relic ? RELICS[c.relic]?.bonus : undefined;
  const form = formOf(c.level);
  const out = {} as Stats;
  for (const k of STAT_KEYS) {
    const growth = 8 + base[k] * 2 + RARITY_BONUS[c.rarity] + form * 2;
    const grown =
      k === 'hp'
        ? 24 + Math.floor((growth * (c.level + 8)) / 6)
        : 5 + Math.floor((growth * (c.level + 8)) / 14);
    out[k] = grown + (c.training[k] ?? 0) * (k === 'hp' ? 2 : 1) + (relic?.[k] ?? 0);
  }
  return out;
};

/** One number for the card, so two creatures can be compared at a glance. */
export const powerOf = (c: Creature): number => {
  const s = statsOf(c);
  return Math.floor(s.hp / 2) + s.spd + s.ea + s.pa + s.ed + s.pd;
};

/** Percent applied to damage dealt: 85 at no loyalty, 100 from half, 105 at full. */
export const loyaltyPercent = (loyalty: number): number =>
  loyalty >= 100 ? 105 : loyalty >= 50 ? 100 : 85 + Math.floor((loyalty * 15) / 50);

export const xpToNext = (level: number): number => 12 + level * 6;

export interface Growth {
  creature: Creature;
  levels: number;
  evolved: boolean;
}

export const gainXp = (c: Creature, amount: number): Growth => {
  let { level, xp } = c;
  const before = level;
  xp += amount;
  while (level < MAX_LEVEL && xp >= xpToNext(level)) {
    xp -= xpToNext(level);
    level++;
  }
  if (level >= MAX_LEVEL) xp = 0;
  return {
    creature: { ...c, level, xp },
    levels: level - before,
    evolved: formOf(level) > formOf(before),
  };
};

export const withLoyalty = (c: Creature, by: number): Creature => ({
  ...c,
  loyalty: Math.max(0, Math.min(100, c.loyalty + by)),
});

/** Points already spent on a stat, and what the next one costs. */
export const trainingCap = (level: number) => 2 + Math.floor(level / 2);
export const trainingCost = (points: number) => 8 + points * 5;

export const rollRarity = (rng: Rng, luck = 0): Rarity => {
  let roll = rng.int(1000) + luck;
  for (const r of RARITIES) {
    if (roll < RARITY_ODDS[r]) return r;
    roll -= RARITY_ODDS[r];
  }
  return 'legendary';
};

export const makeCreature = (
  rng: Rng,
  owner: string,
  now: number,
  over: Partial<Creature> = {},
): Creature => ({
  id: rng.hex(16),
  species: rng.pick(SPECIES_IDS),
  rarity: rollRarity(rng),
  level: 1,
  xp: 0,
  loyalty: 60,
  training: {},
  bornAt: now,
  bornTo: owner,
  thefts: 0,
  chain: [],
  ...over,
});
