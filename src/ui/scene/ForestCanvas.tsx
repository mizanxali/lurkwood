import { Canvas, Fill, Group, Image, rect, useClock, useImage } from '@shopify/react-native-skia';
import React, { memo } from 'react';
import { StyleSheet } from 'react-native';
import { useDerivedValue, type SharedValue } from 'react-native-reanimated';
import { RARITY_COLOR } from '../../core/species';
import { items, scenes } from '../art/manifest';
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
    return [{ translateX: s.x }, { translateY: s.y - s.size * 0.42 }, { scaleX: 1 + Math.sin(t * 1.7) * 0.025 }, { scaleY: 1 - Math.sin(t * 1.7) * 0.025 }];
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

/** One painted layer, repeated sideways as often as the pan needs. It is as tall as the screen. */
export const Scenery = memo(({ name, by, pan, w, h, from = 0 }: {
  name: string; by: number; pan: SharedValue<number>; w: number; h: number; from?: number;
}) => {
  const image = useImage(scenes[name] ?? null);
  if (!image) return null;
  const tile = (h * image.width()) / image.height();
  const n = Math.ceil((from + w + (WORLD - 1) * w * by) / tile);
  return (
    <Layer pan={pan} by={by}>
      {Array.from({ length: n }, (_, i) => (
        <Image key={i} image={image} x={i * tile - from} y={0} width={tile + 0.5} height={h} fit="fill" sampling={LINEAR} />
      ))}
    </Layer>
  );
});

/** The dark leaves in front. Each half keeps to its own edge of the screen and only sways. */
const Frame = memo(({ pan, w, h }: { pan: SharedValue<number>; w: number; h: number }) => {
  const image = useImage(scenes['forest-near'] ?? null);
  const mid = ((WORLD - 1) * w) / 2;
  const left = useDerivedValue(() => [{ translateX: Math.min(0, -8 - (pan.value - mid) * 0.05) }]);
  const right = useDerivedValue(() => [{ translateX: Math.max(0, 8 - (pan.value - mid) * 0.05) }]);
  if (!image) return null;
  const tile = (h * image.width()) / image.height();
  return (
    <>
      <Group transform={left} clip={rect(0, 0, tile / 2, h)}>
        <Image image={image} x={0} y={0} width={tile} height={h} fit="fill" sampling={LINEAR} />
      </Group>
      <Group transform={right} clip={rect(w - tile / 2, 0, tile / 2, h)}>
        <Image image={image} x={w - tile} y={0} width={tile} height={h} fit="fill" sampling={LINEAR} />
      </Group>
    </>
  );
});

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
  const band = (range: Cluster['range']) => (
    <Layer pan={pan} by={BANDS[range].pan}>
      {groups.filter(g => g.range === range).flatMap(g => g.standing).map(s => (
        <One key={s.id} s={s} clock={clock} bubble={bubble} mark={hash(s.id)} />
      ))}
    </Layer>
  );
  return (
    <Canvas style={StyleSheet.absoluteFill} opaque>
      <Fill color="#17342a" />
      <Scenery name="forest-sky" by={0.12} pan={pan} w={w} h={h} />
      <Scenery name="forest-far" by={BANDS.far.pan} pan={pan} w={w} h={h} />
      {band('far')}
      <Scenery name="forest-mid" by={BANDS.mid.pan} pan={pan} w={w} h={h} />
      {band('mid')}
      {band('near')}
      <Fireflies clock={clock} w={w} h={h} />
      <Leaves clock={clock} w={w} h={h} />
      <Frame pan={pan} w={w} h={h} />
    </Canvas>
  );
});
