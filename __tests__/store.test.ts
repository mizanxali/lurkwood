import { instinct, legalActions, type Action } from '../src/core/battle';
import { formId } from '../src/core/collection';
import { Rng } from '../src/core/rng';
import { GameStore } from '../src/state/store';
import { Air, FakeMesh, MemoryVault } from './support/fakeAir';

jest.useFakeTimers({ now: 1_800_000_000_000 });

const A = 'off1aaa';
const B = 'off1bbb';
let seed = 0;

const phone = (air: Air, address: string, vault = new MemoryVault()) => {
  let n = 0;
  const id = `${address}:${seed++}`;
  const store = new GameStore(new FakeMesh(air, address), vault, Date.now, () => new Rng(`${id}:${n++}`));
  return { store, vault, address };
};
type Phone = ReturnType<typeof phone>;

const run = (ms: number) => jest.advanceTimersByTimeAsync(ms);

const pair = async () => {
  const air = new Air();
  const a = phone(air, A);
  const b = phone(air, B);
  for (const [p, name] of [[a, 'Ash'], [b, 'Bea']] as const) {
    await p.store.load();
    const done = p.store.actions.begin(name, 'fox');
    await run(10);
    await done;
  }
  await run(9000);
  return { air, a, b };
};

const holds = (p: Phone, id: string) => p.store.view.save!.creatures.some(c => c.id === id);
const target = (p: Phone) => p.store.view.save!.creatures.find(c => !c.starter && p.store.view.save!.roaming.includes(c.id))!.id;

const best = (p: Phone): Action => {
  const s = p.store.view.battle!.state;
  const foe = s.teams[1][s.active[1]];
  const snare = legalActions(s, 0).some(x => x.t === 'snare');
  return snare && foe.hp * 2 < foe.stats.hp ? { t: 'snare' } : instinct(s, 0);
};

/** Raids until the fight ends in a catch, on fresh pairs. Stops with the catch made. */
const caught = async (setup: (x: Awaited<ReturnType<typeof pair>>) => void = () => {}) => {
  for (let i = 0; i < 40; i++) {
    const x = await pair();
    const id = target(x.b);
    setup(x);
    x.a.store.actions.raid(B, id);
    await run(50);
    expect(x.a.store.view.battle).not.toBeNull();
    while (!x.a.store.view.battle!.state.ending) {
      x.a.store.actions.act(best(x.a));
      await run(1);
    }
    if (x.a.store.view.battle!.state.ending === 'caught') return { ...x, id };
    await x.a.store.stop();
    await x.b.store.stop();
  }
  throw new Error('never caught anything');
};

const settled = ({ a, b }: { a: Phone; b: Phone }, id: string) => {
  expect(holds(a, id)).toBe(true);
  expect(holds(b, id)).toBe(false);
  expect(b.store.view.save!.outgoing).toHaveLength(0);
  expect(a.store.view.save!.hunt).toBeNull();
};

test('two phones see each other, meet once, and leave an egg', async () => {
  const { a, b } = await pair();
  expect(a.store.view.nearby[0].alias).toBe('Bea');
  expect(b.store.view.nearby[0].creatures).toHaveLength(3);
  await run(60_000);
  expect(a.store.view.save!.eggs).toHaveLength(2);
});

test('a raid moves the creature across', async () => {
  const x = await caught();
  await run(5000);
  settled(x, x.id);
  expect(x.a.store.view.battle!.handOver).toBe('done');
  expect(x.b.store.view.save!.grudges[0].thiefAlias).toBe('Ash');
});

test('the thief gains the form for good, and the owner keeps the memory of it', async () => {
  const { a, b, id } = await caught();
  await run(8000);
  expect([holds(a, id), holds(b, id)]).toEqual([true, false]);
  const c = a.store.view.save!.creatures.find(x => x.id === id)!;
  for (const p of [a, b]) expect(p.store.view.save!.found).toHaveProperty(formId(c.species, c.level));
  expect(JSON.parse((await b.vault.read())!).found).toEqual(b.store.view.save!.found);
});

test('a save from before the collection counts what is in its den', async () => {
  const { a } = await pair();
  await a.store.stop();
  const { found, ...old } = JSON.parse((await a.vault.read())!);
  await a.vault.write(JSON.stringify(old));
  const again = phone(new Air(), A, a.vault);
  await again.store.load();
  expect(again.store.view.save!.found).toEqual(found);
  expect(Object.keys(found).length).toBeGreaterThan(1);
});

test('every single packet of the hand-over may be lost once', async () => {
  for (const what of ['claim', 'claim:answer', 'give', 'got']) {
    const lost = new Set<string>();
    const x = await caught(({ air }) => {
      air.drop = (_f, _t, w) => w === what && !lost.has(w) && !!lost.add(w);
    });
    await run(90_000);
    expect([what, lost.size]).toEqual([what, 1]);
    settled(x, x.id);
  }
});

test('the owner’s phone dying at any point never leaves two copies', async () => {
  // Power goes just before, or just after, the save that gives the creature up.
  for (const landed of [false, true]) {
    let dead = false;
    const x = await caught(({ b }) => {
      b.vault.dies = s => {
        if (dead) return true;
        if (JSON.parse(s).outgoing.length === 0) return false;
        dead = true;
        if (landed) b.vault.data = s;
        return true;
      };
    });
    await run(3000);
    expect(dead).toBe(true);
    expect(holds(x.a, x.id)).toBe(false);
    x.b.store.stop();
    x.air.phones.get(B)!.handlers = null;
    x.b.vault.dies = () => false;
    const again = phone(x.air, B, x.b.vault);
    await again.store.load();
    await run(120_000);
    const on = [holds(x.a, x.id), holds(again, x.id)];
    expect(on.filter(Boolean)).toHaveLength(1);
    expect(again.store.view.save!.outgoing).toHaveLength(0);
    expect(on[0]).toBe(true);
  }
});

test('the thief’s phone dying after the catch still gets its creature', async () => {
  const x = await caught(({ air }) => {
    air.drop = (_f, _t, w) => w === 'claim';
  });
  x.a.store.stop();
  x.air.phones.get(A)!.handlers = null;
  x.air.drop = () => false;
  await run(5000);
  const again = phone(x.air, A, x.a.vault);
  await again.store.load();
  await run(30_000);
  settled({ a: again, b: x.b }, x.id);
});

test('killing the app mid-fight resumes the same fight with the snare spent', async () => {
  const { air, a, b } = await pair();
  a.store.actions.raid(B, target(b));
  await run(50);
  a.store.actions.act({ t: 'snare' });
  await run(5);
  const before = a.store.view.battle!.state;
  if (before.ending) return;
  a.store.stop();
  await run(1);
  const again = phone(air, A, a.vault);
  await again.store.load();
  expect(again.store.view.battle!.state).toEqual(before);
  expect(again.store.view.save!.snares).toBe(2);
});

test('the owner can take over, and the result still checks out', async () => {
  const { a, b } = await pair();
  a.store.actions.raid(B, target(b));
  await run(50);
  expect(b.store.view.alert!.thiefAlias).toBe('Ash');
  b.store.actions.defend();
  await run(20);
  expect(b.store.view.battle).toMatchObject({ kind: 'defence', waiting: false, mySide: 1 });
  while (!a.store.view.battle!.state.ending) {
    // The owner answers first, last, or not at all.
    const style = a.store.view.battle!.state.round % 3;
    const mine = instinct(a.store.view.battle!.state, 0);
    if (style === 0) b.store.actions.act({ t: 'skill', i: 0 });
    await run(5);
    a.store.actions.act(mine);
    await run(5);
    if (style === 1) b.store.actions.act({ t: 'skill', i: 0 });
    await run(style === 2 ? 13_000 : 20);
  }
  await run(2000);
  expect(b.store.view.battle!.state).toEqual(a.store.view.battle!.state);
  expect(b.store.view.save!.hosted).toBeNull();
  expect(b.store.view.save!.defends).toBe(1);
});

test('an unsealed request is refused, then works once the session is up', async () => {
  const { air, a, b } = await pair();
  const m = air.phones.get(A)!;
  m.sealed = false;
  a.store.actions.raid(B, target(b));
  await run(1000);
  expect(a.store.view.battle).toBeNull();
  m.sealed = true;
  await run(3000);
  expect(a.store.view.battle).not.toBeNull();
});

test('a thief who vanishes frees the creature, and it counts as a defence', async () => {
  const { a, b } = await pair();
  a.store.actions.raid(B, target(b));
  await run(50);
  a.store.stop();
  await run(7 * 60_000);
  expect(b.store.view.save!.hosted).toBeNull();
  expect(b.store.view.alert).toBeNull();
  expect(b.store.view.save!.defends).toBe(1);
});

test('a duel stays the same on both phones to the end', async () => {
  const { a, b } = await pair();
  const c = a.store.actions.challenge(B);
  await run(20);
  await c;
  expect(b.store.view.invite!.alias).toBe('Ash');
  b.store.actions.answerInvite(true);
  await run(20);
  for (let i = 0; i < 60 && !a.store.view.battle!.state.ending; i++) {
    expect(b.store.view.battle!.state).toEqual(a.store.view.battle!.state);
    const s = a.store.view.battle!.state;
    const order = i % 2 ? [a, b] : [b, a];
    for (const p of order) {
      p.store.actions.act(instinct(s, p === a ? 0 : 1));
      await run(5);
    }
  }
  expect(a.store.view.battle!.state.ending).not.toBeNull();
  expect(b.store.view.battle!.state).toEqual(a.store.view.battle!.state);
  expect(a.store.view.battle!.spoils).not.toBeNull();
});

test('a duel ends when the other side goes silent', async () => {
  const { a, b } = await pair();
  a.store.actions.challenge(B);
  await run(20);
  b.store.actions.answerInvite(true);
  await run(20);
  b.store.stop();
  a.store.actions.act({ t: 'skill', i: 0 });
  await run(80_000);
  expect(a.store.view.battle).not.toBeNull();
  await run(15_000);
  expect(a.store.view.battle).toBeNull();
});

test('trainers out of reach are seen through the one between, and fade when they leave', async () => {
  const air = new Air();
  // Ash hears only Mid, Bea hears only Mid.
  air.near = (x, y) => x === 'off1mid' || y === 'off1mid';
  const all = [phone(air, A), phone(air, 'off1mid'), phone(air, B)];
  for (const [i, p] of all.entries()) {
    await p.store.load();
    p.store.actions.begin(['Ash', 'Mid', 'Bea'][i], 'fox');
    await run(10);
  }
  await run(15_000);
  const [a, , b] = all;
  const names = () => a.store.view.nearby.map(t => [t.alias, t.range]);
  expect(names()).toEqual([['Mid', 'mid'], ['Bea', 'far']]);
  b.store.stop();
  air.phones.get('off1mid')!.handlers!.lost(B);
  await run(80_000);
  expect(names()).toEqual([['Mid', 'mid']]);
});

test('a creature is not confirmed while the disk refuses to store it', async () => {
  const x = await caught(({ a }) => {
    const write = a.vault.write.bind(a.vault);
    a.vault.write = s => (JSON.parse(s).steals ? Promise.reject(new Error('disk full')) : write(s));
  });
  await run(60_000);
  expect(JSON.parse(x.a.vault.data!).creatures.some((c: any) => c.id === x.id)).toBe(false);
  expect(x.b.store.view.save!.outgoing).toHaveLength(1);
  x.a.vault.write = MemoryVault.prototype.write.bind(x.a.vault);
  await run(60_000);
  settled(x, x.id);
  expect(JSON.parse(x.a.vault.data!).creatures.some((c: any) => c.id === x.id)).toBe(true);
});

test('starting over keeps the address and is seen again at once', async () => {
  const { a, b } = await pair();
  await b.store.actions.reset();
  expect(b.store.view.save).toBeNull();
  expect(b.vault.data).toBeNull();
  await run(40_000);
  expect(a.store.view.nearby).toHaveLength(0);
  b.store.actions.begin('Bea Two', 'axolotl');
  await run(5000);
  expect(b.store.view.save!.me).toBe(B);
  expect(a.store.view.nearby[0].alias).toBe('Bea Two');
});

test('a phone whose timers are paused stays in sight of one that is looking', async () => {
  const { a, b } = await pair();
  // As a phone does when the game leaves the screen.
  clearInterval((b.store as any).timer);
  await run(120_000);
  expect(a.store.view.nearby.map(t => t.alias)).toEqual(['Bea']);
  a.store.actions.raid(B, target(b));
  await run(100);
  expect(a.store.view.battle).not.toBeNull();
});

test('a phone that is heard by nobody makes its links again, one that is heard does not', async () => {
  const { air, a, b } = await pair();
  await run(60_000);
  const [ma, mb] = [air.phones.get(A)!, air.phones.get(B)!];
  expect([ma.relinks, mb.relinks]).toEqual([0, 0]);
  air.drop = (from, _to, what) => from === B && what === 'here';
  await run(58_000);
  expect([ma.relinks, mb.relinks]).toEqual([0, 1]);
  air.drop = () => false;
  await run(120_000);
  expect([ma.relinks, mb.relinks]).toEqual([0, 1]);
  expect(a.store.view.nearby).toHaveLength(1);
  expect(b.store.view.nearby).toHaveLength(1);
});

test('a challenge does not hold the player up, and a late yes to it is called off', async () => {
  const { a, b } = await pair();
  a.store.actions.challenge(B);
  await run(20);
  expect(a.store.view.busy).toBeNull();
  a.store.actions.spar();
  b.store.actions.answerInvite(true);
  await run(20);
  expect(a.store.view.battle!.kind).toBe('spar');
  expect(b.store.view.battle).toBeNull();
});
