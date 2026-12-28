import {
  activeOf,
  catchChance,
  instinct,
  legalActions,
  playRound,
  replay,
  startBattle,
  type BattleSetup,
  type LoggedRound,
} from '../src/core/battle';
import {
  gainXp,
  makeCreature,
  nameOf,
  statsOf,
  type Creature,
} from '../src/core/creature';
import { matchup } from '../src/core/elements';
import { Rng } from '../src/core/rng';
import { SPECIES, SPECIES_IDS, type SpeciesId } from '../src/core/species';

const make = (
  species: SpeciesId,
  level: number,
  over: Partial<Creature> = {},
) =>
  makeCreature(new Rng(`${species}${level}`), 'off1me', 0, {
    species,
    level,
    rarity: 'common',
    ...over,
  });

const auto = (setup: BattleSetup) => {
  let s = startBattle(setup);
  const log: LoggedRound[] = [];
  while (!s.ending) {
    const a = instinct(s, 0);
    log.push({ a });
    s = playRound(s, a, instinct(s, 1)).state;
  }
  return { s, log };
};

test('the generator gives the same numbers on every engine', () => {
  const r = new Rng('lurkwood');
  // Pinned: a change here breaks raids between two versions of the game.
  expect([r.int(1000), r.int(1000), r.int(1000), r.int(1000)])
    .toMatchInlineSnapshot(`
    [
      598,
      314,
      909,
      393,
    ]
  `);
});

test('species budgets are equal', () => {
  for (const id of SPECIES_IDS) {
    expect(Object.values(SPECIES[id].base).reduce((a, b) => a + b, 0)).toBe(18);
  }
});

test('elements form two triangles', () => {
  expect(matchup('fire', 'nature')).toBe(150);
  expect(matchup('nature', 'fire')).toBe(70);
  expect(matchup('fire', 'earth')).toBe(100);
});

test('a replay ends exactly where the fight did', () => {
  for (let i = 0; i < 200; i++) {
    const rng = new Rng(`replay${i}`);
    const setup: BattleSetup = {
      seed: `s${i}`,
      mode: 'raid',
      snares: 3,
      teams: [
        [0, 1, 2].map(() =>
          makeCreature(rng, 'a', 0, { level: rng.range(1, 30) }),
        ),
        [makeCreature(rng, 'b', 0, { level: rng.range(1, 30) })],
      ],
    };
    let s = startBattle(setup);
    const log: LoggedRound[] = [];
    while (!s.ending) {
      const a = rng.pick(legalActions(s, 0).filter(x => x.t !== 'flee'));
      const d = rng.chance(300) ? rng.pick(legalActions(s, 1)) : undefined;
      log.push({ a, d });
      s = playRound(s, a, d ?? instinct(s, 1)).state;
    }
    // Through JSON, as it travels between phones.
    expect(
      replay(
        JSON.parse(JSON.stringify(setup)),
        JSON.parse(JSON.stringify(log)),
      ),
    ).toEqual(s);
  }
});

test('playing a round leaves the state it started from alone', () => {
  const s = startBattle({
    seed: 'x',
    mode: 'raid',
    snares: 1,
    teams: [[make('fox', 9)], [make('mole', 9)]],
  });
  const before = JSON.stringify(s);
  playRound(s, { t: 'skill', i: 3 }, instinct(s, 1));
  expect(JSON.stringify(s)).toBe(before);
});

test('illegal moves are refused', () => {
  const setup: BattleSetup = {
    seed: 'x',
    mode: 'raid',
    snares: 0,
    teams: [[make('fox', 1)], [make('mole', 1)]],
  };
  const s = startBattle(setup);
  expect(() => playRound(s, { t: 'snare' }, instinct(s, 1))).toThrow('illegal');
  expect(() => playRound(s, { t: 'skill', i: 3 }, instinct(s, 1))).toThrow(
    'illegal',
  );
  expect(() => playRound(s, { t: 'swap', i: 0 }, instinct(s, 1))).toThrow(
    'illegal',
  );
  expect(() => replay(setup, [{ a: { t: 'swap', i: 7 } }])).toThrow('illegal');
});

test('hurting a creature and low loyalty both make it easier to catch', () => {
  const at = (loyalty: number, hpPart: number) => {
    const s = startBattle({
      seed: 'c',
      mode: 'raid',
      snares: 1,
      teams: [[make('fox', 10)], [make('mole', 10, { loyalty })]],
    });
    const foe = activeOf(s, 1);
    foe.hp = Math.max(1, Math.floor(foe.stats.hp * hpPart));
    return catchChance(s);
  };
  expect(at(50, 0.1)).toBeGreaterThan(at(50, 1) * 2);
  expect(at(0, 0.5)).toBeGreaterThan(at(100, 0.5));
});

test('levelling grows stats and evolves at 10 and 20', () => {
  let c = make('fox', 1);
  expect(nameOf(c)).toBe('Cindling');
  const g = gainXp(c, 5000);
  expect(g.evolved).toBe(true);
  expect(statsOf(g.creature).hp).toBeGreaterThan(statsOf(c).hp);
  c = gainXp(make('fox', 9), 66).creature;
  expect(nameOf(c)).toBe('Smolderfox');
});

describe('balance', () => {
  const winRates = (level: number) => {
    const N = 120;
    const wins: Record<string, number> = {};
    for (const a of SPECIES_IDS) {
      wins[a] = 0;
      for (const b of SPECIES_IDS) {
        if (a === b) continue;
        for (let i = 0; i < N; i++) {
          const { s } = auto({
            seed: `${a}${b}${i}`,
            mode: 'duel',
            snares: 0,
            teams: [[make(a, level)], [make(b, level)]],
          });
          if (s.ending === 'won') wins[a]++;
        }
      }
      wins[a] = Math.round((wins[a] * 100) / (N * 5));
    }
    return wins;
  };

  test.each([5, 12, 25])('no family dominates at level %i', level => {
    const w = winRates(level);
    if ((globalThis as any).process.env.SHOW) console.log(level, w);
    for (const id of SPECIES_IDS) {
      expect(w[id]).toBeGreaterThan(33);
      expect(w[id]).toBeLessThan(67);
    }
  });

  test('fights last a few rounds, not one and not twenty', () => {
    for (const level of [1, 10, 20, 30]) {
      let rounds = 0;
      let n = 0;
      for (const a of SPECIES_IDS)
        for (const b of SPECIES_IDS)
          for (let i = 0; i < 20; i++) {
            rounds += auto({
              seed: `${i}`,
              mode: 'duel',
              snares: 0,
              teams: [[make(a, level)], [make(b, level)]],
            }).s.round;
            n++;
          }
      if ((globalThis as any).process.env.SHOW) console.log(level, rounds / n);
      expect(rounds / n).toBeGreaterThan(3);
      expect(rounds / n).toBeLessThan(9);
    }
  });
});
