import { Skia } from '@shopify/react-native-skia';
import { bake, fill, pen, shade, svg, uriOf } from './bake';
import { C } from '../theme';

/** Small signs the item art does not cover, drawn on a 24 grid in the same inked style. */

interface Part {
  d: string;
  top: string;
  bottom?: string;
  /** A line instead of a filled shape. */
  line?: number;
}

const GOLD = ['#ffe28a', '#ec9a26'] as const;
const PAPER = ['#fff6dc', '#dfc288'] as const;
const LEAF = ['#b4dd5f', '#4f9a3c'] as const;
const RED = ['#ff8a5c', '#cf3520'] as const;
const BLUE = ['#bdeaf6', '#3d92c4'] as const;
const VIOLET = ['#d9c2ff', '#7f58cf'] as const;

const one = (d: string, [top, bottom]: readonly [string, string]): Part => ({ d, top, bottom });

export const ICONS = {
  crown: [one('M3.5 19 L2.6 8 L7.8 12 L12 4.5 L16.2 12 L21.4 8 L20.5 19 Z', GOLD)],
  lock: [
    { d: 'M7.5 11 V8 a4.5 4.5 0 0 1 9 0 V11', top: '#d8c49a', line: 2.6 },
    one('M5 10.5 h14 v9.5 a1.5 1.5 0 0 1 -1.5 1.5 h-11 a1.5 1.5 0 0 1 -1.5 -1.5 Z', GOLD),
  ],
  swap: [
    one('M3 8.2 L9 3 V6.2 H19 V10.4 H9 V13.4 Z', LEAF),
    one('M21 16.2 L15 21.4 V18.2 H5 V14 H15 V11 Z', GOLD),
  ],
  flee: [
    one('M4 4 h7 v7.5 c3 .3 9 2.2 9 5.6 v2.4 H4 Z', PAPER),
    { d: 'M4.8 17.2 h14.6', top: C.wood, line: 1.6 },
  ],
  back: [one('M2.8 12 L12.4 3.6 V8.8 H21 V15.2 H12.4 V20.4 Z', PAPER)],
  close: [one('M5.8 3 L12 9.2 L18.2 3 L21 5.8 L14.8 12 L21 18.2 L18.2 21 L12 14.8 L5.8 21 L3 18.2 L9.2 12 L3 5.8 Z', PAPER)],
  check: [one('M3 12.6 L6.4 9.2 L10 12.8 L18 4.6 L21.2 7.8 L10 19.4 Z', LEAF)],
  den: [
    one('M2.5 20.5 C2.5 9 7 4 12 4 C17 4 21.5 9 21.5 20.5 Z', ['#b98a55', '#6d4327']),
    { d: 'M7.5 20.5 C7.5 14 9.4 11.5 12 11.5 C14.6 11.5 16.5 14 16.5 20.5 Z', top: '#2a1710', bottom: '#120a06' },
  ],
  journal: [
    one('M4 4.5 C7 3 10 3.4 12 5 C14 3.4 17 3 20 4.5 V19.5 C17 18.2 14 18.6 12 20.2 C10 18.6 7 18.2 4 19.5 Z', PAPER),
    { d: 'M12 5.4 V19.6 M6.8 8.4 h2.6 M6.8 11.4 h2.6 M14.6 8.4 h2.6 M14.6 11.4 h2.6', top: C.wood, line: 1.3 },
  ],
  forest: [
    { d: 'M10.5 15 h3 v7 h-3 Z', top: '#a86f3e', bottom: '#6d4327' },
    one('M12 1.8 L18 9 H15.6 L20.4 16.6 H3.6 L8.4 9 H6 Z', LEAF),
  ],
  star: [one('M12 2.4 L14.9 8.8 L21.8 9.6 L16.7 14.3 L18.1 21.2 L12 17.7 L5.9 21.2 L7.3 14.3 L2.2 9.6 L9.1 8.8 Z', GOLD)],
  revenge: [
    one('M2.4 8.2 C6 5.6 9.4 6 12 8 C14.6 6 18 5.6 21.6 8.2 C21.6 14.6 18.8 18.4 15.4 18.4 C13.6 18.4 12.8 17 12 15.6 C11.2 17 10.4 18.4 8.6 18.4 C5.2 18.4 2.4 14.6 2.4 8.2 Z', RED),
    { d: 'M5.8 10.4 L10 12.2 L8 14 C6.8 13.6 6 12.4 5.8 10.4 Z M18.2 10.4 L14 12.2 L16 14 C17.2 13.6 18 12.4 18.2 10.4 Z', top: C.cream },
  ],
  signal: [
    { d: 'M5 15.8 a9.6 9.6 0 0 1 14 0', top: '#dff3a0', line: 2.4 },
    { d: 'M8.3 18.4 a5 5 0 0 1 7.4 0', top: '#dff3a0', line: 2.4 },
    { d: 'M2 12.6 a14 14 0 0 1 20 0', top: '#dff3a0', line: 2.4 },
  ],
  heart: [one('M12 21 C4 15.4 2.4 11.4 2.8 8.4 C3.4 4 9 2.8 12 7 C15 2.8 20.6 4 21.2 8.4 C21.6 11.4 20 15.4 12 21 Z', RED)],
  foot: [one('M3.4 13.4 C7 13 8 6 9.6 3.4 L20.6 3.4 L17.4 8 L19.4 8.4 L15.4 12.6 L16.8 13.4 C13 19.4 8.6 20.8 3.4 20.4 Z', BLUE)],
  spark: [one('M12 1.8 L14.4 9.6 L22.2 12 L14.4 14.4 L12 22.2 L9.6 14.4 L1.8 12 L9.6 9.6 Z', VIOLET)],
  claw: [one('M4.2 3 C6.4 8 7 13 5.8 20.6 C9.4 15.6 9.6 8.4 4.2 3 Z M10.6 2.4 C13 8 13.4 14 12 22 C16 16.4 16.4 8.4 10.6 2.4 Z M17 3 C19 8 19.4 13 18.2 20.2 C21.8 15.6 22 8.6 17 3 Z', ['#ffd9a8', '#e2703a'])],
  shield: [one('M12 2.4 L20.6 5.2 C20.6 13.4 18.2 18.4 12 21.8 C5.8 18.4 3.4 13.4 3.4 5.2 Z', ['#d9b98a', '#8a5a33'])],
  ward: [
    one('M12 2.4 L20.6 5.2 C20.6 13.4 18.2 18.4 12 21.8 C5.8 18.4 3.4 13.4 3.4 5.2 Z', VIOLET),
    { d: 'M12 7 L13.3 10.7 L17 12 L13.3 13.3 L12 17 L10.7 13.3 L7 12 L10.7 10.7 Z', top: C.cream },
  ],
  paw: [
    one('M12 11.4 C15.8 11.4 18.6 15.2 18 18.2 C17.4 21 14.4 19.8 12 19.8 C9.6 19.8 6.6 21 6 18.2 C5.4 15.2 8.2 11.4 12 11.4 Z', GOLD),
    one('M4.4 9 a2.3 2.9 0 1 1 .1 5.2 a2.3 2.9 0 0 1 -.1 -5.2 Z M19.6 9 a2.3 2.9 0 1 0 -.1 5.2 a2.3 2.9 0 0 0 .1 -5.2 Z M8.6 3.4 a2.4 3.1 0 1 1 0 6.2 a2.4 3.1 0 0 1 0 -6.2 Z M15.4 3.4 a2.4 3.1 0 1 1 0 6.2 a2.4 3.1 0 0 1 0 -6.2 Z', GOLD),
  ],
  spar: [
    { d: 'M4 20 L19.4 4.6', top: '#d2a263', line: 3.6 },
    { d: 'M20 20 L4.6 4.6', top: '#a9713d', line: 3.6 },
    { d: 'M17 3 c2.6 -.8 4.4 .8 4 4 c-2.6 .6 -4.4 -.8 -4 -4 Z', top: '#c9e265', bottom: '#5caf3e' },
  ],
  plus: [one('M9.4 3 h5.2 v6.4 H21 v5.2 h-6.4 V21 H9.4 v-6.4 H3 V9.4 h6.4 Z', LEAF)],
  clock: [
    one('M12 2.6 a9.4 9.4 0 1 1 -.01 0 Z', PAPER),
    { d: 'M12 7 V12.4 L15.6 14.4', top: C.ink, line: 2 },
  ],
  moon: [one('M14.6 2.6 A9.6 9.6 0 1 0 21.4 15.4 A8 8 0 0 1 14.6 2.6 Z', ['#fff3c4', '#c9c67d'])],
  bell: [
    one('M12 2.6 C16.8 2.6 18.6 6.4 18.6 10.4 C18.6 14.4 19.6 15.8 21.4 17.4 H2.6 C4.4 15.8 5.4 14.4 5.4 10.4 C5.4 6.4 7.2 2.6 12 2.6 Z', GOLD),
    { d: 'M9 19.4 a3.1 2.6 0 0 0 6 0 Z', top: C.wood },
  ],
  eye: [
    one('M1.8 12 C5.4 6 9 4.8 12 4.8 C15 4.8 18.6 6 22.2 12 C18.6 18 15 19.2 12 19.2 C9 19.2 5.4 18 1.8 12 Z', PAPER),
    { d: 'M12 8 a4 4 0 1 1 -.01 0 Z', top: C.ink },
  ],
} satisfies Record<string, Part[]>;

export type IconName = keyof typeof ICONS;

const cache = new Map<IconName, string | null>();

export const iconUri = (name: IconName): string | null => {
  const hit = cache.get(name);
  if (hit !== undefined) return hit;
  const px = 108;
  const uri = uriOf(bake(px, px, c => {
    c.scale(px / 28, px / 28);
    c.translate(2, 2);
    const parts: Part[] = ICONS[name];
    const paths = parts.map(p => svg(p.d));
    parts.forEach((p, i) => c.drawPath(paths[i], pen(C.ink, (p.line ?? 0) + 2.8)));
    parts.forEach((p, i) => {
      if (p.line) {
        c.drawPath(paths[i], pen(p.top, p.line));
        return;
      }
      const b = paths[i].getBounds();
      c.drawPath(paths[i], p.bottom ? shade(b.y, b.y + b.height, [p.top, p.bottom]) : fill(p.top));
      if (!p.bottom) return;
      // A lit edge along the upper left, as on the painted items.
      c.save();
      c.clipPath(paths[i], 1, true);
      const lit = pen('#ffffff', 1.5);
      lit.setAlphaf(0.5);
      c.translate(0.7, 0.8);
      c.drawPath(paths[i], lit);
      c.restore();
    });
  }));
  cache.set(name, uri);
  return uri;
};

export const hasSkia = () => !!Skia.Surface;
