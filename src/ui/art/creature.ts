import { Skia, type SkCanvas, type SkImage } from '@shopify/react-native-skia';
import { SPECIES, type SpeciesId } from '../../core/species';
import { C, ELEMENT } from '../theme';
import { bake, fill, oval, pen, shade, svg, uriOf } from './bake';

/** A stand-in for creatures whose sprite sheet has not been painted yet. */

const features: Record<SpeciesId, { back: string; front?: string }> = {
  fox: {
    back: 'M118 176 L108 58 L190 118 Z M330 176 L340 58 L258 118 Z M120 330 C40 330 20 230 70 190 C70 250 110 260 150 280 Z',
  },
  axolotl: {
    back: 'M104 190 C50 170 40 130 52 96 C80 120 100 140 124 160 Z M92 232 C40 232 14 210 10 180 C44 184 80 196 112 206 Z M344 190 C398 170 408 130 396 96 C368 120 348 140 324 160 Z M356 232 C408 232 434 210 438 180 C404 184 368 196 336 206 Z',
  },
  jackalope: {
    back: 'M150 150 C110 60 130 20 160 14 C190 40 196 90 192 140 Z M298 150 C338 60 318 20 288 14 C258 40 252 90 256 140 Z',
    front: 'M224 128 L220 70 L196 48 M221 78 L250 44 L246 24',
  },
  mole: {
    back: 'M70 300 C60 180 120 110 200 110 L180 80 L236 104 L262 70 L290 112 C360 130 390 220 380 300 Z',
  },
  owl: {
    back: 'M120 150 L104 82 L180 116 Z M328 150 L344 82 L268 116 Z M84 220 C40 260 44 330 88 352 C96 310 104 270 118 240 Z M364 220 C408 260 404 330 360 352 C352 310 344 270 330 240 Z',
  },
  moth: {
    back: 'M150 230 C60 90 10 130 24 210 C34 270 90 300 160 280 Z M298 230 C388 90 438 130 424 210 C414 270 358 300 288 280 Z',
    front: 'M190 130 C170 90 150 80 128 76 M258 130 C278 90 298 80 320 76',
  },
};

const draw = (c: SkCanvas, species: SpeciesId, form: 1 | 2 | 3) => {
  const t = ELEMENT[SPECIES[species].element];
  const f = features[species];
  const k = 0.66 + form * 0.11;
  c.save();
  c.translate(224, 416);
  c.scale(k, k);
  c.translate(-224, -400);
  const back = svg(f.back);
  c.drawPath(back, pen(C.ink, 16));
  c.drawPath(back, shade(20, 330, [t.light, t.dark]));
  // feet, belly, head
  for (const x of [170, 278]) {
    oval(c, x, 386, 38, 18, pen(C.ink, 14));
    oval(c, x, 386, 38, 18, fill(t.dark));
  }
  oval(c, 224, 316, 98, 82, pen(C.ink, 16));
  oval(c, 224, 316, 98, 82, shade(230, 400, [t.main, t.dark]));
  oval(c, 236, 332, 58, 54, fill(t.light, 0.75));
  oval(c, 224, 214, 122, 104, pen(C.ink, 16));
  oval(c, 224, 214, 122, 104, shade(110, 320, [t.light, t.main, t.main]));
  if (f.front) {
    const front = svg(f.front);
    c.drawPath(front, pen(C.ink, 24));
    c.drawPath(front, pen(species === 'moth' ? t.light : C.plank, 11));
  }
  // It looks right, a little towards us.
  for (const x of [204, 288]) {
    oval(c, x, 220, 28, 34, fill(C.ink));
    oval(c, x + 2, 226, 20, 23, fill(t.dark));
    oval(c, x + 4, 224, 13, 17, fill('#140a06'));
    oval(c, x + 10, 208, 9, 10, fill('#ffffff'));
    oval(c, x - 6, 236, 4, 4, fill('#ffffff'));
  }
  c.drawPath(svg('M170 178 L226 192 M320 176 L272 192'), pen(C.ink, 10));
  c.drawPath(svg('M234 270 C248 282 266 280 276 266'), pen(C.ink, 8));
  c.restore();
};

const images = new Map<string, SkImage | null>();

export const drawnCreature = (species: SpeciesId, form: 1 | 2 | 3): SkImage | null => {
  const key = `${species}-${form}`;
  if (!images.has(key)) images.set(key, bake(448, 448, c => draw(c, species, form)));
  return images.get(key) ?? null;
};

const uris = new Map<string, string | null>();

export const drawnPortrait = (species: SpeciesId, form: 1 | 2 | 3): string | null => {
  const key = `${species}-${form}`;
  if (!uris.has(key)) {
    const img = drawnCreature(species, form);
    uris.set(key, uriOf(bake(192, 192, c => {
      if (!img) return;
      c.drawImageRect(img, Skia.XYWHRect(56, 40, 336, 336), Skia.XYWHRect(0, 0, 192, 192), fill('#ffffff'));
    })));
  }
  return uris.get(key) ?? null;
};
