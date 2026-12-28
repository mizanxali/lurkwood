import { Brain, type BrainOptions } from '../bots/brain';
import { CAST, firstSave, temperOf } from '../bots/cast';
import { Rng } from '../src/core/rng';
import type { Save } from '../src/core/save';
import { GameStore } from '../src/state/store';
import { Air, FakeMesh, MemoryVault } from './support/fakeAir';

jest.useFakeTimers({ now: 1_800_000_000_000 });
// An hour of play takes a second, but not on a Mac that is also building the app.
jest.setTimeout(60_000);

let seed = 0;
const run = (ms: number) => jest.advanceTimersByTimeAsync(ms);
const MIN = 60_000;

/** A trainer as `bots/run.mjs` builds one, with a fake radio and disk. */
const trainer = async (air: Air, name: string, o: BrainOptions = {}, vault = new MemoryVault()) => {
  const address = `off1${name}`;
  const id = `${name}:${seed++}`;
  let n = 0;
  const temper = temperOf(name);
  vault.data ??= JSON.stringify(firstSave(temper, address, Date.now(), new Rng(id)));
  const store = new GameStore(new FakeMesh(air, address), vault, Date.now, () => new Rng(`${id}:${n++}`));
  const brain = new Brain(store, temper, { rng: new Rng(`${id}:brain`), ...o });
  await store.load();
  brain.start();
  return { name, address, vault, store, brain, save: () => store.getView().save! };
};
type Trainer = Awaited<ReturnType<typeof trainer>>;

/** The process is gone: nothing more is written, sent or decided. */
const kill = (t: Trainer) => {
  t.brain.stop();
  t.store.stop();
};
const all: Trainer[] = [];
const join = async (...a: Parameters<typeof trainer>) => {
  const t = await trainer(...a);
  all.push(t);
  return t;
};
afterEach(() => all.splice(0).forEach(kill));

const prey = (t: Trainer) => t.save().creatures.find(c => !c.starter && t.save().roaming.includes(c.id))!.id;
const holds = (t: Trainer, id: string) => t.save().creatures.some(c => c.id === id);

/** Orders raids on fresh pairs until one snares its prey. */
const stolen = async (setup: (air: Air) => void = () => {}) => {
  for (let i = 0; i < 30; i++) {
    const air = new Air();
    const thief = await join(air, 'nettle');
    const owner = await join(air, 'pip');
    await run(9000);
    setup(air);
    const id = prey(owner);
    const outcome = thief.brain.raid(owner.address, id);
    await run(3 * MIN);
    const o = await outcome;
    if (o.what === 'stolen' || o.what === 'pending') return { air, thief, owner, id, o };
    all.splice(0).forEach(kill);
  }
  throw new Error('never caught anything');
};

test('an ordered raid is fought and the creature changes hands', async () => {
  const { thief, owner, id, o } = await stolen();
  expect(o).toEqual({ ok: true, what: 'stolen' });
  expect(holds(thief, id)).toBe(true);
  expect(holds(owner, id)).toBe(false);
  expect(owner.save().outgoing).toHaveLength(0);
  expect(thief.store.getView().battle).toBeNull();
});

test('a raid that is not let in says why', async () => {
  const air = new Air();
  const thief = await join(air, 'nettle');
  const owner = await join(air, 'pip');
  await run(9000);
  const starter = owner.save().creatures.find(c => c.starter)!.id;
  const o = thief.brain.raid(owner.address, starter);
  await run(1000);
  expect(await o).toMatchObject({ ok: false, what: 'refused', why: expect.stringContaining('never leave') });
});

test('the hand-over survives losing every kind of message', async () => {
  const lost = new Map<string, number>();
  const { thief, owner, id } = await stolen(air => {
    lost.clear();
    air.drop = (_from, _to, what) => {
      const n = lost.get(what) ?? 0;
      lost.set(what, n + 1);
      // An `open` is tried four times in all, so it cannot lose more.
      return n < (what.startsWith('open') ? 1 : 2);
    };
  });
  await run(3 * MIN);
  expect([...lost.keys()]).toEqual(expect.arrayContaining(['open', 'open:answer', 'claim', 'claim:answer', 'give', 'got']));
  expect(holds(thief, id)).toBe(true);
  expect(holds(owner, id)).toBe(false);
  expect(owner.save().outgoing).toHaveLength(0);
});

test('an owner killed between the save and the send delivers when it is back', async () => {
  let owner: Trainer;
  let thief: Trainer;
  let id = '';
  for (;;) {
    const air = new Air();
    thief = await join(air, 'nettle');
    owner = await join(air, 'pip');
    await run(9000);
    // Dies at the very moment the first `give` would go out.
    let died = false;
    air.drop = (from, _to, what) => {
      if (from !== owner.address || (what !== 'give' && !died)) return false;
      if (!died) kill(owner);
      return (died = true);
    };
    id = prey(owner);
    thief.brain.raid(owner.address, id);
    await run(MIN);
    if (died) {
      air.drop = () => false;
      expect(holds(thief, id)).toBe(false);
      const disk = JSON.parse(owner.vault.data!) as Save;
      expect(disk.creatures.some(c => c.id === id)).toBe(false);
      expect(disk.outgoing[0].creature.id).toBe(id);
      owner = await join(air, 'pip', {}, owner.vault);
      break;
    }
    all.splice(0).forEach(kill);
  }
  await run(MIN);
  expect(holds(thief, id)).toBe(true);
  expect(holds(owner, id)).toBe(false);
  expect(owner.save().outgoing).toHaveLength(0);
});

test('a challenge is taken up and both sides see the same end', async () => {
  const air = new Air();
  const a = await join(air, 'nettle');
  const b = await join(air, 'pip');
  await run(9000);
  await a.store.actions.challenge(b.address);
  const ends: (string | null)[] = [];
  for (const t of [a, b]) {
    t.store.subscribe(() => {
      const e = t.store.getView().battle?.state.ending;
      if (e && !ends.includes(`${t.name}:${e}`)) ends.push(`${t.name}:${e}`);
    });
  }
  await run(5 * MIN);
  expect(ends).toHaveLength(2);
  expect(ends[0]!.split(':')[1]).toBe(ends[1]!.split(':')[1]);
  for (const t of [a, b]) {
    expect(t.store.getView().battle).toBeNull();
    expect(t.save().journal.some(j => j.kind === 'duel')).toBe(true);
  }
});

test('a duel whose other side vanishes is given up', async () => {
  const air = new Air();
  const a = await join(air, 'nettle');
  const b = await join(air, 'pip');
  await run(9000);
  await a.store.actions.challenge(b.address);
  await run(5000);
  expect(a.store.getView().battle?.kind).toBe('duel');
  kill(b);
  await run(3 * MIN);
  expect(a.store.getView().battle).toBeNull();
});

test('taking the controls when raided still ends in an agreed result', async () => {
  let fought = false;
  for (let i = 0; i < 20 && !fought; i++) {
    const air = new Air();
    const thief = await join(air, 'bramwick');
    const owner = await join(air, 'pip', { defend: true });
    await run(9000);
    let moves = 0;
    air.drop = (_f, _t, what) => {
      if (what === 'move') moves++;
      return false;
    };
    const o = thief.brain.raid(owner.address, prey(owner));
    await run(4 * MIN);
    // A round the owner chose is in the log, and the owner's own replay accepts it.
    expect(['stolen', 'won', 'lost']).toContain((await o).what);
    expect(owner.store.getView().battle).toBeNull();
    expect(owner.save().hosted).toBeNull();
    fought = moves > 0;
    all.splice(0).forEach(kill);
  }
  expect(fought).toBe(true);
});

test('a trainer keeps to itself unless told to steal, and spares its own', async () => {
  const air = new Air();
  const calm = await join(air, 'nettle');
  const kin = await join(air, 'bramwick', { steal: true, spare: a => a === 'off1nettle' });
  await run(40 * MIN);
  expect(calm.save().steals + kin.save().steals).toBe(0);
  expect(calm.save().defends + kin.save().defends).toBe(0);
});

test('a thief let loose steals, and an hour in the forest breaks nothing', async () => {
  const air = new Air();
  const ts = [
    await join(air, 'nettle', { steal: true }), await join(air, 'pip'), await join(air, 'bramwick'),
  ];
  // A bubble goes up only while something else is left to steal.
  let bubbles = 0;
  for (const t of ts) {
    const { bubble } = t.store.actions;
    t.store.actions.bubble = id => {
      const s = t.save();
      expect(s.roaming.some(x => x !== id && !s.creatures.find(c => c.id === x)!.starter)).toBe(true);
      bubbles++;
      bubble(id);
    };
  }
  const born = () => ts.flatMap(t => t.save().creatures.map(c => c.id));
  for (let i = 0; i < 60; i++) {
    await run(MIN);
    // Never on two phones, however the minute ended.
    expect(new Set(born()).size).toBe(born().length);
  }
  expect(ts[0].save().steals).toBeGreaterThan(2);
  expect(bubbles).toBeGreaterThan(0);
  expect(ts[1].save().eggs.length).toBeLessThan(CAST.pip.eggs);
});

test('each trainer starts as itself', () => {
  for (const [name, t] of Object.entries(CAST)) {
    const s = firstSave(t, `off1${name}`, 0, new Rng(name));
    expect(s.creatures.map(c => c.level)).toEqual(t.levels);
    expect(s.eggs).toHaveLength(t.eggs);
    expect(new Set(s.eggs.map(e => e.id)).size).toBe(t.eggs);
    expect(t.alias.length).toBeLessThanOrEqual(16);
  }
});
