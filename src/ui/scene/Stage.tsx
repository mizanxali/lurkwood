import { Canvas, Circle, Group, Image, RadialGradient, Skia, Path, useClock, useImage, vec } from '@shopify/react-native-skia';
import React, { memo, useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import { useDerivedValue } from 'react-native-reanimated';
import { RARITY_COLOR, type Rarity, type SpeciesId } from '../../core/species';
import { items } from '../art/manifest';
import { useSheet } from '../art/sheets';
import { Idler, LINEAR } from './Actor';

/** One creature on show, with light behind it. Its own small canvas. */
export const StageSprite = memo(({ species, level, rarity, size, flip, bubble, rays }: {
  species: SpeciesId;
  level: number;
  rarity: Rarity;
  size: number;
  flip?: boolean;
  bubble?: boolean;
  /** Turning sunbeams, for the big moments. */
  rays?: boolean;
}) => {
  const clock = useClock();
  const sheet = useSheet(species, level);
  const shell = useImage(items.bubble ?? null);
  // Room for the beams to fade out before the canvas ends.
  const w = size * (rays ? 2.1 : 1.5);
  const h = size * (rays ? 2.1 : 1.12);
  const extra = rays ? size * 0.49 : 0;
  const cx = w / 2;
  const ground = h - extra - size * 0.12;
  const halo = RARITY_COLOR[rarity];
  const beams = useMemo(() => {
    const p = Skia.PathBuilder.Make();
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      p.moveTo(0, 0).lineTo(Math.cos(a) * size * 1.1, Math.sin(a) * size * 1.1).lineTo(Math.cos(a + 0.26) * size * 1.1, Math.sin(a + 0.26) * size * 1.1).close();
    }
    return p.detach();
  }, [size]);
  const turn = useDerivedValue(() => [{ translateX: cx }, { translateY: h * 0.5 }, { rotate: clock.value / 4200 }]);
  const wobble = useDerivedValue(() => [
    { translateX: cx }, { translateY: ground - size * 0.36 }, { scaleX: 1 + Math.sin(clock.value / 580) * 0.02 }, { scaleY: 1 - Math.sin(clock.value / 580) * 0.02 },
  ]);
  return (
    <View style={[styles.box, { height: h - extra * 2 }]} pointerEvents="none">
      <Canvas style={{ width: w, height: h, marginVertical: -extra }}>
        {rays && (
          <Group transform={turn}>
            <Path path={beams} >
              <RadialGradient c={vec(0, 0)} r={size} colors={['rgba(255,220,120,0.9)', 'rgba(255,196,84,0.35)', 'rgba(255,180,60,0)']} />
            </Path>
          </Group>
        )}
        <Circle cx={cx} cy={h * 0.52} r={size * 0.6}>
          <RadialGradient c={vec(cx, h * 0.52)} r={size * 0.58} colors={[rarity === 'common' || rays ? 'rgba(255,248,214,0.9)' : `${halo}aa`, rays ? 'rgba(255,236,170,0)' : `${halo}00`]} />
        </Circle>
        <Idler sheet={sheet} clock={clock} x={cx} y={ground} size={size} flip={flip} seed={0.3} />
        {bubble && (
          <Group transform={wobble}>
            <Image image={shell} x={-size * 0.52} y={-size * 0.52} width={size * 1.04} height={size * 1.04} sampling={LINEAR} />
          </Group>
        )}
      </Canvas>
    </View>
  );
});

const styles = StyleSheet.create({ box: { alignItems: 'center' } });
