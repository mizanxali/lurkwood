import { AppState, Image, Platform } from 'react-native';
import type NativeSound from 'react-native-sound';
import type { SpeciesId } from '../core/species';
import { MUSIC_FILES, SFX_FILES, VOICE_FILES } from './files';
import LOOPS from './loops.json';
import { SFX, type MusicName, type SfxName } from './names';

export { sfxFor } from './sfxFor';
export { SFX, MUSIC, type SfxName, type MusicName } from './names';

/**
 * Everything the game plays. Sound is decoration: nothing here throws, and
 * without the native module (as under Jest) every call does nothing.
 */

/** Copies of one effect that may sound at once. */
const OVERLAP = 3;
/**
 * Android keeps an audio track for every player that has ever played, and
 * gives one app about 40. Past this many the longest unused one is let go.
 */
const TRACKS = 24;
/** An effect that took longer than this to load is too late to play. */
const LATE = 350;
const FADE_IN = 350;
const FADE_OUT = 800;
const FADE_STEP = 40;

type Lib = typeof NativeSound;

let lib: Lib | null = null;
let booted = false;
let muted = false;
let away = false;

const safely = (f: () => void): void => {
  try {
    f();
  } catch (e) {
    if (__DEV__ && lib) console.warn('sound', e);
  }
};

// One loaded file --------------------------------------------------------------

interface Clip {
  sound: NativeSound | null;
  ready: boolean;
  /** Let go before it had loaded: release it when it has. */
  dropped: boolean;
  /** It holds an audio track. */
  played: boolean;
  startedAt: number;
}

const open = (asset: () => number, done?: (clip: Clip, ok: boolean) => void): Clip => {
  const clip: Clip = { sound: null, ready: false, dropped: false, played: false, startedAt: 0 };
  const uri = Image.resolveAssetSource(asset())?.uri;
  if (!uri) throw new Error('no such sound');
  // The library takes a path, not a `require`, and needs the empty base path:
  // with the callback in second place it would become part of the file name.
  clip.sound = new lib!(uri, '', error => safely(() => {
    if (!error) clip.ready = true;
    if (clip.dropped) clip.sound?.release();
    else done?.(clip, !error);
  }));
  return clip;
};

const drop = (clip: Clip): void => {
  clip.dropped = true;
  if (clip.ready) clip.sound?.release();
  clip.ready = false;
};

// Effects and voices -------------------------------------------------------------

interface Pool {
  asset: () => number;
  /** Effects stay loaded; voices are loaded when first heard. */
  keep: boolean;
  clips: Clip[];
}

const pools = new Map<string, Pool>();

const poolOf = (key: string, asset: () => number, keep: boolean): Pool => {
  let pool = pools.get(key);
  if (!pool) {
    pool = { asset, keep, clips: [] };
    pools.set(key, pool);
  }
  return pool;
};

/** By the clock, since the library loses the end of a sound that was interrupted. */
const sounding = (c: Clip): boolean =>
  c.played && Date.now() < c.startedAt + (c.sound?.getDuration() ?? 0) * 1000 + 150;

const load = (pool: Pool, done?: (clip: Clip) => void): void => {
  pool.clips.push(open(pool.asset, (clip, ok) => {
    if (!ok) pool.clips = pool.clips.filter(c => c !== clip);
    done?.(clip);
  }));
};

const start = (clip: Clip): void => {
  if (muted || away || !clip.ready || !clip.sound) return;
  if (sounding(clip)) clip.sound.stop();
  clip.played = true;
  clip.startedAt = Date.now();
  clip.sound.setVolume(1);
  clip.sound.play();
};

const freeTracks = (): void => {
  const held = [...pools.values()]
    .flatMap(pool => pool.clips.filter(c => c.played).map(clip => ({ pool, clip })))
    .sort((a, b) => a.clip.startedAt - b.clip.startedAt);
  let extra = held.length - TRACKS;
  for (const { pool, clip } of held) {
    if (extra <= 0) return;
    if (sounding(clip)) continue;
    pool.clips = pool.clips.filter(c => c !== clip);
    drop(clip);
    if (pool.keep && !pool.clips.length) load(pool);
    extra--;
  }
};

const fire = (pool: Pool): void => {
  if (muted || away) return;
  const idle = pool.clips.find(c => c.ready && !sounding(c));
  if (idle) start(idle);
  else if (pool.clips.length < OVERLAP) {
    const asked = Date.now();
    load(pool, clip => {
      if (Date.now() - asked < LATE) start(clip);
    });
  } else {
    const ready = pool.clips.filter(c => c.ready);
    if (ready.length) start(ready.reduce((a, b) => (a.startedAt <= b.startedAt ? a : b)));
  }
  freeTracks();
};

/** One after another, so that starting the app does not stall on 35 files. */
const preload = (i = 0): void => {
  if (i >= SFX.length) return;
  const name = SFX[i];
  const pool = poolOf(name, SFX_FILES[name], true);
  if (pool.clips.length) preload(i + 1);
  else load(pool, () => preload(i + 1));
};

// Music ----------------------------------------------------------------------------

/**
 * A theme on two players. Its file is one pass plus the notes still ringing
 * after it, and the players take turns: each starts exactly one pass after the
 * other, under the other's last notes. The library's own loop will not do: on
 * Android it seeks and refills at the end of the file, which is heard as a hole.
 */
interface Theme {
  name: MusicName;
  decks: Clip[];
  turn: 0 | 1;
  playing: boolean;
  /** When the current pass began, by the clock. */
  since: number;
  timer: ReturnType<typeof setTimeout> | null;
  volume: number;
  fade: { from: number; to: number; at: number; ms: number } | null;
  leaving: boolean;
}

let wanted: MusicName | null = null;
let theme: Theme | null = null;
const themes = new Set<Theme>();
let fader: ReturnType<typeof setInterval> | null = null;

const setVolume = (t: Theme, volume: number): void => {
  t.volume = volume;
  // A sine rather than a line keeps the loudness level while two themes cross.
  for (const d of t.decks) if (d.ready) d.sound?.setVolume(Math.sin((volume * Math.PI) / 2));
};

const endTheme = (t: Theme): void => {
  if (t.timer) clearTimeout(t.timer);
  t.decks.forEach(drop);
  themes.delete(t);
  if (theme === t) theme = null;
};

const stepFades = (): void => {
  let busy = false;
  for (const t of [...themes]) {
    if (!t.fade) continue;
    const { from, to, at, ms } = t.fade;
    const u = Math.min(1, (Date.now() - at) / ms);
    setVolume(t, from + (to - from) * u);
    if (u < 1) busy = true;
    else {
      t.fade = null;
      if (t.leaving) endTheme(t);
    }
  }
  if (!busy && fader) {
    clearInterval(fader);
    fader = null;
  }
};

const fadeTo = (t: Theme, to: number, ms: number): void => {
  t.fade = { from: t.volume, to, at: Date.now(), ms };
  if (!fader) fader = setInterval(() => safely(stepFades), FADE_STEP);
};

const nextPass = (t: Theme): void => {
  if (t.timer) clearTimeout(t.timer);
  const left = LOOPS[t.name] * 1000 - (Date.now() - t.since);
  t.timer = setTimeout(() => safely(() => {
    const other = t.decks[t.turn === 0 ? 1 : 0];
    if (!t.playing) return;
    if (other.ready) t.turn = t.turn === 0 ? 1 : 0;
    const deck = t.decks[t.turn];
    // The second player failed to load: go round on the first.
    if (!other.ready) deck.sound?.stop();
    deck.played = true;
    deck.sound?.play();
    t.since = Date.now();
    nextPass(t);
  }), Math.max(0, left));
};

const run = (t: Theme): void => {
  const deck = t.decks[t.turn];
  if (!deck.ready || !deck.sound) return;
  const fresh = !deck.played;
  deck.played = true;
  t.playing = true;
  setVolume(t, t.volume);
  deck.sound.play();
  if (fresh) {
    t.since = Date.now();
    nextPass(t);
    return;
  }
  // Paused by us or by a phone call: only the player knows where it stands.
  deck.sound.getCurrentTime(at => safely(() => {
    if (!t.playing || at < 0) return;
    t.since = Date.now() - at * 1000;
    nextPass(t);
  }));
};

const pause = (t: Theme): void => {
  t.playing = false;
  if (t.timer) clearTimeout(t.timer);
  t.timer = null;
  t.decks[t.turn].sound?.pause();
  t.decks[t.turn === 0 ? 1 : 0].sound?.stop();
};

const begin = (name: MusicName): void => {
  const t: Theme = {
    name, decks: [], turn: 0, playing: false, since: 0, timer: null, volume: 0, fade: null, leaving: false,
  };
  theme = t;
  themes.add(t);
  t.decks.push(open(MUSIC_FILES[name], (_, ok) => {
    if (!ok) endTheme(t);
    else if (!muted && !away && !t.leaving) {
      run(t);
      fadeTo(t, 1, FADE_IN);
    }
  }));
  t.decks.push(open(MUSIC_FILES[name], () => setVolume(t, t.volume)));
};

/** Brings what plays in line with what was asked for, muted or not, here or away. */
const settle = (): void => {
  if (muted || away) {
    for (const t of [...themes]) {
      if (t.leaving) endTheme(t);
      else pause(t);
    }
    return;
  }
  if (theme && theme.name !== wanted) {
    theme.leaving = true;
    fadeTo(theme, 0, FADE_OUT);
    theme = null;
  }
  if (!wanted) return;
  if (!theme) begin(wanted);
  else {
    run(theme);
    if (theme.volume < 1) fadeTo(theme, 1, FADE_IN);
  }
};

// Start -------------------------------------------------------------------------------

const boot = (): boolean => {
  if (booted) return lib !== null;
  booted = true;
  safely(() => {
    // Required here because the module throws on import where it is not linked.
    const Sound = require('react-native-sound').default as Lib;
    if (Platform.OS === 'ios') {
      // Ambient mixes with other audio and obeys the silent switch by itself.
      // Asking for "mix with others" as well makes iOS refuse the category.
      Sound.setCategory('Ambient');
    } else {
      // On Android the library plays "Ambient" at the notification volume.
      Sound.setCategory('Playback', true);
    }
    lib = Sound;
    away = AppState.currentState === 'background';
    AppState.addEventListener('change', state => safely(() => {
      // Not on `inactive`: that is only the control centre or a system alert.
      if (state === 'inactive') return;
      away = state === 'background';
      settle();
    }));
    preload();
  });
  return lib !== null;
};

// What the game calls -------------------------------------------------------------------

export const playSfx = (name: SfxName): void => safely(() => {
  if (boot()) fire(poolOf(name, SFX_FILES[name], true));
});

/** `form` counts from 0, as `formOf` does. */
export const playVoice = (species: SpeciesId, form: 0 | 1 | 2): void => safely(() => {
  if (boot()) fire(poolOf(`voice_${species}_${form + 1}`, VOICE_FILES[species][form], false));
});

/** Asking for the theme that already plays leaves it alone. */
export const playMusic = (name: MusicName | null): void => safely(() => {
  if (wanted === name && (theme || !name)) return;
  wanted = name;
  if (boot()) settle();
});

/** The caller remembers the choice between runs of the app. */
export const setMuted = (on: boolean): void => safely(() => {
  if (muted === on) return;
  muted = on;
  if (!boot()) return;
  if (on) {
    // Volume as well as stop: on iOS the library plays its last sound again
    // when headphones come or go.
    for (const pool of pools.values()) {
      for (const c of pool.clips) if (c.played && c.ready) c.sound?.setVolume(0).stop();
    }
    for (const t of themes) setVolume(t, 0);
  }
  settle();
});

export const isMuted = (): boolean => muted;
