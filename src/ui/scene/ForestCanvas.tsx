import { Canvas, Circle, Group, Image, RadialGradient, useClock, useImage, vec } from '@shopify/react-native-skia';
import React, { memo, useMemo } from 'react';
import { StyleSheet } from 'react-native';
import { useDerivedValue, type SharedValue } from 'react-native-reanimated';
import { RARITY_COLOR } from '../../core/species';
import { drawnForest } from '../art/drawn';
import { items } from '../art/manifest';
import { useSheet } from '../art/sheets';
import { BANDS, WORLD, type Group as Cluster, type Standing } from '../logic/clearing';
import { Idler, LINEAR } from './Actor';
import { Fireflies, Leaves } from './Air';

const One = memo(({ s, clock, bubble, mark }: {
  s: Standing;
  clock: SharedValue<number>;
  bubble: ReturnType<typeof useImage>;
  mark: number;
}) => {
  const sheet = useSheet(s.creature.species, s.creature.level, true);
  const wobble = useDerivedValue(() => {
    const t = clock.value / 1000 + mark;
    return [{ translateX: s.x }, { translateY: s.y - s.size * 0.36 }, { scaleX: 1 + Math.sin(t * 1.7) * 0.025 }, { scaleY: 1 - Math.sin(t * 1.7) * 0.025 }];
  });
  const r = s.size * 0.52;
  return (
    <Group>
      <Idler
        sheet={sheet} clock={clock} x={s.x} y={s.y} size={s.size} flip={s.flip} seed={mark}
        halo={s.creature.rarity === 'common' ? undefined : RARITY_COLOR[s.creature.rarity]}
      />
      {s.creature.bubble && (
        <Group transform={wobble}>
          <Image image={bubble} x={-r} y={-r} width={r * 2} height={r * 2} sampling={LINEAR} />
        </Group>
      )}
    </Group>
  );
}, (a, b) =>
  a.s.id === b.s.id && a.s.x === b.s.x && a.s.y === b.s.y && a.s.size === b.s.size && a.bubble === b.bubble &&
  a.s.creature.level === b.s.creature.level && a.s.creature.bubble === b.s.creature.bubble);

const Layer = ({ pan, by, children }: { pan: SharedValue<number>; by: number; children: React.ReactNode }) => {
  const move = useDerivedValue(() => [{ translateX: -pan.value * by }]);
  return <Group transform={move}>{children}</Group>;
};

const hash = (id: string) => [...id].reduce((n, c) => (n * 31 + c.charCodeAt(0)) % 997, 7) / 100;

/** The whole forest in one canvas. It only re-renders when somebody comes or goes. */
export const ForestCanvas = memo(({ groups, pan, w, h }: {
  groups: Cluster[];
  pan: SharedValue<number>;
  w: number;
  h: number;
}) => {
  const clock = useClock();
  const bubble = useImage(items.bubble ?? null);
  const span = (by: number) => w + (WORLD - 1) * w * by;
  const drawn = useMemo(() => ([0, 1, 2, 3] as const).map(i => {
    const by = [0.18, 0.45, BANDS.mid.pan, 1.25][i];
    const lw = w + (WORLD - 1) * w * by;
    return { by, w: lw, h: i === 3 ? h * 0.2 : h, image: drawnForest(i, Math.round(lw), Math.round(i === 3 ? h * 0.2 : h)) };
  }), [w, h]);
  const band = (range: Cluster['range']) => (
    <Layer pan={pan} by={BANDS[range].pan}>
      {groups.filter(g => g.range === range).flatMap(g => g.standing).map(s => (
        <One key={s.id} s={s} clock={clock} bubble={bubble} mark={hash(s.id)} />
      ))}
    </Layer>
  );
  const back = (i: number) => (
    <Layer pan={pan} by={drawn[i].by}>
      <Image image={drawn[i].image} x={0} y={i === 3 ? h - drawn[i].h : 0} width={drawn[i].w} height={drawn[i].h} fit="fill" />
    </Layer>
  );
  return (
    <Canvas style={StyleSheet.absoluteFill} opaque>
      {back(0)}
      {back(1)}
      {back(2)}
      <Layer pan={pan} by={0.3}>
        <Circle cx={span(0.3) * 0.55} cy={h * 0.3} r={h * 0.36}>
          <RadialGradient c={vec(span(0.3) * 0.55, h * 0.3)} r={h * 0.36} colors={['rgba(255,240,170,0.35)', 'rgba(255,240,170,0)']} />
        </Circle>
      </Layer>
      {band('far')}
      {band('mid')}
      {band('near')}
      <Fireflies clock={clock} w={w} h={h} />
      <Leaves clock={clock} w={w} h={h} />
      {back(3)}
    </Canvas>
  );
});
