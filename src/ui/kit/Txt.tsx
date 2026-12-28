import React, { memo, type ReactNode } from 'react';
import { StyleSheet, Text, View, type StyleProp, type TextStyle, type ViewStyle } from 'react-native';
import { C, FONT } from '../theme';

type Kind = keyof typeof FONT;

export interface TxtProps {
  children: ReactNode;
  kind?: Kind;
  size?: number;
  color?: string;
  center?: boolean;
  lines?: number;
  /** A soft drop under light lettering on wood. */
  drop?: boolean;
  /** Shrinks to fit one line rather than cutting a name short. */
  fit?: boolean;
  style?: StyleProp<TextStyle>;
}

/** Fonts are drawn at their own size: a huge system text size may grow them a little, not break the board. */
const GROW = 1.15;

export const Txt = memo(({ children, kind = 'body', size = 16, color = C.ink, center, lines, drop, fit, style }: TxtProps) => (
  <Text
    numberOfLines={fit ? 1 : lines}
    adjustsFontSizeToFit={fit}
    minimumFontScale={0.6}
    maxFontSizeMultiplier={GROW}
    style={[
      {
        fontFamily: FONT[kind], fontSize: size, color, includeFontPadding: false,
        lineHeight: Math.round(size * (kind === 'display' ? 1.28 : 1.24)),
      },
      kind !== 'display' && styles.lining,
      center && styles.center,
      drop && styles.drop,
      style,
    ]}>
    {children}
  </Text>
));

const RING = [
  [-1, -1], [1, -1], [-1, 1], [1, 1], [0, -1.35], [0, 1.35], [-1.35, 0], [1.35, 0],
] as const;

/** Chunky outlined lettering for titles and numbers. One line, no wrapping. */
export const Chunky = memo(({ children, size = 34, color = C.cream, ink = C.ink, thick, style }: {
  children: string;
  size?: number;
  color?: string;
  ink?: string;
  thick?: number;
  style?: StyleProp<ViewStyle>;
}) => {
  const w = thick ?? Math.max(1.6, size * 0.07);
  const base: TextStyle = {
    fontFamily: FONT.display, fontSize: size, includeFontPadding: false, lineHeight: Math.round(size * 1.3),
    paddingHorizontal: w * 2, textAlign: 'center',
  };
  return (
    <View style={style} accessible accessibilityRole="text" accessibilityLabel={children}>
      {RING.map(([x, y], i) => (
        <Text key={i} numberOfLines={1} maxFontSizeMultiplier={1} style={[base, styles.over, { color: ink, left: x * w, right: -x * w, top: y * w }]}>
          {children}
        </Text>
      ))}
      <Text numberOfLines={1} maxFontSizeMultiplier={1} style={[base, styles.over, { color: ink, left: 0, right: 0, top: w * 2.1 }]}>{children}</Text>
      <Text numberOfLines={1} maxFontSizeMultiplier={1} style={[base, { color }]}>{children}</Text>
    </View>
  );
});

const styles = StyleSheet.create({
  center: { textAlign: 'center' },
  // The body font has old-style figures by default, which jump about in a timer.
  lining: { fontVariant: ['lining-nums', 'tabular-nums'] },
  drop: { textShadowColor: 'rgba(24,10,4,0.85)', textShadowOffset: { width: 0, height: 1.5 }, textShadowRadius: 1 },
  over: { position: 'absolute' },
});
