import { other, replay, startBattle, type BattleState, type LoggedRound, type Side } from './battle';
import { CHAIN_KEEP, nameOf, withLoyalty, type Creature, type Link } from './creature';
import { RELIC_IDS } from './relics';
import type { Rng } from './rng';
import {
  award, capacity, creatureOf, GameError, isRestless, isWanted, mapCreature, note,
  type Hunt, type Save,
} from './save';
import { MAX_HEAT, MAX_ROAMING, MAX_SNARES_PER_RAID, SHIELDLESS_HEAT, TEAM_SIZE, tuning } from './tuning';

/**
 * Stealing, from both ends. The invariant: at every moment at most one phone
 * may use a creature. The owner's phone removes it from its save before it
 * sends it, and a creature once sent is never taken back.
 */

// What travels --------------------------------------------------------------

export interface OpenRequest {
  creatureId: string;
  alias: string;
  team: Creature[];
  snares: number;
}

export interface OpenReply {
  raidId: string;
  seed: string;
  creature: Creature;
  catchPercent: number;
  heat: number;
  revenge: boolean;
}

export interface ClaimRequest {
  raidId: string;
  log: LoggedRound[];
}

export type Verdict = 'handed-over' | 'noted';

/** Why the owner's phone said no. The text is for the thief to read. */
export const REFUSALS: Record<string, string> = {
  gone: 'It just wandered off.',
  starter: 'That one would never leave its trainer.',
  bubble: 'A bubble shield is up.',
  mercy: 'They were robbed a moment ago. Give them a break.',
  victim: 'You robbed them already. Lie low for a while.',
  retry: 'It is still watching for you. Wait a bit.',
  busy: 'Someone else is already after it.',
  team: 'Your team is not fit for this.',
  expired: 'It took too long. It slipped away.',
  cheat: 'The other phone did not agree with that fight.',
};

const refuse = (code: keyof typeof REFUSALS): never => {
  throw new GameError(code as string, REFUSALS[code]);
};

// The owner's side ------------------------------------------------------------

/** A creature that was taken from this very player may always be fought for. */
export const isRevenge = (c: Creature, thief: string): boolean =>
  c.chain.length > 0 && c.chain[c.chain.length - 1].from === thief;

/** Would a raid by `thief` be let in right now? Returns the reason it would not. */
export const raidBar = (s: Save, thief: string, creatureId: string, now: number): string | null => {
  const c = creatureOf(s, creatureId);
  if (!c || !s.roaming.includes(creatureId)) return 'gone';
  if (c.starter) return 'starter';
  if (s.hosted && s.hosted.until > now) {
    return s.hosted.thief === thief && s.hosted.creatureId === creatureId ? null : 'busy';
  }
  if (s.bubbles[creatureId] > now && s.heat < SHIELDLESS_HEAT) return 'bubble';
  if (isRevenge(c, thief)) return null;
  if (s.mercyUntil > now) return 'mercy';
  if (now - (s.robbedBy[thief] ?? -Infinity) < tuning.sameVictimCooldownMs) return 'victim';
  if (now - (s.triedBy[thief] ?? -Infinity) < tuning.retryCooldownMs) return 'retry';
  return null;
};

export const openRaid = (
  s: Save, thief: string, req: OpenRequest, now: number, rng: Rng,
): { save: Save; reply: OpenReply } => {
  const bar = raidBar(s, thief, req.creatureId, now);
  if (bar) refuse(bar);
  // The same thief asking again lost our answer: give the same one.
  const h = s.hosted;
  if (h && h.until > now) {
    return {
      save: s,
      reply: {
        raidId: h.raidId, seed: h.setup.seed, creature: h.setup.teams[1][0],
        catchPercent: h.setup.catchPercent ?? 100, heat: s.heat, revenge: h.revenge,
      },
    };
  }
  if (
    !Array.isArray(req.team) || req.team.length < 1 || req.team.length > TEAM_SIZE ||
    !req.team.every(isSaneCreature)
  ) refuse('team');

  const creature = creatureOf(s, req.creatureId)!;
  const revenge = isRevenge(creature, thief);
  const setup = {
    seed: rng.hex(24),
    mode: 'raid' as const,
    teams: [req.team, [creature]] as [Creature[], Creature[]],
    snares: Math.max(0, Math.min(MAX_SNARES_PER_RAID, Math.floor(req.snares) || 0)),
    catchPercent: revenge ? 140 : 100,
  };
  const raidId = rng.hex(16);
  return {
    save: {
      ...s,
      triedBy: { ...s.triedBy, [thief]: now },
      hosted: {
        raidId, thief, thiefAlias: String(req.alias).slice(0, 20), creatureId: creature.id,
        setup, openedAt: now, until: now + tuning.raidLockMs, revenge,
      },
    },
    reply: { raidId, seed: setup.seed, creature, catchPercent: setup.catchPercent, heat: s.heat, revenge },
  };
};

/** Bounds a stranger's creature, so a modified app cannot bring a level 9000. */
export const isSaneCreature = (c: Creature): boolean => {
  const int = (n: unknown, lo: number, hi: number) =>
    typeof n === 'number' && Number.isInteger(n) && n >= lo && n <= hi;
  if (!c || typeof c !== 'object' || typeof c.id !== 'string') return false;
  const cap = 2 + Math.floor(c.level / 2);
  return (
    int(c.level, 1, 30) && int(c.loyalty, 0, 100) &&
    ['fox', 'axolotl', 'jackalope', 'mole', 'owl', 'moth'].includes(c.species) &&
    ['common', 'rare', 'epic', 'exotic', 'legendary'].includes(c.rarity) &&
    !!c.training && Object.values(c.training).every(n => int(n, 0, cap)) &&
    (c.relic === undefined || RELIC_IDS.includes(c.relic)) &&
    Array.isArray(c.chain) && c.chain.length <= CHAIN_KEEP
  );
};

export interface Judgement {
  verdict: Verdict;
  end: BattleState;
}

/**
 * Checks a thief's claim by playing its moves again. Throws a GameError when the
 * raid is unknown or the moves do not hold up. Changes nothing: `handOver` or
 * `noteDefence` does, once the link is signed.
 */
export const judge = (s: Save, thief: string, claim: ClaimRequest, now: number): Judgement => {
  const h = s.hosted;
  if (!h || h.raidId !== claim.raidId || h.thief !== thief || h.until <= now) return refuse('expired');
  let end: BattleState;
  try {
    end = replay(h.setup, claim.log);
  } catch {
    return refuse('cheat');
  }
  return { verdict: end.ending === 'caught' ? 'handed-over' : 'noted', end };
};

/** What the old owner signs. Pinned: both phones build this string. */
export const linkText = (creatureId: string, l: Pick<Link, 'from' | 'to' | 'at' | 'n'>): string =>
  `lurkwood:link:1:${creatureId}:${l.n}:${l.from}:${l.to}:${l.at}`;

export const draftLink = (s: Save, c: Creature, to: string, now: number): Omit<Link, 'key' | 'sig'> => ({
  from: s.me, to, alias: s.alias, at: now, n: c.thefts + 1,
});

/**
 * Gives the creature up. The returned save no longer holds it and must be on
 * disk before `outgoing` is sent.
 */
export const handOver = (s: Save, link: Link, now: number): Save => {
  const h = s.hosted;
  const c = h && creatureOf(s, h.creatureId);
  if (!h || !c) return refuse('gone');
  const given: Creature = {
    ...c, loyalty: 10, thefts: link.n, chain: [...c.chain, link].slice(-CHAIN_KEEP),
  };
  const { [c.id]: _bubble, ...bubbles } = s.bubbles;
  let roaming = s.roaming.filter(id => id !== c.id);
  if (!roaming.length) {
    const next = s.creatures.find(x => x.id !== c.id);
    roaming = next ? [next.id] : [];
  }
  return note(
    {
      ...s,
      creatures: s.creatures.filter(x => x.id !== c.id),
      roaming, bubbles, hosted: null,
      outgoing: [...s.outgoing, { to: h.thief, creature: given, raidId: h.raidId }],
      robbedBy: { ...s.robbedBy, [h.thief]: now },
      mercyUntil: now + tuning.mercyMs,
      grudges: [
        { creatureId: c.id, name: nameOf(c), thief: h.thief, thiefAlias: h.thiefAlias, at: now },
        ...s.grudges.filter(g => g.creatureId !== c.id),
      ].slice(0, 12),
    },
    now, 'lost', `${h.thiefAlias} stole ${nameOf(c)}`,
  );
};

/** The creature got away. It learns from it, and so does the trainer. */
export const noteDefence = (s: Save, end: BattleState | null, now: number): Save => {
  const h = s.hosted;
  if (!h) return s;
  const c = creatureOf(s, h.creatureId);
  let next: Save = { ...s, hosted: null };
  if (!c) return next;
  const best = Math.max(...h.setup.teams[0].map(x => x.level));
  const fought = end !== null && end.round > 1;
  next = award(next, c.id, fought ? 10 + best * 4 : 4, now);
  next = mapCreature(next, c.id, x => withLoyalty(x, fought ? 6 : 1));
  return note(
    { ...next, defends: s.defends + 1, berries: s.berries + (fought ? 12 : 3), trainerXp: s.trainerXp + (fought ? 10 : 2) },
    now, 'defended', `${nameOf(c)} fought off ${h.thiefAlias}`,
  );
};

/** The new owner has it: stop sending. */
export const confirmDelivered = (s: Save, creatureId: string, from: string): Save => ({
  ...s, outgoing: s.outgoing.filter(o => !(o.creature.id === creatureId && o.to === from)),
});

// The thief's side --------------------------------------------------------------

export const teamOf = (s: Save): Creature[] =>
  s.roaming.map(id => creatureOf(s, id)).filter((c): c is Creature => !!c).slice(0, TEAM_SIZE);

export const prepareRaid = (s: Save, creatureId: string): OpenRequest => {
  if (s.hunt) throw new GameError('hunting', 'Finish the hunt you are on first.');
  if (s.snares < 1) throw new GameError('snares', 'No snares left. They grow back.');
  if (s.creatures.length >= capacity(s)) throw new GameError('full', 'Your den is full.');
  return {
    creatureId, alias: s.alias, snares: Math.min(MAX_SNARES_PER_RAID, s.snares),
    // The story of our own creatures is nobody's business, and it is heavy.
    team: teamOf(s).map(c => ({ ...c, chain: [] })),
  };
};

export const beginHunt = (
  s: Save, host: string, hostAlias: string, req: OpenRequest, r: OpenReply, now: number,
): Save => ({
  ...s,
  hunt: {
    raidId: r.raidId, host, hostAlias, creatureId: req.creatureId, hostHeat: r.heat,
    setup: {
      seed: r.seed, mode: 'raid', teams: [req.team, [r.creature]],
      snares: req.snares, catchPercent: r.catchPercent,
    },
    log: [], startedAt: now, phase: 'fighting',
  },
});

/** Records a round before it is shown, so killing the app cannot undo it. */
export const recordRound = (s: Save, round: LoggedRound, after: BattleState): Save => {
  if (!s.hunt) return s;
  const last = s.hunt.setup.snares - after.snares;
  const before = s.hunt.log.filter(r => r.a.t === 'snare').length;
  return {
    ...s,
    snares: Math.max(0, s.snares - (last - before)),
    hunt: {
      ...s.hunt,
      log: [...s.hunt.log, round],
      phase: after.ending === null ? 'fighting' : after.ending === 'caught' ? 'claiming' : 'reporting',
    },
  };
};

export const huntState = (h: Hunt): BattleState =>
  h.log.length ? replay(h.setup, h.log) : startBattle(h.setup);

export interface Spoils {
  xp: number;
  berries: number;
  relic?: string;
}

/** The fight is over and this phone keeps what it earned, whoever won. */
export const collectSpoils = (s: Save, end: BattleState, now: number, rng: Rng): { save: Save; spoils: Spoils } => {
  const h = s.hunt;
  if (!h) return { save: s, spoils: { xp: 0, berries: 0 } };
  const foe = h.setup.teams[1][0];
  const good = end.ending === 'won' || end.ending === 'caught';
  const xp = good ? 14 + foe.level * 6 : end.round > 1 ? 4 + foe.level : 0;
  const bounty = good && isWanted(h.hostHeat) ? 40 : 0;
  const berries = (good ? 8 + foe.level * 2 : 0) + bounty;
  const relic = good && rng.chance(150) ? rng.pick(RELIC_IDS) : undefined;
  let next = s;
  end.teams[0].forEach(f => {
    if (!f.fought) return;
    next = award(next, f.c.id, xp, now);
    next = mapCreature(next, f.c.id, c => withLoyalty(c, 5));
  });
  return {
    save: {
      ...next,
      berries: next.berries + berries,
      trainerXp: next.trainerXp + (good ? 20 : 4),
      relics: relic ? [...next.relics, relic] : next.relics,
      hunt: end.ending === 'caught' ? next.hunt : null,
    },
    spoils: { xp, berries, relic },
  };
};

export const dropHunt = (s: Save): Save => ({ ...s, hunt: null });

/** Is this hand-over one we should take, already have, or must refuse? */
export const weighHandOver = (s: Save, from: string, c: Creature): 'take' | 'have' | 'refuse' => {
  if (!isSaneCreature(c) || !c.chain.length) return 'refuse';
  const link = c.chain[c.chain.length - 1];
  if (link.from !== from || link.to !== s.me || link.n !== c.thefts) return 'refuse';
  return (s.accepted[c.id] ?? 0) >= link.n ? 'have' : 'take';
};

/** Takes a creature in. Call only when `weighHandOver` said `take` and the signature held. */
export const acceptCreature = (s: Save, c: Creature, now: number): Save => {
  const link = c.chain[c.chain.length - 1];
  const back = s.grudges.some(g => g.creatureId === c.id);
  // It has to roam at first, where its old trainer can reach it. With three out
  // already, the last one that is free to rest makes room.
  const others = s.roaming.filter(id => id !== c.id);
  const free = [...others].reverse().find(id => {
    const x = creatureOf(s, id);
    return !x || (!isRestless(x) && s.hosted?.creatureId !== id && others[0] !== id);
  });
  const roaming =
    others.length < MAX_ROAMING ? [...others, c.id]
    : free ? [...others.filter(id => id !== free), c.id]
    : others;
  return note(
    {
      ...s,
      creatures: [...s.creatures.filter(x => x.id !== c.id), { ...c, loyalty: back ? 60 : 10 }],
      roaming,
      accepted: { ...s.accepted, [c.id]: link.n },
      hunt: s.hunt?.creatureId === c.id ? null : s.hunt,
      grudges: s.grudges.filter(g => g.creatureId !== c.id),
      heat: Math.min(MAX_HEAT, s.heat + (back ? 0 : tuning.heatPerSteal)),
      heatAt: s.heat > 0 ? s.heatAt : now,
      steals: s.steals + 1,
      robbed: { ...s.robbed, [link.from]: now },
      trainerXp: s.trainerXp + 30,
    },
    now, back ? 'back' : 'stole',
    back ? `${nameOf(c)} is home again` : `You stole ${nameOf(c)} from ${link.alias}`,
  );
};

/** A bout with nothing at stake, against a shadow or a friend. */
export const finishSpar = (
  s: Save, end: BattleState, side: Side, now: number,
): { save: Save; spoils: Spoils } => {
  const good = end.ending === (side === 0 ? 'won' : 'lost');
  const foe = Math.max(...end.teams[other(side)].map(f => f.c.level));
  const xp = good ? 8 + foe * 4 : 3;
  let next = s;
  end.teams[side].forEach(f => {
    if (f.fought) next = mapCreature(award(next, f.c.id, xp, now), f.c.id, c => withLoyalty(c, 2));
  });
  const berries = good ? 6 : 1;
  return {
    save: { ...next, berries: next.berries + berries, trainerXp: next.trainerXp + (good ? 8 : 2) },
    spoils: { xp, berries },
  };
};
