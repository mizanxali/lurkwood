import { SPECIES_IDS, type SpeciesId } from '../src/core/species';
import { reachOf, stepOf } from '../src/ui/logic/step';
import { instinct, legalActions, playRound, startBattle, type Action, type BattleState } from '../src/core/battle';
import { makeCreature } from '../src/core/creature';
import { Rng } from '../src/core/rng';
import { applyEvent, beatsOf, holdOf, lengthOf, shownOf } from '../src/ui/logic/timeline';

const fight = (seed: string): BattleState => {
  const rng = new Rng(seed);
  const mode = rng.int(2) ? 'raid' as const : 'duel' as const;
  const team = (n: number) => Array.from({ length: n }, () => makeCreature(rng, 'me', 0, { level: rng.range(1, 26) }));
  return startBattle({ seed, mode, teams: [team(3), team(mode === 'raid' ? 1 : 3)], snares: 3 });
};

const choose = (s: BattleState, side: 0 | 1, rng: Rng): Action => {
  if (rng.int(4)) return s.teams[side][s.active[side]].hp > 0 ? instinct(s, side) : legalActions(s, side)[0];
  const all = legalActions(s, side).filter(a => a.t !== 'flee');
  return rng.pick(all);
};

test('playing the events ends at the state the engine reached', () => {
  let rounds = 0;
  for (let n = 0; n < 150; n++) {
    let s = fight(`fold-${n}`);
    const rng = new Rng(`moves-${n}`);
    while (!s.ending) {
      const r = playRound(s, choose(s, 0, rng), choose(s, 1, rng));
      expect(r.events.reduce(applyEvent, shownOf(s))).toEqual(shownOf(r.state));
      s = r.state;
      rounds++;
    }
  }
  expect(rounds).toBeGreaterThan(300);
});

test('beats follow each other without gaps and a round stays short', () => {
  for (let n = 0; n < 60; n++) {
    let s = fight(`beats-${n}`);
    while (!s.ending) {
      const r = playRound(s, instinct(s, 0), instinct(s, 1));
      const beats = beatsOf(r.events, s);
      let at = 0;
      for (const b of beats) {
        expect(b.at).toBe(at);
        expect(b.ms).toBeGreaterThan(0);
        at += b.ms;
      }
      expect(lengthOf(beats)).toBe(at);
      expect(at).toBeLessThan(9000);
      s = r.state;
    }
  }
});

test('a blow carries the element of the skill that dealt it', () => {
  const rng = new Rng('el');
  const fox = makeCreature(rng, 'a', 0, { species: 'fox', level: 6 });
  const owl = makeCreature(rng, 'b', 0, { species: 'owl', level: 6 });
  const s = startBattle({ seed: 'x', mode: 'duel', teams: [[fox], [owl]], snares: 0 });
  const beats = beatsOf([
    { t: 'skill', side: 1, slot: 1, name: 'Gust', kind: 'elemental' },
    { t: 'damage', side: 0, amount: 3, hp: 9, crit: false, matchup: 100 },
    { t: 'skill', side: 0, slot: 0, name: 'Tail Swat', kind: 'physical' },
    { t: 'damage', side: 1, amount: 3, hp: 9, crit: false, matchup: 100 },
  ], s);
  expect(beats.map(b => b.element)).toEqual(['wind', 'wind', null, null]);
});

test('hits in a row run together, and a snare waits for every shake', () => {
  const hit = { t: 'damage', side: 1, amount: 1, hp: 5, crit: false, matchup: 100 } as const;
  expect(holdOf(hit, hit)).toBeLessThan(holdOf(hit, undefined));
  const snare = (shakes: number) => holdOf({ t: 'snare', caught: false, shakes, left: 1 }, undefined);
  expect(snare(3)).toBeGreaterThan(snare(1));
});

describe('stepping up to the foe', () => {
  const at = (species: SpeciesId, level: number) => ({ species, level });
  const all = SPECIES_IDS.flatMap(s => [1, 10, 20].map(l => at(s, l)));
  // As in spotsOf: 0.49 of the screen between them, and their sizes.
  const step = (a: typeof all[0], b: typeof all[0]) => stepOf(a, b, 0.49, 0.6, 0.56);

  test('every creature is measured', () => {
    for (const c of all) expect(reachOf(c)[1]).toBeGreaterThanOrEqual(reachOf(c)[0] - 0.02);
    expect(new Set(all.map(c => reachOf(c).join())).size).toBeGreaterThan(6);
  });
  test('everyone moves, and nobody ends up standing in the other', () => {
    for (const a of all) for (const b of all) {
      const s = step(a, b);
      expect(s).toBeGreaterThanOrEqual(0.07);
      const nose = s + reachOf(a)[1] * 0.6;
      expect(nose).toBeLessThan(0.49);
    }
  });
  test('a wide foe is met sooner than a small one', () => {
    expect(step(at('fox', 1), at('owl', 20))).toBeLessThan(step(at('fox', 1), at('fox', 1)));
  });
});
