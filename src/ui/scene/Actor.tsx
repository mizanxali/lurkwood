import { Atlas, Group, Oval, Skia, useRectBuffer } from '@shopify/react-native-skia';
import React, { memo, useMemo } from 'react';
import { useDerivedValue, type SharedValue } from 'react-native-reanimated';
import { COLS, GROUND, IDLE_FRAMES, IDLE_MS, type Sheet } from '../art/sheets';
import { TINT } from './tint';

/** Just the picture of one creature, standing on 0,0. The caller moves it. */
export const Figure = ({ sheet, frame, size, colors }: {
  sheet: Sheet;
  frame: SharedValue<number>;
  size: number;
  /** One colour laid over the creature, by its own alpha. */
  colors?: SharedValue<Float32Array[]>;
}) => {
  const { cell, still } = sheet;
  const rects = useRectBuffer(1, r => {
    'worklet';
    const f = still ? 0 : Math.max(0, Math.floor(frame.value));
    r.setXYWH((f % COLS) * cell, Math.floor(f / COLS) * cell, cell, cell);
  });
  const place = useMemo(() => [Skia.RSXform(size / cell, 0, -size / 2, -size * GROUND)], [size, cell]);
  if (!sheet.image) return null;
  return (
    <Atlas
      image={sheet.image} sprites={rects} transforms={place}
      colors={colors as never} colorBlendMode={colors ? TINT : undefined}
      sampling={LINEAR}
    />
  );
};

export const LINEAR = { filter: 1, mipmap: 0 } as const;

export const Shadow = ({ size, alpha = 0.34 }: { size: number; alpha?: number }) => (
  <Oval x={-size * 0.29} y={-size * 0.045} width={size * 0.58} height={size * 0.1} color={`rgba(12,34,30,${alpha})`} />
);

/** A creature minding its own business in the scenery. */
export const Idler = memo(({ sheet, clock, x, y, size, flip, seed, halo }: {
  sheet: Sheet;
  clock: SharedValue<number>;
  x: number;
  y: number;
  size: number;
  flip?: boolean;
  /** Keeps a crowd from breathing in step. */
  seed: number;
  /** Rarity colour, glowing from the ground. */
  halo?: string;
}) => {
  const frame = useDerivedValue(() => Math.floor(clock.value / IDLE_MS + seed) % IDLE_FRAMES);
  const { still } = sheet;
  const move = useDerivedValue(() => {
    const t = clock.value / 1000 + seed;
    // A little hop now and then. The painted loop does the breathing.
    const beat = t % 7;
    const hop = beat < 0.45 ? Math.sin((beat / 0.45) * Math.PI) : 0;
    const breath = still ? Math.sin(t * 2.6) * 0.022 : 0;
    return [
      { translateY: -hop * size * 0.07 },
      { scaleX: (flip ? -1 : 1) * (1 - breath) },
      { scaleY: 1 + breath + hop * 0.03 },
    ];
  });
  return (
    <Group transform={[{ translateX: x }, { translateY: y }]}>
      {halo && (
        <Group>
          <Oval x={-size * 0.42} y={-size * 0.1} width={size * 0.84} height={size * 0.2} color={halo} opacity={0.35} />
          <Oval x={-size * 0.34} y={-size * 0.075} width={size * 0.68} height={size * 0.15} color={halo} opacity={0.6} />
        </Group>
      )}
      <Shadow size={size} />
      <Group transform={move}>
        <Figure sheet={sheet} frame={frame} size={size} />
      </Group>
    </Group>
  );
});
