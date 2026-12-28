import type { SkImage } from '@shopify/react-native-skia';
import { bake, fill, glow, svg } from './bake';

/** Small textures every scene shares. */

const once = (make: () => SkImage | null) => {
  let img: SkImage | null | undefined;
  return () => (img === undefined ? (img = make()) : img);
};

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
