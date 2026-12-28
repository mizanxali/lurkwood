import React, { memo, type ReactNode } from 'react';
import { Image, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { C } from '../theme';

const GRAIN = require('../art/tex/wood.webp');
const FIBRE = require('../art/tex/parchment.webp');

type Look = 'wood' | 'dark' | 'parchment';

const LOOK: Record<Look, { from: string; to: string; edge: string; lit: string; low: string; tex: number; alpha: number }> = {
  wood: { from: '#b5793f', to: '#7d4c29', edge: C.ink, lit: 'rgba(255,222,160,0.55)', low: 'rgba(40,16,6,0.5)', tex: GRAIN, alpha: 0.5 },
  dark: { from: '#6d4526', to: '#452a18', edge: C.ink, lit: 'rgba(255,206,140,0.28)', low: 'rgba(20,8,2,0.55)', tex: GRAIN, alpha: 0.55 },
  parchment: { from: '#fbf0d2', to: '#ecd9a8', edge: '#6b4424', lit: 'rgba(255,255,255,0.8)', low: 'rgba(150,100,40,0.35)', tex: FIBRE, alpha: 0.7 },
};

/** A carved slab: wood or parchment, with an inked edge and a lit rim. */
export const Board = memo(({ look = 'wood', radius = 18, edge = 3, nails, flat, style, inner, children }: {
  look?: Look;
  radius?: number;
  edge?: number;
  /** Four brass nails in the corners. */
  nails?: boolean;
  /** No shadow under it, for boards that sit inside another. */
  flat?: boolean;
  style?: StyleProp<ViewStyle>;
  inner?: StyleProp<ViewStyle>;
  children?: ReactNode;
}) => {
  const l = LOOK[look];
  return (
    <View
      style={[
        {
          borderRadius: radius, borderWidth: edge, borderColor: l.edge,
          backgroundColor: l.to,
          boxShadow: flat ? undefined : '0px 5px 0px rgba(18,8,3,0.55), 0px 9px 16px rgba(10,6,2,0.35)',
        },
        style,
      ]}>
      <View
        pointerEvents="none"
        style={[
          StyleSheet.absoluteFill, styles.clip,
          { borderRadius: Math.max(0, radius - edge), backgroundImage: `linear-gradient(180deg, ${l.from}, ${l.to})` },
        ]}>
        <Image source={l.tex} resizeMode="repeat" style={[styles.tex, { opacity: l.alpha }]} fadeDuration={0} />
      </View>
      <View
        pointerEvents="none"
        style={[
          StyleSheet.absoluteFill,
          { borderRadius: Math.max(0, radius - edge), boxShadow: `inset 0px 2px 0px ${l.lit}, inset 0px -4px 0px ${l.low}` },
        ]}
      />
      {nails && (['tl', 'tr', 'bl', 'br'] as const).map(k => <View key={k} pointerEvents="none" style={[styles.nail, styles[k]]} />)}
      <View style={inner}>{children}</View>
    </View>
  );
});

const styles = StyleSheet.create({
  clip: { overflow: 'hidden' },
  tex: { position: 'absolute', top: 0, left: 0, width: '100%', height: '100%' },
  nail: {
    position: 'absolute', width: 9, height: 9, borderRadius: 5, borderWidth: 1.5, borderColor: C.ink,
    backgroundImage: 'linear-gradient(150deg, #ffe6a0, #a8681f)',
  },
  tl: { top: 6, left: 6 },
  tr: { top: 6, right: 6 },
  bl: { bottom: 7, left: 6 },
  br: { bottom: 7, right: 6 },
});
