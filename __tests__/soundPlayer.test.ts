import type * as Player from '../src/sound';
import LOOPS from '../src/sound/loops.json';

/** The native library, with a clock: enough of it to hear what would play. */
class FakeSound {
  static all: FakeSound[] = [];
  static category: unknown[] = [];
  static broken = false;
  static setCategory = (...a: unknown[]) => { FakeSound.category.push(a); };

  name: string;
  loaded = false;
  released = false;
  volume = 1;
  plays: number[] = [];
  playing = false;
  at = 0;

  constructor(path: string, base: string, done: (e: unknown) => void) {
    expect(base).toBe('');
    this.name = path;
    FakeSound.all.push(this);
    setTimeout(() => {
      this.loaded = !FakeSound.broken;
      done(FakeSound.broken ? { code: -1 } : null);
    }, 5);
  }
  getDuration() { return this.name in LOOPS ? LOOPS[this.name as 'forest'] + 2.8 : 0.5; }
  setVolume(v: number) { this.volume = v; return this; }
  play() { this.plays.push(Date.now()); this.playing = true; return this; }
  pause() { this.playing = false; return this; }
  stop() { this.playing = false; return this; }
  release() { this.released = true; this.playing = false; return this; }
  getCurrentTime(f: (s: number) => void) { f(this.at); }
}

let mockState = 'active';
let turn: (s: string) => void = () => {};
let sound: typeof Player;

const named = (name: string) => FakeSound.all.filter(s => s.name === name);
const live = (name: string) => named(name).filter(s => !s.released);
const plays = (name: string) => named(name).flatMap(s => s.plays).sort();
const run = (ms: number) => jest.advanceTimersByTime(ms);

beforeEach(() => {
  jest.resetModules();
  jest.useFakeTimers({ now: 1_800_000_000_000 });
  FakeSound.all = [];
  FakeSound.category = [];
  FakeSound.broken = false;
  mockState = 'active';
  jest.doMock('react-native', () => ({
    Platform: { OS: 'ios' },
    Image: { resolveAssetSource: (uri: string) => ({ uri }) },
    AppState: {
      get currentState() { return mockState; },
      addEventListener: (_: string, f: (s: string) => void) => { turn = f; },
    },
  }));
  jest.doMock('react-native-sound', () => ({ __esModule: true, default: FakeSound }));
  jest.doMock('../src/sound/files', () => {
    const { SFX, MUSIC } = jest.requireActual('../src/sound/names');
    const { SPECIES_IDS } = jest.requireActual('../src/core/species');
    const table = (names: string[]) => Object.fromEntries(names.map(n => [n, () => n]));
    return {
      SFX_FILES: table(SFX),
      MUSIC_FILES: table(MUSIC),
      VOICE_FILES: Object.fromEntries(SPECIES_IDS.map((s: string) => [s, [1, 2, 3].map(f => () => `voice_${s}_${f}`)])),
    };
  });
  sound = require('../src/sound');
});
afterEach(() => jest.useRealTimers());

it('loads every effect ahead, and mixes with other audio', () => {
  sound.playMusic(null);
  sound.playSfx('press');
  run(1000);
  for (const n of sound.SFX) expect(live(n).length).toBeGreaterThan(0);
  expect(FakeSound.category).toEqual([['Ambient']]);
  expect(plays('press')).toHaveLength(1);
});

it('lets an effect overlap itself, on a bounded number of players', () => {
  sound.playSfx('press');
  run(1000);
  for (let i = 0; i < 8; i++) {
    sound.playSfx('hit');
    run(20);
  }
  expect(plays('hit')).toHaveLength(8);
  expect(live('hit')).toHaveLength(3);
});

it('never holds more audio tracks than Android gives, and keeps effects loaded', () => {
  sound.playSfx('press');
  run(1000);
  for (const n of sound.SFX) {
    sound.playSfx(n);
    run(800);
  }
  for (const s of ['fox', 'owl', 'mole'] as const) for (const f of [0, 1, 2] as const) {
    sound.playVoice(s, f);
    run(800);
  }
  expect(FakeSound.all.filter(s => !s.released && s.plays.length).length).toBeLessThanOrEqual(25);
  for (const n of sound.SFX) expect(live(n)).toHaveLength(1);
  expect(plays('voice_owl_3')).toHaveLength(1);
});

it('starts each pass of a theme one loop after the last, on the other player', () => {
  sound.playMusic('forest');
  run(1000);
  const loop = LOOPS.forest * 1000;
  run(loop * 3);
  const at = plays('forest');
  expect(at).toHaveLength(4);
  for (let i = 1; i < at.length; i++) expect(Math.abs(at[i] - at[i - 1] - loop)).toBeLessThan(2);
  expect(named('forest').map(s => s.plays.length)).toEqual([2, 2]);
});

it('crosses from one theme to the other and lets the first go', () => {
  sound.playMusic('forest');
  run(1000);
  expect(live('forest')[0].volume).toBeCloseTo(1);
  sound.playMusic('battle');
  run(300);
  expect(live('forest')[0].volume).toBeLessThan(1);
  expect(live('forest')[0].volume).toBeGreaterThan(0);
  expect(live('battle')[0].playing).toBe(true);
  run(1000);
  expect(live('forest')).toHaveLength(0);
  expect(live('battle')[0].volume).toBeCloseTo(1);
  sound.playMusic(null);
  run(1000);
  expect(live('battle')).toHaveLength(0);
});

it('stops in the background and goes on from the same place', () => {
  sound.playMusic('forest');
  run(1000);
  const [deck] = live('forest');
  run(9000);
  turn('inactive');
  expect(deck.playing).toBe(true);
  turn('background');
  expect(deck.playing).toBe(false);
  sound.playSfx('raid_alert');
  run(600_000);
  expect(plays('raid_alert')).toHaveLength(0);
  expect(plays('forest')).toHaveLength(1);
  deck.at = 10;
  const back = Date.now();
  turn('active');
  expect(deck.playing).toBe(true);
  run(LOOPS.forest * 1000);
  expect(plays('forest')[2] - back).toBeCloseTo((LOOPS.forest - 10) * 1000, -1);
});

it('is silent while muted, and remembers what should play', () => {
  sound.setMuted(true);
  expect(sound.isMuted()).toBe(true);
  sound.playMusic('battle');
  sound.playSfx('coins');
  run(1000);
  expect(plays('coins')).toHaveLength(0);
  expect(plays('battle')).toHaveLength(0);
  sound.setMuted(false);
  run(1000);
  expect(live('battle').some(s => s.playing && s.volume > 0.9)).toBe(true);
  sound.setMuted(true);
  expect(live('battle').some(s => s.playing || s.volume > 0)).toBe(false);
});

it('stays quiet about files that will not load and a module that is not there', () => {
  FakeSound.broken = true;
  expect(() => {
    sound.playMusic('forest');
    sound.playSfx('hit');
    sound.playVoice('fox', 2);
    run(2000);
    sound.playSfx('hit');
    sound.playMusic(null);
    run(2000);
  }).not.toThrow();

  jest.resetModules();
  jest.doMock('react-native-sound', () => { throw new Error('not linked'); });
  const bare: typeof Player = require('../src/sound');
  expect(() => {
    bare.playMusic('forest');
    bare.playSfx('hit');
    bare.setMuted(true);
  }).not.toThrow();
});
