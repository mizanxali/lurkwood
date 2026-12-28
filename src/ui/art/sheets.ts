import { Skia, useImage, type SkImage } from '@shopify/react-native-skia';
import { useMemo } from 'react';
import { formOf } from '../../core/creature';
import type { SpeciesId } from '../../core/species';
import { drawnCreature } from './creature';
import { smallSprites, sprites } from './manifest';

/** A sprite sheet ready to draw. `cell` is the side of one square frame. */
export interface Sheet {
  image: SkImage | null;
  cell: number;
  /** A stand-in has one frame, so the code has to do all the moving. */
  still: boolean;
}

export const COLS = 6;
export const IDLE_FRAMES = 12;
export const IDLE_MS = 1000 / 12;
export const ATTACK_FROM = 12;
export const ATTACK_FRAMES = 8;
export const ATTACK_MS = 1000 / 16;
export const HURT_FROM = 20;
/** Where the ground is inside a frame, from the top. */
export const GROUND = 416 / 448;

export const artKey = (species: SpeciesId, level: number) =>
  `${species}-${formOf(level) + 1}` as const;

/** `small` holds only the idle loop, for places that show many at once. */
export const useSheet = (species: SpeciesId, level: number, small = false): Sheet => {
  const key = artKey(species, level);
  const source = (small ? smallSprites[key] : undefined) ?? sprites[key];
  const image = useImage(source ?? null);
  return useMemo(() => {
    if (source !== undefined) {
      return { image, cell: image ? image.width() / COLS : 448, still: false };
    }
    const form = (formOf(level) + 1) as 1 | 2 | 3;
    return { image: drawnCreature(species, form), cell: 448, still: true };
  }, [source, image, species, level]);
};

export const rectOf = (frame: number, cell: number) => {
  'worklet';
  return Skia.XYWHRect((frame % COLS) * cell, Math.floor(frame / COLS) * cell, cell, cell);
};
