import { Atlas, Skia, rect, useColorBuffer, useRSXformBuffer } from '@shopify/react-native-skia';
import React, { memo, useMemo } from 'react';
import type { SharedValue } from 'react-native-reanimated';
import { BITS } from '../art/drawn';
import { LINEAR } from './Actor';

/** What floats about: fireflies and falling leaves. One draw call each. */

export const Fireflies = memo(({ clock, w, h, n = 18, top = 0.2 }: {
  clock: SharedValue<number>; w: number; h: number; n?: number; top?: number;
}) => {
  const sprites = useMemo(() => Array.from({ length: n }, () => rect(0, 0, 64, 64)), [n]);
  const place = useRSXformBuffer(n, (v, i) => {
    'worklet';
    const t = clock.value / 1000;
    const s = i * 1.618;
    const x = ((s * 0.37) % 1) * w + Math.sin(t * (0.3 + (i % 5) * 0.06) + s) * 34;
    const y = h * top + ((s * 0.71) % 1) * h * (0.92 - top) + Math.cos(t * (0.4 + (i % 3) * 0.1) + s * 2) * 24;
    const k = (0.16 + (i % 4) * 0.05) * (0.8 + 0.2 * Math.sin(t * 2 + s));
    v.set(k, 0, x - 32 * k, y - 32 * k);
  });
  const colors = useColorBuffer(n, (c, i) => {
    'worklet';
    const a = Math.max(0, Math.sin((clock.value / 1000) * (0.7 + (i % 4) * 0.2) + i * 2.4));
    c[0] = 1;
    c[1] = 0.9;
    c[2] = 0.5;
    c[3] = a * 0.95;
  });
  return <Atlas image={BITS()} sprites={sprites} transforms={place} colors={colors} colorBlendMode="modulate" sampling={LINEAR} />;
});

const LEAF = ['#c9e265', '#e8a33a', '#8fc552', '#d8742c'];

export const Leaves = memo(({ clock, w, h, n = 9 }: { clock: SharedValue<number>; w: number; h: number; n?: number }) => {
  const sprites = useMemo(() => Array.from({ length: n }, () => rect(128, 0, 64, 64)), [n]);
  const colors = useMemo(() => Array.from({ length: n }, (_, i) => Skia.Color(LEAF[i % LEAF.length])), [n]);
  const place = useRSXformBuffer(n, (v, i) => {
    'worklet';
    const t = clock.value / 1000;
    const s = i * 2.17;
    const pace = 26 + (i % 4) * 9;
    const y = ((t * pace + s * 190) % (h + 80)) - 40;
    const x = (((s * 0.53) % 1) * w + t * 9 + Math.sin(t * 0.9 + s) * 42) % (w + 60) - 20;
    const a = Math.sin(t * 1.1 + s) * 1.3 + s;
    const k = 0.2 + (i % 3) * 0.06;
    const cos = Math.cos(a) * k;
    const sin = Math.sin(a) * k;
    v.set(cos, sin, x - 32 * cos + 32 * sin, y - 32 * sin - 32 * cos);
  });
  return <Atlas image={BITS()} sprites={sprites} transforms={place} colors={colors} colorBlendMode="modulate" sampling={LINEAR} />;
});
