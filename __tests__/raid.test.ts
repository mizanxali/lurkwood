import { instinct, legalActions, playRound, type BattleState } from '../src/core/battle';
import type { Link } from '../src/core/creature';
import {
  acceptCreature, beginHunt, collectSpoils, confirmDelivered, draftLink, handOver, huntState,
  judge, noteDefence, openRaid, prepareRaid, raidBar, recordRound, weighHandOver,
} from '../src/core/raid';
import { Rng } from '../src/core/rng';
import {
  capacity, creatureOf, hatch, meet, newSave, raiseBubble, setRoaming, tick, train, trainerLevel, type Save,
} from '../src/core/save';
import { tuning } from '../src/core/tuning';

const T0 = 1_700_000_000_000;
const A = 'off1aaa';
const B = 'off1bbb';
const wire = <T>(x: T): T => JSON.parse(JSON.stringify(x));
const player = (who: string, seed: string) => newSave(seed, who, 'fox', T0, new Rng(seed));
const prey = (s: Save) => s.creatures.find(c => !c.starter)!.id;
const sign = (l: Omit<Link, 'key' | 'sig'>): Link => ({ ...l, key: 'k', sig: 's' });

/** Fights until the snare holds, or gives up. Low health first, then throws. */
const fight = (thief: Save): { thief: Save; end: BattleState } => {
  let s = huntState(thief.hunt!);
  while (!s.ending) {
    const foe = s.teams[1][0];
    const canSnare = legalActions(s, 0).some(a => a.t === 'snare');
    const a = foe.hp * 2 < foe.stats.hp && canSnare ? ({ t: 'snare' } as const) : instinct(s, 0);
    const next = playRound(s, a, instinct(s, 1)).state;
    thief = recordRound(thief, { a }, next);
    s = next;
  }
  return { thief, end: s };
};

/** Tries fresh seeds until the raid ends the way the test needs. */
const raidUntil = (want: string) => {
  for (let i = 0; i < 80; i++) {
    let thief = player(A, `thief${i}`);
    let owner = player(B, `owner${i}`);
    const id = prey(owner);
    const req = wire(prepareRaid(thief, id));
    const opened = openRaid(owner, A, req, T0, new Rng(`open${i}`));
    owner = opened.save;
    thief = beginHunt(thief, B, 'owner', req, wire(opened.reply), T0);
    const done = fight(thief);
    if (done.end.ending === want) return { thief: done.thief, owner, id, end: done.end };
  }
  throw new Error(`no raid ended ${want}`);
};

test('a caught creature moves from one phone to the other and is never on both', () => {
  let { thief, owner, id, end } = raidUntil('caught');
  expect(thief.hunt!.phase).toBe('claiming');
  const claim = wire({ raidId: thief.hunt!.raidId, log: thief.hunt!.log });
  expect(judge(owner, A, claim, T0 + 1000).verdict).toBe('handed-over');
  thief = collectSpoils(thief, end, T0, new Rng('x')).save;
  expect(thief.hunt).not.toBeNull();

  owner = handOver(owner, sign(draftLink(owner, creatureOf(owner, id)!, A, T0 + 1000)), T0 + 1000);
  expect(creatureOf(owner, id)).toBeUndefined();
  expect(creatureOf(thief, id)).toBeUndefined();
  expect(owner.outgoing).toHaveLength(1);

  const sent = wire(owner.outgoing[0].creature);
  expect(weighHandOver(thief, B, sent)).toBe('take');
  thief = acceptCreature(thief, sent, T0 + 2000);
  expect(creatureOf(thief, id)!.loyalty).toBe(10);
  expect(thief.heat).toBe(tuning.heatPerSteal);
  expect(thief.hunt).toBeNull();

  // A resend after a lost acknowledgement changes nothing.
  expect(weighHandOver(thief, B, sent)).toBe('have');
  owner = confirmDelivered(owner, id, A);
  expect(owner.outgoing).toHaveLength(0);
  // The claim cannot be cashed twice.
  expect(() => judge(owner, A, claim, T0 + 3000)).toThrow('too long');
});

test('a creature that is stolen back returns loyal, and a late copy of the first theft is ignored', () => {
  let { thief, owner, id } = raidUntil('caught');
  owner = handOver(owner, sign(draftLink(owner, creatureOf(owner, id)!, A, T0)), T0);
  const first = wire(owner.outgoing[0].creature);
  thief = acceptCreature(thief, first, T0);
  owner = confirmDelivered(owner, id, A);

  // Revenge ignores the cooldown and the mercy shield.
  thief = { ...thief, mercyUntil: T0 + 99999, robbedBy: { [B]: T0 } };
  if (!thief.roaming.includes(id)) thief = { ...thief, roaming: [id] };
  expect(raidBar(thief, B, id, T0 + 1)).toBeNull();
  expect(raidBar(thief, 'off1zzz', id, T0 + 1)).toBe('mercy');
  const opened = openRaid(thief, B, wire(prepareRaid(owner, id)), T0, new Rng('rev'));
  expect(opened.reply.revenge).toBe(true);
  thief = handOver(opened.save, sign(draftLink(opened.save, creatureOf(opened.save, id)!, B, T0 + 5)), T0 + 5);
  const back = wire(thief.outgoing[0].creature);
  expect(weighHandOver(owner, A, back)).toBe('take');
  owner = acceptCreature(owner, back, T0 + 6);
  expect(creatureOf(owner, id)!.loyalty).toBe(60);
  expect(creatureOf(owner, id)!.thefts).toBe(2);
  expect(owner.heat).toBe(0);
  expect(weighHandOver(thief, B, first)).toBe('have');
});

test('made-up fights, foreign claims and late claims are refused', () => {
  const { thief, owner } = raidUntil('won');
  const raidId = thief.hunt!.raidId;
  const log = thief.hunt!.log;
  expect(judge(owner, A, { raidId, log }, T0).verdict).toBe('noted');
  // Cutting the log short does not make it a catch, nor does inventing moves.
  expect(judge(owner, A, { raidId, log: log.slice(0, 1) }, T0).verdict).toBe('noted');
  expect(() => judge(owner, A, { raidId, log: [{ a: { t: 'swap', i: 9 } }] }, T0)).toThrow('did not agree');
  expect(() => judge(owner, A, { raidId, log: null as any }, T0)).toThrow('did not agree');
  expect(() => judge(owner, 'off1zzz', { raidId, log }, T0)).toThrow('too long');
  expect(() => judge(owner, A, { raidId, log }, T0 + tuning.raidLockMs + 1)).toThrow('too long');
});

test('asking again after a lost answer gives the same raid', () => {
  const owner = player(B, 'o');
  const req = prepareRaid(player(A, 't'), prey(owner));
  const one = openRaid(owner, A, req, T0, new Rng('1'));
  const two = openRaid(one.save, A, req, T0 + 5000, new Rng('2'));
  expect(two.reply).toEqual(one.reply);
  expect(() => openRaid(one.save, 'off1zzz', req, T0, new Rng('3'))).toThrow('already after it');
});

test('shields and cooldowns hold on the owner’s phone', () => {
  let owner = player(B, 'o2');
  const id = prey(owner);
  const starter = owner.creatures.find(c => c.starter)!.id;
  expect(raidBar(owner, A, starter, T0)).toBe('starter');
  expect(raidBar(owner, A, 'nope', T0)).toBe('gone');
  owner = raiseBubble(owner, id, T0);
  expect(raidBar(owner, A, id, T0 + 1)).toBe('bubble');
  expect(raidBar({ ...owner, heat: 90 }, A, id, T0 + 1)).toBeNull();
  expect(raidBar(tick(owner, T0 + tuning.bubbleMs + 1), A, id, T0 + tuning.bubbleMs + 1)).toBeNull();
  owner = { ...owner, bubbles: {}, robbedBy: { [A]: T0 } };
  expect(raidBar(owner, A, id, T0 + 1)).toBe('victim');
  expect(raidBar(owner, A, id, T0 + tuning.sameVictimCooldownMs)).toBeNull();
});

test('a stranger cannot bring an impossible team', () => {
  const owner = player(B, 'o3');
  const req = prepareRaid(player(A, 't3'), prey(owner));
  const bad = (team: any) => () => openRaid(owner, A, { ...req, team }, T0, new Rng('z'));
  expect(bad([])).toThrow('not fit');
  expect(bad([{ ...req.team[0], level: 9000 }])).toThrow('not fit');
  expect(bad([{ ...req.team[0], training: { ea: 500 } }])).toThrow('not fit');
  expect(bad([null])).toThrow('not fit');
});

test('snares are spent as they fly, even if the app is killed mid-fight', () => {
  let thief = player(A, 'k');
  const owner = player(B, 'k2');
  const req = prepareRaid(thief, prey(owner));
  const { reply } = openRaid(owner, A, req, T0, new Rng('k3'));
  thief = beginHunt(thief, B, 'x', req, reply, T0);
  const s0 = huntState(thief.hunt!);
  const s1 = playRound(s0, { t: 'snare' }, instinct(s0, 1)).state;
  thief = wire(recordRound(thief, { a: { t: 'snare' } }, s1));
  expect(thief.snares).toBe(2);
  expect(huntState(thief.hunt!)).toEqual(s1);
});

test('a defended creature grows from it', () => {
  const { owner, id, end } = raidUntil('won');
  const after = noteDefence(owner, end, T0);
  expect(after.hosted).toBeNull();
  expect(after.berries).toBeGreaterThan(owner.berries);
  const was = creatureOf(owner, id)!;
  const is = creatureOf(after, id)!;
  expect(is.level * 1000 + is.xp).toBeGreaterThan(was.level * 1000 + was.xp);
});

test('timers catch up, stop at their limits and survive a clock set back', () => {
  let s = { ...player(A, 'c'), snares: 0, heat: 50 };
  s = tick(s, T0 + tuning.snareRefillMs);
  expect(s.snares).toBe(1);
  s = tick(s, T0 + 100 * tuning.snareRefillMs);
  expect(s.snares).toBe(tuning.snareMax);
  expect(s.heat).toBe(0);
  const berries = s.berries;
  s = tick({ ...s, snares: 0 }, T0 - 1e9);
  expect(s.berries).toBe(berries);
  s = tick(s, T0 - 1e9 + tuning.snareRefillMs);
  expect(s.snares).toBe(1);
});

test('meeting someone leaves one egg, once', () => {
  let s = player(A, 'm');
  const eggs = s.eggs.length;
  s = meet(s, B, 'bee', T0, new Rng('1'));
  s = meet(s, B, 'bee', T0 + 5, new Rng('2'));
  expect(s.eggs).toHaveLength(eggs + 1);
  const egg = s.eggs[eggs].id;
  expect(() => hatch(s, egg, T0, new Rng('3'))).toThrow('not ready');
  expect(hatch(s, egg, T0 + tuning.hatchMs, new Rng('3')).save.creatures).toHaveLength(4);
});

test('the den, training and roaming keep their limits', () => {
  let s = player(A, 'd');
  expect(trainerLevel(s)).toBe(1);
  expect(capacity(s)).toBe(6);
  const id = prey(s);
  s = setRoaming(s, id, false);
  expect(s.roaming).toHaveLength(2);
  expect(() => raiseBubble(s, id, T0)).toThrow('den');
  s = { ...s, berries: 9999 };
  for (let i = 0; i < 3; i++) s = train(s, id, 'ea');
  expect(() => train(s, id, 'ea')).toThrow('Level it up');
});

test('a stolen creature has to roam until it is won over', () => {
  const { thief: t0, owner: o0, id } = raidUntil('caught');
  const owner = handOver(o0, sign(draftLink(o0, creatureOf(o0, id)!, A, T0)), T0);
  const lead = t0.roaming[0];
  let thief = acceptCreature(t0, wire(owner.outgoing[0].creature), T0);
  expect(thief.roaming).toHaveLength(3);
  expect(thief.roaming).toContain(id);
  expect(thief.roaming[0]).toBe(lead);
  expect(() => setRoaming(thief, id, false)).toThrow('restless');
  thief = { ...thief, creatures: thief.creatures.map(c => (c.id === id ? { ...c, loyalty: 30 } : c)) };
  expect(setRoaming(thief, id, false).roaming).not.toContain(id);
});
