import { useMemo } from 'react';
import {
  Easing, cancelAnimation, useSharedValue, withDelay, withSequence, withSpring, withTiming, type SharedValue,
} from 'react-native-reanimated';

/** The strings of one puppet. Everything that moves a fighter goes through here. */
export interface Rig {
  x: SharedValue<number>;
  y: SharedValue<number>;
  turn: SharedValue<number>;
  sx: SharedValue<number>;
  sy: SharedValue<number>;
  alpha: SharedValue<number>;
  /** 0 to 1: how much of `hue` covers it. */
  flash: SharedValue<number>;
  hue: SharedValue<[number, number, number]>;
  /** 0 idle, 1 attack, 2 hurt, and since when on the scene's clock. */
  pose: SharedValue<number>;
  since: SharedValue<number>;
}

export const useRig = (): Rig => {
  const x = useSharedValue(0);
  const y = useSharedValue(0);
  const turn = useSharedValue(0);
  const sx = useSharedValue(1);
  const sy = useSharedValue(1);
  const alpha = useSharedValue(1);
  const flash = useSharedValue(0);
  const hue = useSharedValue<[number, number, number]>([1, 1, 1]);
  const pose = useSharedValue(0);
  const since = useSharedValue(0);
  return useMemo(
    () => ({ x, y, turn, sx, sy, alpha, flash, hue, pose, since }),
    [x, y, turn, sx, sy, alpha, flash, hue, pose, since],
  );
};

const out = Easing.out(Easing.quad);
const ms = (duration: number, easing = out) => ({ duration, easing });

export const rgb = (hex: string): [number, number, number] =>
  [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255) as [number, number, number];

/** `dir` is 1 for the one on the left, who fights towards the right. */
export const moves = (r: Rig, dir: 1 | -1, w: number) => ({
  /** `step` is how far it goes, in points. */
  lunge(step: number) {
    r.pose.value = 1;
    r.since.value = -1;
    r.x.value = withSequence(withTiming(-dir * w * 0.08, ms(120)), withTiming(dir * step, ms(180, Easing.in(Easing.quad))), withDelay(90, withTiming(0, ms(300))));
    r.y.value = withSequence(withTiming(0, ms(110)), withTiming(-w * 0.07, ms(110)), withTiming(0, ms(90)));
    r.sx.value = withSequence(withTiming(0.9, ms(110)), withTiming(1.12, ms(180)), withSpring(1));
  },
  cast(hex: string, step: number) {
    r.pose.value = 1;
    r.since.value = -1;
    r.hue.value = rgb(hex);
    r.flash.value = withSequence(withTiming(0.55, ms(180)), withTiming(0, ms(260)));
    r.x.value = withSequence(withTiming(-dir * w * 0.06, ms(160)), withTiming(dir * step * 0.6, ms(130)), withDelay(60, withTiming(0, ms(280))));
  },
  cheer(hex: string) {
    r.hue.value = rgb(hex);
    r.flash.value = withSequence(withTiming(0.6, ms(200)), withTiming(0, ms(360)));
    r.y.value = withSequence(withTiming(-w * 0.06, ms(170)), withTiming(0, ms(150, Easing.in(Easing.quad))));
    r.sy.value = withSequence(withTiming(1.12, ms(170)), withTiming(0.9, ms(150)), withSpring(1));
  },
  hurt(hard: boolean) {
    const k = hard ? 1.5 : 1;
    r.pose.value = 2;
    r.since.value = -1;
    r.hue.value = [1, 1, 1];
    r.flash.value = withSequence(withTiming(0.95, ms(30)), withTiming(0.2, ms(90)), withTiming(0.7, ms(40)), withTiming(0, ms(160)));
    r.x.value = withSequence(withTiming(-dir * w * 0.05 * k, ms(60)), withTiming(dir * w * 0.02 * k, ms(70)), withTiming(-dir * w * 0.02, ms(60)), withTiming(0, ms(110)));
    r.sy.value = withSequence(withTiming(0.86, ms(60)), withSpring(1, { damping: 7, stiffness: 260 }));
  },
  dodge() {
    r.x.value = withSequence(withTiming(-dir * w * 0.13, ms(130)), withDelay(140, withTiming(0, ms(200))));
    r.turn.value = withSequence(withTiming(-dir * 0.12, ms(130)), withDelay(140, withTiming(0, ms(200))));
  },
  tint(hex: string) {
    r.hue.value = rgb(hex);
    r.flash.value = withSequence(withTiming(0.7, ms(120)), withTiming(0.25, ms(130)), withTiming(0.6, ms(110)), withTiming(0, ms(200)));
  },
  shiver() {
    const j = w * 0.016;
    r.x.value = withSequence(...[1, -1, 1, -1, 1, -1, 0].map(k => withTiming(k * j, ms(65))));
  },
  faint() {
    r.pose.value = 2;
    r.since.value = -2;
    r.turn.value = withTiming(-dir * 1.35, { duration: 520, easing: Easing.in(Easing.quad) });
    r.y.value = withSequence(withTiming(-w * 0.03, ms(150)), withTiming(w * 0.03, ms(370, Easing.in(Easing.quad))));
    r.alpha.value = withDelay(480, withTiming(0, ms(300)));
  },
  leave() {
    r.x.value = withTiming(-dir * w * 0.7, ms(240, Easing.in(Easing.quad)));
  },
  enter(wait = 0) {
    [r.turn, r.y, r.flash].forEach(v => {
      cancelAnimation(v);
      v.value = 0;
    });
    r.pose.value = 0;
    r.alpha.value = 1;
    r.sx.value = 1;
    r.sy.value = 1;
    r.x.value = -dir * w * 0.7;
    r.x.value = withDelay(wait, withSpring(0, { damping: 13, stiffness: 130, mass: 0.8 }));
  },
  /** Drawn into the snare. */
  swallow(toY: number) {
    r.hue.value = [1, 0.96, 0.75];
    r.flash.value = withTiming(1, ms(120));
    r.sx.value = withTiming(0.05, ms(260, Easing.in(Easing.quad)));
    r.sy.value = withTiming(0.05, ms(260, Easing.in(Easing.quad)));
    r.y.value = withTiming(toY, ms(260));
    r.alpha.value = withDelay(230, withTiming(0, ms(40)));
  },
  burstOut() {
    r.alpha.value = 1;
    r.y.value = withSpring(0, { damping: 9, stiffness: 180 });
    r.sx.value = withSpring(1, { damping: 8, stiffness: 200 });
    r.sy.value = withSpring(1, { damping: 8, stiffness: 200 });
    r.flash.value = withTiming(0, ms(320));
  },
});

export type Moves = ReturnType<typeof moves>;
