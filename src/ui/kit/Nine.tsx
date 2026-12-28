import React, { memo, useLayoutEffect, useRef, useState, type ComponentRef } from 'react';
import { Image, PixelRatio, StyleSheet, View } from 'react-native';
import { ui } from '../art/manifest';
import { C } from '../theme';

export interface Slice {
  /** Size of the picture and of its corners, in its own pixels. */
  w: number;
  h: number;
  cx: number;
  cy: number;
}

const BUTTON: Slice = { w: 384, h: 144, cx: 56, cy: 56 };

/** Cuts as painted by art/scenery/ui.py. The last three are the gold button in other colours. */
const FRAMES = {
  panel: { source: ui.panel, slice: { w: 384, h: 384, cx: 96, cy: 96 }, bare: C.parchment },
  wood: { source: ui.button, slice: BUTTON, bare: C.wood },
  gold: { source: ui['button-gold'], slice: BUTTON, bare: C.amber },
  green: { source: require('../art/tint/button-green.webp'), slice: BUTTON, bare: C.grass },
  red: { source: require('../art/tint/button-red.webp'), slice: BUTTON, bare: C.red },
  paper: { source: require('../art/tint/button-paper.webp'), slice: BUTTON, bare: C.parchmentDark },
} satisfies Record<string, { source: number | undefined; slice: Slice; bare: string }>;

export type FrameName = keyof typeof FRAMES;

/**
 * A painted frame that stretches in the middle and keeps its corners. Android
 * has no cap insets, so the picture is laid out in nine pieces on both phones.
 */
export const Nine = memo(({ name, scale = 1 / 3 }: { name: FrameName; scale?: number }) => {
  const [size, setSize] = useState<{ w: number; h: number } | null>(null);
  const box = useRef<ComponentRef<typeof View>>(null);
  const fit = (w: number, h: number) =>
    setSize(old => (old && Math.abs(old.w - w) < 0.5 && Math.abs(old.h - h) < 0.5 ? old : { w, h }));
  // Measured before the first paint, so a button never shows up without its wood.
  useLayoutEffect(() => {
    // The offset sizes leave out transforms: a board popping in is still small here.
    const v = box.current;
    if (!size && v?.offsetWidth) fit(v.offsetWidth, v.offsetHeight);
  }, [size]);
  const { source, slice: s, bare } = FRAMES[name];
  const px = PixelRatio.roundToNearestPixel;
  let pieces = null;
  if (size && source !== undefined) {
    // On something small the corners shrink rather than overlap.
    const k = Math.min(scale, size.w / (s.cx * 2), size.h / (s.cy * 2));
    const x = [0, px(s.cx * k), px(size.w - s.cx * k), size.w];
    const y = [0, px(s.cy * k), px(size.h - s.cy * k), size.h];
    const u = [0, s.cx, s.w - s.cx, s.w];
    const v = [0, s.cy, s.h - s.cy, s.h];
    pieces = [0, 1, 2].flatMap(j => [0, 1, 2].map(i => {
      const w = x[i + 1] - x[i];
      const h = y[j + 1] - y[j];
      if (w <= 0 || h <= 0) return null;
      const kx = w / (u[i + 1] - u[i]);
      const ky = h / (v[j + 1] - v[j]);
      return (
        <View key={`${i}${j}`} style={[styles.piece, { left: x[i], top: y[j], width: w, height: h }]}>
          <Image
            source={source} resizeMode="stretch" fadeDuration={0}
            style={{ position: 'absolute', left: -u[i] * kx, top: -v[j] * ky, width: s.w * kx, height: s.h * ky }}
          />
        </View>
      );
    }));
  }
  return (
    <View
      pointerEvents="none"
      style={[StyleSheet.absoluteFill, source === undefined && { backgroundColor: bare, borderRadius: 16 }]}
      ref={box} onLayout={e => fit(e.nativeEvent.layout.width, e.nativeEvent.layout.height)}>
      {pieces}
    </View>
  );
});

const styles = StyleSheet.create({ piece: { position: 'absolute', overflow: 'hidden' } });
