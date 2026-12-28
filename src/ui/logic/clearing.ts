import type { NearbyTrainer, Range, WildCreature } from '../../state/types';

/**
 * Where everyone stands in the forest. A trainer keeps their spot while they
 * are around, so nobody jumps when somebody else walks in or out.
 */

export interface Band {
  /** Ground line, as a part of the screen height. */
  y: number;
  /** Creature size, as a part of the screen width. */
  size: number;
  /** How far it moves for every point the finger drags. */
  pan: number;
  /** Centres of the spots, as a part of the band's own width. */
  spots: number[];
}

/**
 * The painted clearing has its ground lines at 0.675 and about 0.8. Both rows on
 * it move with it, or their feet would slide. Far ones stand behind its trees.
 */
export const BANDS: Record<Range, Band> = {
  near: { y: 0.8, size: 0.45, pan: 1, spots: [0.21, 0.79, 0.5] },
  mid: { y: 0.675, size: 0.31, pan: 1, spots: [0.505, 0.9, 0.09, 0.7] },
  // Seen between the trunks of the middle layer once the pan has centred them.
  far: { y: 0.53, size: 0.2, pan: 0.4, spots: [0.22, 0.7, 0.42, 0.9] },
};

/** Room for the level under a creature's feet. */
const LABEL = 26;

/** The near band is this many screens wide. */
export const WORLD = 2.6;

export interface Standing {
  id: string;
  creature: WildCreature;
  x: number;
  y: number;
  size: number;
  flip: boolean;
}

export interface Group {
  trainer: NearbyTrainer;
  range: Range;
  x: number;
  /** Top of the tallest creature, for the name board. */
  top: number;
  width: number;
  standing: Standing[];
}

export type Spots = Record<Range, (string | null)[]>;

export const noSpots = (): Spots => ({ near: [], mid: [], far: [] });

/** Keeps who still fits, and gives newcomers the first free spot. */
export const assign = (old: Spots, trainers: readonly NearbyTrainer[]): Spots => {
  const next = noSpots();
  for (const range of ['near', 'mid', 'far'] as const) {
    const here = trainers.filter(t => t.range === range).map(t => t.address);
    const row = old[range].map(a => (a && here.includes(a) ? a : null));
    for (const a of here) {
      if (row.includes(a)) continue;
      const free = row.indexOf(null);
      if (free >= 0) row[free] = a;
      else row.push(a);
    }
    next[range] = row.slice(0, BANDS[range].spots.length);
  }
  return next;
};

const bandWidth = (range: Range, w: number) => w + (WORLD - 1) * w * BANDS[range].pan;

export const layOut = (
  trainers: readonly NearbyTrainer[], spots: Spots, w: number, h: number,
  /** Top of the buttons. Whoever would stand behind them stands higher. */
  floor = h,
): Group[] => {
  const out: Group[] = [];
  // Far ones first, so near ones are drawn over them.
  for (const range of ['far', 'mid', 'near'] as const) {
    const band = BANDS[range];
    spots[range].forEach((address, i) => {
      const trainer = trainers.find(t => t.address === address);
      if (!trainer) return;
      const n = trainer.creatures.length;
      const size = band.size * w;
      const lift = Math.max(0, band.y * h + size * 0.13 + LABEL - floor);
      const ground = band.y * h - lift;
      const gap = size * (n > 2 ? 0.66 : 0.78);
      const width = gap * Math.max(0, n - 1) + size * 0.8;
      const total = bandWidth(range, w);
      const x = Math.max(width / 2 + 8, Math.min(total - width / 2 - 8, band.spots[i] * total));
      const standing = trainer.creatures.map((creature, k): Standing => ({
        id: creature.id, creature,
        x: x + (k - (n - 1) / 2) * gap,
        // The middle one steps forward.
        y: ground + (n > 1 && k % 2 === 1 ? size * 0.13 : 0),
        size,
        flip: k >= n / 2,
      }));
      standing.sort((a, b) => a.y - b.y);
      out.push({ trainer, range, x, top: ground - size * 0.84, width, standing });
    });
  }
  return out;
};

/** The closest trainer: the last one drawn. */
export const nearest = (groups: readonly Group[]): Group | undefined => groups[groups.length - 1];

/**
 * Which way to look when nobody stands on screen: -1 left, 1 right. 0 when
 * somebody does, or when there is nobody at all. Runs on the UI thread.
 */
export const lookTo = (at: readonly { x: number; pan: number }[], pan: number, w: number): -1 | 0 | 1 => {
  'worklet';
  if (!at.length) return 0;
  for (const g of at) {
    const x = g.x - pan * g.pan;
    if (x > w * 0.06 && x < w * 0.94) return 0;
  }
  const last = at[at.length - 1];
  return last.x - pan * last.pan < w / 2 ? -1 : 1;
};

/** Pan that puts a group in the middle of the screen. */
export const panTo = (g: Group, w: number): number => {
  const p = (g.x - w / 2) / BANDS[g.range].pan;
  return Math.max(0, Math.min((WORLD - 1) * w, p));
};
