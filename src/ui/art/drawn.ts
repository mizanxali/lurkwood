import { type SkCanvas, type SkImage } from '@shopify/react-native-skia';
import { Rng } from '../../core/rng';
import { C } from '../theme';
import { bake, fill, glow, oval, shade, svg } from './bake';

/** Stand-in scenery and the small textures every scene shares. */

const once = (make: () => SkImage | null) => {
  let img: SkImage | null | undefined;
  return () => (img === undefined ? (img = make()) : img);
};

const tree = (c: SkCanvas, x: number, base: number, w: number, h: number, dark: string, light: string) => {
  const p = shade(base - h, base, [light, dark]);
  c.drawPath(svg(`M${x - w * 0.09} ${base} L${x - w * 0.05} ${base - h * 0.5} L${x + w * 0.05} ${base - h * 0.5} L${x + w * 0.09} ${base} Z`), fill(dark));
  for (const [dx, dy, r] of [[-0.3, 0.52, 0.3], [0.3, 0.54, 0.3], [0, 0.42, 0.36], [-0.16, 0.7, 0.3], [0.18, 0.72, 0.29], [0, 0.86, 0.24]]) {
    oval(c, x + dx * w, base - dy * h, r * w, r * w * 0.86, p);
  }
};

/** 0 is the sky, 1 far trees, 2 the clearing, 3 the leaves in front. */
export const drawnForest = (layer: 0 | 1 | 2 | 3, w: number, h: number): SkImage | null =>
  bake(w, h, c => {
    const rng = new Rng(`trees-${layer}`);
    if (layer === 0) {
      c.drawPaint(shade(0, h, ['#17342a', '#2c6350', '#7fb26a', '#c8dd7a'], [0, 0.3, 0.55, 0.75]));
      c.drawPaint(glow(w * 0.55, h * 0.4, h * 0.5, ['rgba(255,236,160,0.75)', 'rgba(255,236,160,0)']));
      for (let x = 0; x < w; x += 42) tree(c, x + rng.int(20), h * 0.6, 90 + rng.int(40), 200 + rng.int(120), '#4d8a5a', '#7db870');
    } else if (layer === 1) {
      for (let x = -20; x < w; x += 104) tree(c, x + rng.int(50), h * 0.63, 170 + rng.int(60), 350 + rng.int(130), '#1f4f3a', '#3f7a4a');
      c.drawRect({ x: 0, y: h * 0.61, width: w, height: h }, shade(h * 0.61, h * 0.75, ['#4f8f4c', '#3f7a4a']));
    } else if (layer === 2) {
      c.drawPath(svg(`M0 ${h * 0.6} C${w * 0.25} ${h * 0.54} ${w * 0.7} ${h * 0.6} ${w} ${h * 0.56} V${h} H0 Z`), shade(h * 0.56, h, ['#9ccb5e', '#5d9a45', '#23513d'], [0, 0.45, 1]));
      for (let i = 0; i < 90; i++) {
        const y = h * 0.62 + rng.int(Math.floor(h * 0.34));
        const x = rng.int(w);
        c.drawPath(svg(`M${x} ${y} q2 -10 -3 -14 q8 5 6 14 q4 -8 9 -10 q-2 6 -5 10 Z`), fill('#2f6e3b', 0.5));
      }
    } else {
      for (let x = -40; x < w + 60; x += 88) {
        const y = h + 6 + rng.int(20);
        for (const a of [-60, -30, 0, 30, 60]) {
          c.save();
          c.translate(x, y);
          c.rotate(a, 0, 0);
          c.drawPath(svg('M0 0 C-26 -50 -14 -100 0 -128 C14 -100 26 -50 0 0 Z'), shade(-128, 0, ['#2f6e3b', C.night]));
          c.restore();
        }
      }
    }
  });

export const drawnArena = (w: number, h: number): SkImage | null =>
  bake(w, h, c => {
    const rng = new Rng('arena');
    c.drawPaint(shade(0, h, ['#143029', '#2f6a55', '#8fbf6c', '#d9e58c'], [0, 0.25, 0.48, 0.62]));
    c.drawPaint(glow(w * 0.5, h * 0.36, h * 0.42, ['rgba(255,240,170,0.8)', 'rgba(255,240,170,0)']));
    for (let x = -10; x < w; x += 46) tree(c, x + rng.int(16), h * 0.56, 92 + rng.int(40), 220 + rng.int(90), '#3c7a52', '#6fae68');
    for (const x of [-10, w * 0.14, w * 0.9, w + 14]) tree(c, x, h * 0.62, 190, 470, '#173c2d', '#2f6a48');
    c.drawPath(svg(`M0 ${h * 0.57} C${w * 0.3} ${h * 0.53} ${w * 0.7} ${h * 0.53} ${w} ${h * 0.57} V${h} H0 Z`), shade(h * 0.54, h, ['#a9d465', '#5d9a45', '#1f4a38'], [0, 0.35, 1]));
  });

/** A soft white blob. Tinted by the atlas that draws it. */
export const dot = once(() => bake(64, 64, c => {
  c.drawPaint(glow(32, 32, 32, ['rgba(255,255,255,1)', 'rgba(255,255,255,0.55)', 'rgba(255,255,255,0)']));
}));

/**
 * One row of 64 px cells, white where they take a tint:
 * 0 soft dot, 1 spark, 2 leaf, 3 drop, 4 stone, 5 star, 6 feather, 7 ring.
 */
export const BITS = once(() => bake(512, 64, c => {
  const w = fill('#ffffff');
  const dim = fill('#d8d8d8');
  const at = (i: number, f: () => void) => {
    c.save();
    c.translate(i * 64 + 32, 32);
    f();
    c.restore();
  };
  at(0, () => c.drawRect({ x: -32, y: -32, width: 64, height: 64 }, glow(0, 0, 31, ['rgba(255,255,255,1)', 'rgba(255,255,255,0.45)', 'rgba(255,255,255,0)'])));
  at(1, () => c.drawPath(svg('M4 -30 L-14 4 L-2 4 L-6 30 L16 -6 L3 -6 Z'), w));
  at(2, () => {
    c.drawPath(svg('M-24 16 C-24 -14 0 -26 26 -20 C24 8 4 24 -24 16 Z'), w);
    c.drawPath(svg('M-24 16 C-8 8 8 -4 26 -20 C24 8 4 24 -24 16 Z'), dim);
  });
  at(3, () => c.drawPath(svg('M0 -26 C10 -8 18 2 18 10 A18 18 0 0 1 -18 10 C-18 2 -10 -8 0 -26 Z'), w));
  at(4, () => {
    c.drawPath(svg('M-22 8 L-14 -16 L8 -22 L24 -4 L16 18 L-10 22 Z'), w);
    c.drawPath(svg('M-22 8 L-2 2 L24 -4 L16 18 L-10 22 Z'), dim);
  });
  at(5, () => c.drawPath(svg('M0 -28 L7 -7 L28 0 L7 7 L0 28 L-7 7 L-28 0 L-7 -7 Z'), w));
  at(6, () => c.drawPath(svg('M-26 6 C-10 -16 14 -18 28 -8 C10 -8 4 0 -4 8 C-12 14 -20 12 -26 6 Z'), w));
  at(7, () => {
    c.drawPath(svg('M0 -28 A28 28 0 1 0 .01 -28 Z M0 -20 A20 20 0 1 1 -.01 -20 Z'), w);
  });
}));
