import { Easing, interpolate, useCurrentFrame, useVideoConfig } from "remotion";

/** Everything here is in seconds. */

export const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
export const inOut = Easing.bezier(0.65, 0, 0.35, 1);
export const outExpo = Easing.bezier(0.16, 1, 0.3, 1);
export const easeIn = Easing.bezier(0.55, 0, 1, 0.45);
export const linear = (t: number) => t;

export const useS = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  return frame / fps;
};

/** 0 to 1 between `a` and `b`. */
export const k = (s: number, a: number, b: number, easing: (t: number) => number = inOut) =>
  interpolate(s, [a, b], [0, 1], { ...clamp, easing });

/** 0 to 1 from `at`, past the mark and back: a springy arrival. */
export const spring = (s: number, at: number, freq = 17, damp = 10) => {
  const t = s - at;
  return t <= 0 ? 0 : 1 - Math.exp(-damp * t) * Math.cos(freq * t);
};

/** Values at times, eased between. */
export const keys = (s: number, at: number[], v: number[], easing: (t: number) => number = inOut) =>
  interpolate(s, at, v, { ...clamp, easing });

/** Up and down once, over `len`. */
export const bump = (s: number, at: number, len = 0.35) => {
  const t = (s - at) / len;
  return t <= 0 || t >= 1 ? 0 : Math.sin(t * Math.PI);
};

/** A shake that dies away. */
export const quake = (s: number, at: number, amp: number, len = 0.45) => {
  const t = s - at;
  if (t < 0 || t > len) return [0, 0] as const;
  const a = amp * (1 - t / len) ** 2;
  return [a * Math.sin(t * 88), a * 0.7 * Math.cos(t * 71)] as const;
};

/** A flash: full at `at`, gone after `len`. */
export const flash = (s: number, at: number, len = 0.35, peak = 1) =>
  interpolate(s, [at - 0.05, at, at + len], [0, peak, 0], clamp);

/** Pressed for a moment around each tap. */
export const held = (s: number, ...taps: number[]) => taps.some((t) => s >= t - 0.03 && s < t + 0.13);

/** The last entry whose time has come. */
export const latest = <T,>(s: number, list: [number, T][]): T | undefined =>
  list.reduce<T | undefined>((last, [t, v]) => (s >= t ? v : last), undefined);
