import type { BattleSetup, LoggedRound } from './battle';
import {
  gainXp, makeCreature, nameOf, trainingCap, trainingCost, withLoyalty, type Creature,
} from './creature';
import { RELIC_IDS } from './relics';
import { Rng } from './rng';
import type { Rarity, SpeciesId, StatKey } from './species';
import {
  denCapacity, MAX_ROAMING, RESTLESS_BELOW, SHIELDLESS_HEAT, tuning, WANTED_HEAT,
} from './tuning';

/**
 * Everything one phone knows, and every rule that changes it. All functions are
 * pure: they take a save and return a new one, so the caller can write it to
 * disk before anything is sent.
 */

export interface Egg {
  id: string;
  /** Alias of the player whose meeting made it, or empty for a gift. */
  from: string;
  hatchAt: number;
}

export interface Met {
  alias: string;
  firstAt: number;
  lastAt: number;
}

/** A fight this phone is hosting: someone is trying to steal `creatureId`. */
export interface HostedRaid {
  raidId: string;
  thief: string;
  thiefAlias: string;
  creatureId: string;
  setup: BattleSetup;
  openedAt: number;
  until: number;
  revenge: boolean;
}

/** A creature given up but not yet confirmed by its new owner. */
export interface Outgoing {
  to: string;
  creature: Creature;
  raidId: string;
}

/** A fight this phone started, kept on disk so quitting refunds nothing. */
export interface Hunt {
  raidId: string;
  host: string;
  hostAlias: string;
  creatureId: string;
  hostHeat: number;
  setup: BattleSetup;
  log: LoggedRound[];
  startedAt: number;
  /** `claiming`: snared, waiting for the owner's phone to hand it over. */
  phase: 'fighting' | 'claiming' | 'reporting';
}

export interface Grudge {
  creatureId: string;
  name: string;
  thief: string;
  thiefAlias: string;
  at: number;
}

export type JournalKind = 'stole' | 'lost' | 'defended' | 'hatched' | 'evolved' | 'met' | 'back' | 'duel';
export interface JournalEntry {
  at: number;
  kind: JournalKind;
  text: string;
}

export interface Save {
  v: 1;
  alias: string;
  me: string;
  createdAt: number;
  creatures: Creature[];
  roaming: string[];
  berries: number;
  trainerXp: number;
  snares: number;
  snareAt: number;
  heat: number;
  heatAt: number;
  bubbles: Record<string, number>;
  mercyUntil: number;
  eggs: Egg[];
  met: Record<string, Met>;
  relics: string[];
  /** Last successful theft from here, and last attempt, per thief. */
  robbedBy: Record<string, number>;
  /** When this player last stole from each trainer. For display only. */
  robbed: Record<string, number>;
  triedBy: Record<string, number>;
  hosted: HostedRaid | null;
  outgoing: Outgoing[];
  hunt: Hunt | null;
  /** Highest hand-over number accepted per creature, so a resend is harmless. */
  accepted: Record<string, number>;
  grudges: Grudge[];
  journal: JournalEntry[];
  roamAt: number;
  steals: number;
  defends: number;
  /** Best rarity ever held of each form, see `collection.ts`. Saves from before it have none. */
  found?: Record<string, Rarity>;
}

export class GameError extends Error {
  constructor(public code: string, message: string) {
    super(message);
  }
}

export const STARTERS: readonly SpeciesId[] = ['fox', 'axolotl', 'jackalope'];

export const newSave = (
  alias: string, me: string, starter: SpeciesId, now: number, rng: Rng,
): Save => {
  const first = makeCreature(rng, me, now, {
    species: starter, level: 5, loyalty: 100, rarity: 'rare', starter: true,
  });
  const rest = ['mole', 'owl', 'moth'] as const;
  const a = rng.int(3);
  const wild = [rest[a], rest[(a + 1) % 3]].map(species =>
    makeCreature(rng, me, now, { species, level: rng.range(3, 4), loyalty: 60 }),
  );
  const creatures = [first, ...wild];
  return {
    v: 1, alias, me, createdAt: now,
    creatures, roaming: creatures.map(c => c.id),
    berries: 60, trainerXp: 0,
    snares: tuning.snareMax, snareAt: now, heat: 0, heatAt: now,
    bubbles: {}, mercyUntil: 0,
    eggs: [{ id: rng.hex(12), from: '', hatchAt: now + tuning.hatchMs }],
    met: {}, relics: [rng.pick(RELIC_IDS)],
    robbedBy: {}, robbed: {}, triedBy: {}, hosted: null, outgoing: [], hunt: null, accepted: {},
    grudges: [], journal: [], roamAt: now, steals: 0, defends: 0,
  };
};

export const trainerLevel = (s: Pick<Save, 'trainerXp'>): number => {
  let level = 1;
  let left = s.trainerXp;
  while (left >= 40 + level * 20) {
    left -= 40 + level * 20;
    level++;
  }
  return level;
};

export const capacity = (s: Save) => denCapacity(trainerLevel(s));
export const creatureOf = (s: Save, id: string) => s.creatures.find(c => c.id === id);
export const isRestless = (c: Creature) => c.thefts > 0 && c.loyalty < RESTLESS_BELOW;
export const isWanted = (heat: number) => heat >= WANTED_HEAT;

export const note = (s: Save, now: number, kind: JournalKind, text: string): Save => ({
  ...s, journal: [{ at: now, kind, text }, ...s.journal].slice(0, 60),
});

export const mapCreature = (s: Save, id: string, f: (c: Creature) => Creature): Save => ({
  ...s, creatures: s.creatures.map(c => (c.id === id ? f(c) : c)),
});

/** Gives XP and writes the journal when something evolves. */
export const award = (s: Save, id: string, xp: number, now: number): Save => {
  const c = creatureOf(s, id);
  if (!c) return s;
  const g = gainXp(c, xp);
  const next = mapCreature(s, id, () => g.creature);
  return g.evolved ? note(next, now, 'evolved', `${nameOf(c)} grew into ${nameOf(g.creature)}`) : next;
};


/**
 * Moves every timer up to `now`. Call it before reading or changing a save. A
 * clock that jumped back restarts the timers instead of freezing them.
 */
export const tick = (s: Save, now: number): Save => {
  const t = tuning;
  let { snares, snareAt, heat, heatAt, roamAt, berries } = s;
  snareAt = Math.min(snareAt, now);
  heatAt = Math.min(heatAt, now);
  roamAt = Math.min(roamAt, now);

  if (snares >= t.snareMax) snareAt = now;
  else {
    const n = Math.floor((now - snareAt) / t.snareRefillMs);
    snares = Math.min(t.snareMax, snares + n);
    snareAt = snares >= t.snareMax ? now : snareAt + n * t.snareRefillMs;
  }

  if (heat <= 0) heatAt = now;
  else {
    const n = Math.floor((now - heatAt) / t.heatDecayMs);
    heat = Math.max(0, heat - n);
    heatAt += n * t.heatDecayMs;
  }

  let next: Save = s;
  const ticks = Math.floor((now - roamAt) / t.roamTickMs);
  if (ticks > 0) {
    // A phone left off for a week earns an evening's worth.
    const paid = Math.min(ticks, 120);
    roamAt += ticks * t.roamTickMs;
    berries += paid * t.roamBerries * s.roaming.length;
    for (const id of s.roaming) {
      next = award(next, id, paid * t.roamXp, now);
      next = mapCreature(next, id, c => withLoyalty(c, paid));
    }
  }

  const bubbles = Object.fromEntries(
    Object.entries(s.bubbles).filter(([, until]) => until > now && until <= now + t.bubbleMs),
  );
  const hosted = s.hosted && s.hosted.until > now ? s.hosted : null;
  const mercyUntil = Math.min(s.mercyUntil, now + t.mercyMs);
  return { ...next, snares, snareAt, heat, heatAt, roamAt, berries, bubbles, hosted, mercyUntil };
};

// Den ------------------------------------------------------------------------

export const setRoaming = (s: Save, id: string, on: boolean): Save => {
  if (!creatureOf(s, id)) throw new GameError('unknown', 'That Snatchling is gone.');
  if (on === s.roaming.includes(id)) return s;
  if (on) {
    if (s.roaming.length >= MAX_ROAMING) throw new GameError('full', 'Three can roam at once.');
    return { ...s, roaming: [...s.roaming, id] };
  }
  if (s.hosted?.creatureId === id) throw new GameError('raided', 'Someone is after it right now!');
  if (isRestless(creatureOf(s, id)!)) {
    throw new GameError('restless', 'It is too restless for the den. Win it over first.');
  }
  if (s.roaming.length <= 1) throw new GameError('last', 'At least one has to roam.');
  return { ...s, roaming: s.roaming.filter(x => x !== id) };
};

/** The hunting party: the first in line fights first. */
export const makeLead = (s: Save, id: string): Save => ({
  ...s, roaming: [id, ...s.roaming.filter(x => x !== id)],
});

export const release = (s: Save, id: string): Save => {
  const c = creatureOf(s, id);
  if (!c) return s;
  if (c.starter) throw new GameError('starter', 'Your first Snatchling would never leave.');
  if (s.roaming.includes(id)) throw new GameError('roaming', 'Call it back to the den first.');
  return {
    ...s,
    creatures: s.creatures.filter(x => x.id !== id),
    relics: c.relic ? [...s.relics, c.relic] : s.relics,
    berries: s.berries + 10 + c.level * 3,
  };
};

export const train = (s: Save, id: string, stat: StatKey): Save => {
  const c = creatureOf(s, id);
  if (!c) throw new GameError('unknown', 'That Snatchling is gone.');
  const points = c.training[stat] ?? 0;
  if (points >= trainingCap(c.level)) throw new GameError('cap', 'Level it up to train this further.');
  const cost = trainingCost(points);
  if (s.berries < cost) throw new GameError('berries', 'Not enough berries.');
  return {
    ...mapCreature(s, id, x => ({ ...x, training: { ...x.training, [stat]: points + 1 } })),
    berries: s.berries - cost,
  };
};

export const equip = (s: Save, id: string, relic: string | null): Save => {
  const c = creatureOf(s, id);
  if (!c) throw new GameError('unknown', 'That Snatchling is gone.');
  const relics = [...s.relics];
  if (relic) {
    const i = relics.indexOf(relic);
    if (i < 0) throw new GameError('relic', 'You do not have that relic.');
    relics.splice(i, 1);
  }
  if (c.relic) relics.push(c.relic);
  return { ...mapCreature(s, id, x => ({ ...x, relic: relic ?? undefined })), relics };
};

export const raiseBubble = (s: Save, id: string, now: number): Save => {
  if (!s.roaming.includes(id)) throw new GameError('den', 'It is safe in the den already.');
  if (s.heat >= SHIELDLESS_HEAT) throw new GameError('heat', 'You are too wanted. Bubbles will not hold.');
  if (s.bubbles[id] > now) throw new GameError('up', 'Its bubble is still up.');
  if (s.hosted?.creatureId === id) throw new GameError('raided', 'Too late, someone is after it!');
  const up = s.roaming.filter(x => s.bubbles[x] > now).length;
  if (up >= MAX_ROAMING - 1) throw new GameError('two', 'Only two bubbles at once.');
  if (s.berries < tuning.bubbleCost) throw new GameError('berries', 'Not enough berries.');
  return {
    ...s, berries: s.berries - tuning.bubbleCost,
    bubbles: { ...s.bubbles, [id]: now + tuning.bubbleMs },
  };
};

// Meeting and eggs -------------------------------------------------------------

/** Meeting a player for the first time leaves an egg. Once per player. */
export const meet = (s: Save, who: string, alias: string, now: number, rng: Rng): Save => {
  const known = s.met[who];
  const met = { ...s.met, [who]: { alias, firstAt: known?.firstAt ?? now, lastAt: now } };
  if (known) return { ...s, met };
  const egg: Egg = { id: rng.hex(12), from: alias, hatchAt: now + tuning.hatchMs };
  return note(
    { ...s, met, eggs: [...s.eggs, egg], trainerXp: s.trainerXp + 15 },
    now, 'met', `You crossed paths with ${alias} and found an egg`,
  );
};

export const hatch = (s: Save, eggId: string, now: number, rng: Rng): { save: Save; creature: Creature } => {
  const egg = s.eggs.find(e => e.id === eggId);
  if (!egg) throw new GameError('unknown', 'No such egg.');
  if (egg.hatchAt > now) throw new GameError('early', 'It is not ready yet.');
  if (s.creatures.length >= capacity(s)) throw new GameError('full', 'Your den is full.');
  const best = Math.max(...s.creatures.map(c => c.level), 1);
  const creature = makeCreature(rng, s.me, now, {
    level: Math.max(1, Math.min(best - 2, 1 + Math.floor(best / 2))),
  });
  const save = note(
    {
      ...s, eggs: s.eggs.filter(e => e.id !== eggId),
      creatures: [...s.creatures, creature], trainerXp: s.trainerXp + 10,
    },
    now, 'hatched', `${nameOf(creature)} hatched`,
  );
  return { save, creature };
};
