import { useClock } from '@shopify/react-native-skia';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Easing, useReducedMotion, useSharedValue, withDelay, withSequence, withTiming } from 'react-native-reanimated';
import { scheduleOnUI } from 'react-native-worklets';
import type { BattleEvent, BattleState, Side } from '../../core/battle';
import type { Element } from '../../core/elements';
import { formOf, nameOf, type Creature } from '../../core/creature';
import { playSfx, playVoice, sfxFor } from '../../sound';
import type { LiveBattle } from '../../state/types';
import {
  applyEvent, beatsOf, lengthOf, shownOf, SNARE_FLY, SNARE_SHAKE, type Beat, type Shown,
} from '../logic/timeline';
import { stepOf } from '../logic/step';
import { spotsOf, useSnare, type Bolt, type Burst } from '../scene/BattleCanvas';
import { moves, rgb, useRig } from '../scene/rig';
import { C, ELEMENT } from '../theme';

export interface Pop {
  id: number;
  side: 'me' | 'foe';
  text: string;
  color: string;
  size: number;
  /** Stacks words above the number they belong to. */
  lift: number;
}

const CELL: Record<Element, number> = { fire: 0, water: 3, nature: 2, earth: 4, wind: 6, lightning: 1 };
const STAT = { attack: 'Attack', defense: 'Defense', speed: 'Speed', accuracy: 'Aim' };

const speak = (c: Creature) => playVoice(c.species, formOf(c.level));

const REST: Burst = { at: -9999, x: 0, y: 0, cell: 0, power: 0, fall: 0, a: [1, 1, 1], b: [1, 1, 1] };

/**
 * Plays rounds on the canvas, one after another. `shown` is what the plaques
 * say meanwhile; it catches up with the real state beat by beat.
 */
export const useDirector = (battle: LiveBattle, w: number, h: number) => {
  const clock = useClock();
  const calm = useReducedMotion();
  const myRig = useRig();
  const foeRig = useRig();
  const snare = useSnare();
  const shake = useSharedValue(0);
  const white = useSharedValue(0);
  const b0 = useSharedValue<Burst>(REST);
  const b1 = useSharedValue<Burst>(REST);
  const b2 = useSharedValue<Burst>(REST);
  const bursts = useMemo(() => [b0, b1, b2], [b0, b1, b2]);
  const bolt = useSharedValue<Bolt>({ at: -9999, ms: 1, x0: 0, y0: 0, x1: 0, y1: 0, arc: 0, cell: 0, a: [1, 1, 1], b: [1, 1, 1] });

  const [shown, setShown] = useState<Shown>(() => shownOf(battle.state));
  const [playing, setPlaying] = useState(false);
  const [taken, setTaken] = useState(battle.seq);
  const [line, setLine] = useState('');
  const [pops, setPops] = useState<Pop[]>([]);

  const last = useRef<{ seq: number; events: readonly BattleEvent[]; state: BattleState }>({
    seq: battle.seq, events: battle.events, state: battle.state,
  });
  const timers = useRef(new Set<ReturnType<typeof setTimeout>>());
  const busyUntil = useRef(0);
  const popId = useRef(0);
  const slot = useRef(0);

  const spots = useMemo(() => spotsOf(w, h), [w, h]);
  const mine = battle.mySide;

  const after = useCallback((ms: number, f: () => void) => {
    const t = setTimeout(() => {
      timers.current.delete(t);
      f();
    }, ms);
    timers.current.add(t);
  }, []);

  const pop = useCallback((side: 'me' | 'foe', text: string, color: string, size = 34, lift = 0) => {
    const id = ++popId.current;
    setPops(p => [...p, { id, side, text, color, size, lift }]);
    after(1100, () => setPops(p => p.filter(x => x.id !== id)));
  }, [after]);

  const burst = useCallback((x: number, y: number, p: Partial<Omit<Burst, 'at' | 'x' | 'y'>>) => {
    const target = bursts[slot.current++ % bursts.length];
    const next = { ...REST, power: w * 0.24, fall: w * 0.12, ...p, x, y };
    scheduleOnUI(() => {
      'worklet';
      target.value = { ...next, at: clock.value };
    });
  }, [bursts, clock, w]);

  const quake = useCallback((by: number) => {
    if (calm) return;
    shake.value = withSequence(withTiming(by, { duration: 30 }), withTiming(0, { duration: 330, easing: Easing.out(Easing.quad) }));
  }, [calm, shake]);

  const play = useCallback((beat: Beat, before: BattleState) => {
    const { e, element, active } = beat;
    const who = (s: Side): 'me' | 'foe' => (s === mine ? 'me' : 'foe');
    const kit = {
      me: { m: moves(myRig, 1, w), at: spots.me },
      foe: { m: moves(foeRig, -1, w), at: spots.foe },
    };
    const mid = (s: 'me' | 'foe') => ({ x: kit[s].at.x, y: kit[s].at.y - kit[s].at.size * 0.36 });
    const apply = () => setShown(s => applyEvent(s, e));
    const out = (side: Side) => before.teams[side][active[side]].c;

    const sound = sfxFor(e, element, mine);
    if (sound) playSfx(sound);
    // A critical hit rings over the blow itself.
    if (e.t === 'damage' && e.crit) playSfx(element ? `hit_${element}` : 'hit');

    switch (e.t) {
      case 'skill': {
        const me = who(e.side);
        const foe = me === 'me' ? 'foe' : 'me';
        setLine(`${nameOf(out(e.side))} used ${e.name}!`);
        const step = w * stepOf(
          out(e.side), out(e.side === 0 ? 1 : 0),
          (spots.foe.x - spots.me.x) / w, kit[me].at.size / w, kit[foe].at.size / w,
        );
        if (e.kind === 'physical') kit[me].m.lunge(step);
        else if (e.kind === 'elemental' && element) {
          const t = ELEMENT[element];
          kit[me].m.cast(t.light, step);
          const [a, z] = [mid(me), mid(foe)];
          const shot = {
            ms: 400, x0: a.x, y0: a.y, x1: z.x, y1: z.y, arc: w * (element === 'earth' ? 0.3 : 0.1),
            cell: CELL[element], a: rgb(t.main), b: rgb(t.light),
          };
          after(150, () => scheduleOnUI(() => {
            'worklet';
            bolt.value = { ...shot, at: clock.value };
          }));
        } else {
          kit[me].m.cheer(element ? ELEMENT[element].light : C.glow);
          const p = mid(me);
          burst(p.x, p.y, { cell: 5, fall: -w * 0.2, a: rgb(element ? ELEMENT[element].light : C.glow), b: [1, 1, 1] });
        }
        break;
      }
      case 'damage': {
        const s = who(e.side);
        const p = mid(s);
        const hard = e.crit || e.matchup > 100;
        kit[s].m.hurt(hard);
        const t = element ? ELEMENT[element] : null;
        burst(p.x, p.y, {
          cell: element ? CELL[element] : 5, power: w * (hard ? 0.34 : 0.22),
          a: rgb(t?.main ?? '#fff1c0'), b: rgb(t?.light ?? '#ffffff'),
        });
        quake(hard ? 11 : 5);
        pop(s, `${e.amount}`, e.crit ? '#ffb545' : C.cream, e.crit ? 52 : 42);
        if (e.crit) pop(s, 'Crit!', '#ffd36b', 26, 1);
        else if (e.matchup > 100) pop(s, 'Super!', '#ffd36b', 28, 1);
        else if (e.matchup < 100) pop(s, 'Weak...', '#b9d6e8', 24, 1);
        apply();
        break;
      }
      case 'miss': {
        const s = who(e.side) === 'me' ? 'foe' : 'me';
        kit[s].m.dodge();
        pop(s, 'Missed!', '#b9d6e8', 30);
        break;
      }
      case 'heal': {
        const s = who(e.side);
        const p = mid(s);
        kit[s].m.tint('#c9f08a');
        burst(p.x, p.y, { cell: 5, fall: -w * 0.3, a: rgb('#a9e56a'), b: rgb('#ffffff') });
        pop(s, `+${e.amount}`, '#c9f08a', 40);
        apply();
        break;
      }
      case 'stage': {
        const s = who(e.side);
        kit[s].m.tint(e.by > 0 ? '#ffd36b' : '#5b6fa8');
        pop(s, `${STAT[e.stat]} ${e.by > 0 ? 'up' : 'down'}`, e.by > 0 ? '#ffd36b' : '#b9c4ee', 24);
        break;
      }
      case 'burned': {
        const s = who(e.side);
        const p = mid(s);
        kit[s].m.tint('#ff7a2f');
        burst(p.x, p.y, { cell: 0, fall: -w * 0.24, a: rgb('#ff7a2f'), b: rgb('#ffb545') });
        pop(s, 'Burning!', '#ff9a4a', 26);
        apply();
        break;
      }
      case 'burn-tick': {
        const s = who(e.side);
        const p = mid(s);
        kit[s].m.tint('#ff7a2f');
        burst(p.x, p.y, { cell: 0, power: w * 0.14, fall: -w * 0.2, a: rgb('#ff7a2f'), b: rgb('#ffb545') });
        pop(s, `${e.amount}`, '#ff9a4a', 34);
        setLine('The burn stings');
        apply();
        break;
      }
      case 'stunned': {
        const s = who(e.side);
        const p = mid(s);
        kit[s].m.shiver();
        burst(p.x, p.y - w * 0.1, { cell: 5, power: w * 0.16, fall: 0, a: rgb('#ffe14d'), b: rgb('#ffffff') });
        pop(s, 'Stunned!', '#ffe14d', 26);
        apply();
        break;
      }
      case 'stun-skip': {
        const s = who(e.side);
        kit[s].m.shiver();
        setLine(`${nameOf(out(e.side))} is seeing stars`);
        apply();
        break;
      }
      case 'faint':
        kit[who(e.side)].m.faint();
        setLine(`${nameOf(before.teams[e.side][e.index].c)} fainted`);
        break;
      case 'swap': {
        const s = who(e.side);
        kit[s].m.leave();
        after(260, () => {
          apply();
          setLine(`${s === 'me' ? 'Go' : 'Here comes'}, ${nameOf(before.teams[e.side][e.index].c)}!`.replace('comes,', 'comes'));
          kit[s].m.enter(60);
          speak(before.teams[e.side][e.index].c);
        });
        break;
      }
      case 'snare': {
        // Only the first team can throw, whichever side of the screen it is on.
        const from = who(0);
        const to = who(1);
        const a = mid(from);
        const z = mid(to);
        const ground = kit[to].at.y - w * 0.07;
        const quad = Easing.inOut(Easing.quad);
        setLine(from === 'me' ? 'Snare away!' : `${battle.foeAlias} throws a snare!`);
        snare.shut.value = 0;
        snare.scale.value = 0.5;
        snare.x.value = a.x;
        snare.y.value = a.y;
        snare.turn.value = 0;
        const fly = SNARE_FLY - 200;
        snare.x.value = withTiming(z.x, { duration: fly, easing: Easing.linear });
        snare.y.value = withSequence(
          withTiming(Math.min(a.y, z.y) - w * 0.34, { duration: fly / 2, easing: Easing.out(Easing.quad) }),
          withTiming(z.y, { duration: fly / 2, easing: Easing.in(Easing.quad) }),
        );
        snare.turn.value = withTiming(from === 'me' ? 12.56 : -12.56, { duration: fly });
        snare.scale.value = withTiming(1.25, { duration: fly });
        after(fly, () => {
          kit[to].m.swallow(-kit[to].at.size * 0.3);
          burst(z.x, z.y, { cell: 5, power: w * 0.26, fall: 0, a: rgb('#fff1c0'), b: rgb('#c9e265') });
        });
        after(fly + 240, () => {
          snare.shut.value = 1;
          snare.turn.value = 0;
          snare.scale.value = withSequence(withTiming(0.85, { duration: 90 }), withTiming(1, { duration: 120 }));
          snare.y.value = withSequence(
            withTiming(ground, { duration: 170, easing: Easing.in(Easing.quad) }),
            withTiming(ground - w * 0.03, { duration: 90 }), withTiming(ground, { duration: 90 }),
          );
        });
        for (let i = 0; i < e.shakes; i++) {
          after(SNARE_FLY + 160 + i * SNARE_SHAKE, () => {
            setLine(['It is wriggling...', 'Still wriggling...', 'Almost...'][i]);
            playSfx('snare_shake');
            const k = 0.3 + i * 0.05;
            snare.turn.value = withSequence(
              ...[1, -1, 0.7, -0.4, 0].map(j => withTiming(j * k, { duration: 80, easing: quad })),
            );
            quake(2);
          });
        }
        after(SNARE_FLY + e.shakes * SNARE_SHAKE + 180, () => {
          playSfx(e.caught ? 'snare_catch' : 'snare_break');
          if (e.caught) {
            setLine('Caught!');
            pop(to, 'Caught!', '#ffd36b', 46, 1);
            burst(z.x, ground, { cell: 5, power: w * 0.42, fall: w * 0.1, a: rgb('#ffd36b'), b: rgb('#ffffff') });
            burst(z.x, ground, { cell: 2, power: w * 0.3, fall: w * 0.3, a: rgb('#6fbf4a'), b: rgb('#c9e265') });
            snare.scale.value = withSequence(withTiming(1.3, { duration: 130 }), withTiming(1, { duration: 200 }));
            white.value = withSequence(withTiming(0.5, { duration: 50 }), withTiming(0, { duration: 320 }));
          } else {
            setLine(['It did not even notice', 'It shook free', 'So close!'][Math.min(2, e.shakes)]);
            pop(to, 'Broke free!', '#ff9a7a', 32, 1);
            burst(z.x, ground, { cell: 2, power: w * 0.36, fall: w * 0.24, a: rgb('#8a5a33'), b: rgb('#6fbf4a') });
            snare.x.value = -400;
            kit[to].m.burstOut();
            quake(8);
          }
        });
        break;
      }
      case 'end': break;
    }
  }, [after, battle.foeAlias, bolt, burst, clock, foeRig, mine, myRig, pop, quake, snare, spots, w, white]);

  // The two sides walk on.
  useEffect(() => {
    const started = last.current.state;
    if (started.ending) {
      if (started.ending === 'caught') {
        (mine === 0 ? foeRig : myRig).alpha.value = 0;
        const at = mine === 0 ? spots.foe : spots.me;
        snare.shut.value = 1;
        snare.x.value = at.x;
        snare.y.value = at.y - w * 0.07;
      }
      return;
    }
    moves(myRig, 1, w).enter(120);
    moves(foeRig, -1, w).enter(320);
    after(260, () => speak(started.teams[mine][started.active[mine]].c));
    after(760, () => speak(started.teams[mine === 0 ? 1 : 0][started.active[mine === 0 ? 1 : 0]].c));
    white.value = 0.9;
    white.value = withDelay(60, withTiming(0, { duration: 420 }));
    // Once per fight.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const was = last.current;
    if (battle.seq === was.seq && battle.state === was.state) return;
    // A state can move on without news of its own, as when a defence is settled
    // by the other phone. Then the old events must not play twice.
    const news = battle.seq !== was.seq && battle.events !== was.events && battle.events.length > 0;
    setTaken(battle.seq);
    last.current = { seq: battle.seq, events: battle.events, state: battle.state };
    const { state, events } = battle;
    if (!news) {
      after(Math.max(0, busyUntil.current - Date.now()), () => setShown(shownOf(state)));
      return;
    }
    const beats = beatsOf(events, was.state);
    const wait = Math.max(0, busyUntil.current - Date.now());
    const length = lengthOf(beats);
    busyUntil.current = Date.now() + wait + length;
    setPlaying(true);
    beats.forEach(b => after(wait + b.at, () => play(b, was.state)));
    after(wait + length, () => {
      setShown(shownOf(state));
      if (Date.now() >= busyUntil.current - 20) {
        setPlaying(false);
        setLine('');
      }
    });
  }, [battle, after, play]);

  useEffect(() => {
    const all = timers.current;
    return () => all.forEach(clearTimeout);
  }, []);

  // A round that has arrived but not begun counts as playing too. Otherwise the
  // result would show for one frame before the blow that led to it.
  const busy = playing || taken !== battle.seq;
  return { playing: busy, clock, myRig, foeRig, snare, shake, white, bursts, bolt, shown, line, setLine, pops, spots };
};
