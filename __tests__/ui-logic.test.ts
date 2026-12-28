import type { Ending } from '../src/core/battle';
import type { Creature } from '../src/core/creature';
import { assign, BANDS, layOut, lookTo, nearest, noSpots, panTo, WORLD } from '../src/ui/logic/clearing';
import { verdictOf } from '../src/ui/logic/ending';
import { storyOf } from '../src/ui/logic/story';
import { newSave } from '../src/core/save';
import { Rng } from '../src/core/rng';
import type { LiveBattle, NearbyTrainer, WildCreature } from '../src/state/types';
import { ago, countdown } from '../src/ui/logic/format';
import { canSteal } from '../src/ui/logic/raid';

const wild = (over: Partial<WildCreature> = {}): WildCreature => ({
  id: 'w', species: 'owl', level: 4, rarity: 'common', starter: false, bubble: false, raided: false, revenge: false, ...over,
});
const zed = (over: Partial<NearbyTrainer> = {}): NearbyTrainer => ({
  address: 'z', alias: 'Zed', level: 2, heat: 0, wanted: false, range: 'near', mercy: false, coolUntil: 0, creatures: [], ...over,
});

describe('canSteal', () => {
  const s = newSave('Me', 'me', 'fox', 0, new Rng('s'));
  test('lets an open target through', () => expect(canSteal(s, zed(), wild(), 0).ok).toBe(true));
  test.each([
    ['a starter', zed(), wild({ starter: true, revenge: true })],
    ['a bubble', zed(), wild({ bubble: true, revenge: true })],
    ['mercy', zed({ mercy: true }), wild()],
    ['the cooldown', zed({ coolUntil: 5000 }), wild()],
    ['another raid', zed(), wild({ raided: true })],
  ])('is stopped by %s', (_, t, w) => expect(canSteal(s, t, w, 0).ok).toBe(false));
  test('revenge ignores mercy and the cooldown', () => {
    expect(canSteal(s, zed({ mercy: true, coolUntil: 5000 }), wild({ revenge: true }), 0).ok).toBe(true);
  });
  test('a bubble does not hold for the most wanted', () => {
    expect(canSteal(s, zed({ heat: 90, wanted: true }), wild({ bubble: true }), 0).ok).toBe(true);
  });
  test('needs a snare', () => expect(canSteal({ ...s, snares: 0 }, zed(), wild(), 0).ok).toBe(false));
});

test('timers read well', () => {
  expect(countdown(61_000)).toBe('1:01');
  expect(countdown(-5)).toBe('0:00');
  expect(countdown(3 * 3600_000)).toBe('3 h');
  expect(ago(10_000)).toBe('just now');
  expect(ago(5 * 60_000)).toBe('5 min ago');
});

describe('the clearing', () => {
  test('panning to anyone brings them on screen, and the sign knows the way', () => {
    const [w, h] = [400, 870];
    for (const range of ['near', 'mid', 'far'] as const) {
      const t = ['a', 'b', 'c'].map(a => zed({ address: a, range, creatures: [wild(), wild(), wild()] }));
      for (const g of layOut(t, assign(noSpots(), t), w, h)) {
        const one = [{ x: g.x, pan: BANDS[range].pan }];
        expect(lookTo(one, panTo(g, w), w)).toBe(0);
        if (range !== 'far') continue;
        const x = g.x - BANDS.far.pan * (WORLD - 1) * w;
        expect(lookTo(one, (WORLD - 1) * w, w)).toBe(x < w * 0.06 ? -1 : 0);
      }
    }
    expect(lookTo([{ x: 900, pan: 1 }], 0, w)).toBe(1);
    expect(lookTo([{ x: 100, pan: 1 }], 600, w)).toBe(-1);
    expect(lookTo([], 0, w)).toBe(0);
    expect(nearest([])).toBeUndefined();
  });

  const at = (address: string, range: NearbyTrainer['range']) => zed({ address, range, creatures: [wild({ id: address })] });
  test('nobody moves when somebody else comes or goes', () => {
    const a = assign(noSpots(), [at('a', 'near'), at('b', 'near')]);
    const b = assign(a, [at('b', 'near'), at('c', 'near')]);
    expect(b.near.indexOf('b')).toBe(a.near.indexOf('b'));
    expect(b.near.indexOf('c')).toBe(a.near.indexOf('a'));
  });
  test('everyone placed stands inside their band, far ones first', () => {
    const t = [at('a', 'near'), at('b', 'mid'), at('c', 'far'), at('d', 'far')];
    const g = layOut(t, assign(noSpots(), t), 400, 800);
    expect(g.map(x => x.range)).toEqual(['far', 'far', 'mid', 'near']);
    for (const x of g) expect(x.x).toBeGreaterThan(0);
    expect(panTo(g[3], 400)).toBeGreaterThanOrEqual(0);
  });
});

test('a creature tells who took it from whom', () => {
  const l = (from: string, alias: string, to: string, n: number) => ({ from, alias, to, n, at: n, key: '', sig: '' });
  const c = { bornTo: 'zed', bornAt: 0, chain: [l('zed', 'Zed', 'wren', 1), l('wren', 'Wren', 'me', 2)] } as unknown as Creature;
  expect(storyOf(c, 'me').map(s => s.text)).toEqual(['Began life with Zed', 'Wren stole it from Zed', 'You stole it from Wren']);
  const mine = { bornTo: 'me', bornAt: 0, chain: [l('me', 'Me', 'zed', 1), l('zed', 'Zed', 'me', 2)] } as unknown as Creature;
  expect(storyOf(mine, 'me').map(s => s.text)).toEqual(['Yours from the very beginning', 'Zed stole it from you', 'You took it back from Zed']);
});

test('every ending reads from the side the player was on', () => {
  const b = (kind: LiveBattle['kind'], mySide: 0 | 1, ending: Ending) =>
    verdictOf({ kind, mySide, foeAlias: 'Zed', state: { ending } } as LiveBattle, 'Hootle', 'Pebblit').tone;
  expect(b('raid', 0, 'caught')).toBe('good');
  expect(b('defence', 1, 'caught')).toBe('bad');
  expect(b('defence', 1, 'lost')).toBe('good');
  expect(b('duel', 0, 'won')).toBe('good');
  expect(b('duel', 1, 'won')).toBe('bad');
  expect(b('duel', 1, 'fled')).toBe('good');
  expect(b('spar', 0, 'lost')).toBe('bad');
});
