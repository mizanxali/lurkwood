import {
  Atlas, Canvas, Fill, Group, Image, useColorBuffer, useImage, useRectBuffer, useRSXformBuffer,
} from '@shopify/react-native-skia';
import React, { memo, useMemo } from 'react';
import { StyleSheet } from 'react-native';
import { useAnimatedReaction, useDerivedValue, useSharedValue, type SharedValue } from 'react-native-reanimated';
import type { Creature } from '../../core/creature';
import { RARITY_COLOR } from '../../core/species';
import { BITS } from '../art/drawn';
import { items, scenes } from '../art/manifest';
import {
  ATTACK_FRAMES, ATTACK_FROM, ATTACK_MS, artKey, HURT_FROM, IDLE_FRAMES, IDLE_MS, useSheet,
} from '../art/sheets';
import { Figure, LINEAR, Shadow } from './Actor';
import { Fireflies, Leaves } from './Air';
import type { Rig } from './rig';

export interface Spot { x: number; y: number; size: number }

export const spotsOf = (w: number, h: number): { me: Spot; foe: Spot } => ({
  me: { x: w * 0.265, y: h * 0.64, size: w * 0.6 },
  foe: { x: w * 0.755, y: h * 0.62, size: w * 0.56 },
});

/** One puff of bits. Its flight is worked out from its age, so nothing is stored per bit. */
export interface Burst {
  /** On the scene's clock. */
  at: number;
  x: number;
  y: number;
  /** Which cell of the bits picture. */
  cell: number;
  power: number;
  /** Negative floats up. */
  fall: number;
  a: [number, number, number];
  b: [number, number, number];
}

export interface Bolt {
  at: number;
  ms: number;
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  arc: number;
  cell: number;
  a: [number, number, number];
  b: [number, number, number];
}

export interface Snare {
  x: SharedValue<number>;
  y: SharedValue<number>;
  turn: SharedValue<number>;
  scale: SharedValue<number>;
  shut: SharedValue<number>;
}

const N = 26;

const BurstLayer = memo(({ clock, burst }: { clock: SharedValue<number>; burst: SharedValue<Burst> }) => {
  const LIFE = 900;
  const cells = useRectBuffer(N, r => {
    'worklet';
    r.setXYWH(burst.value.cell * 64, 0, 64, 64);
  });
  const place = useRSXformBuffer(N, (v, i) => {
    'worklet';
    const b = burst.value;
    const age = (clock.value - b.at) / LIFE;
    if (age < 0 || age > 1) {
      v.set(0, 0, -100, -100);
      return;
    }
    const s = i * 2.399963;
    const speed = b.power * (0.45 + ((i * 0.618) % 1) * 0.9);
    const ease = 1 - (1 - age) * (1 - age);
    const x = b.x + Math.cos(s) * speed * ease;
    const y = b.y + Math.sin(s) * speed * ease * 0.8 + b.fall * age * age;
    const k = (0.22 + ((i * 0.37) % 1) * 0.36) * (1 - age * age);
    const turn = s + age * (i % 2 ? 5 : -5);
    const cos = Math.cos(turn) * k;
    const sin = Math.sin(turn) * k;
    v.set(cos, sin, x - 32 * cos + 32 * sin, y - 32 * sin - 32 * cos);
  });
  const colors = useColorBuffer(N, (c, i) => {
    'worklet';
    const b = burst.value;
    const age = Math.max(0, Math.min(1, (clock.value - b.at) / LIFE));
    const from = i % 3 === 0 ? b.b : b.a;
    c[0] = from[0];
    c[1] = from[1];
    c[2] = from[2];
    c[3] = 1 - age * age;
  });
  return <Atlas image={BITS()} sprites={cells} transforms={place} colors={colors} colorBlendMode="modulate" sampling={LINEAR} />;
});

const M = 14;

const BoltLayer = memo(({ clock, bolt }: { clock: SharedValue<number>; bolt: SharedValue<Bolt> }) => {
  const cells = useRectBuffer(M, (r, i) => {
    'worklet';
    // A soft glow under the shapes.
    r.setXYWH((i < 4 ? 0 : bolt.value.cell) * 64, 0, 64, 64);
  });
  const place = useRSXformBuffer(M, (v, i) => {
    'worklet';
    const b = bolt.value;
    const lag = i < 4 ? i * 0.05 : (i - 4) * 0.035;
    const t = (clock.value - b.at) / b.ms - lag;
    if (t < 0 || t > 1) {
      v.set(0, 0, -100, -100);
      return;
    }
    const wave = Math.sin(t * 9 + i * 2.1) * (i < 4 ? 2 : 13);
    const x = b.x0 + (b.x1 - b.x0) * t;
    const y = b.y0 + (b.y1 - b.y0) * t - Math.sin(t * Math.PI) * b.arc + wave;
    const k = i < 4 ? 1.5 - i * 0.25 : 0.72 - (i - 4) * 0.045;
    const turn = t * 8 + i;
    const cos = Math.cos(turn) * k;
    const sin = Math.sin(turn) * k;
    v.set(cos, sin, x - 32 * cos + 32 * sin, y - 32 * sin - 32 * cos);
  });
  const colors = useColorBuffer(M, (c, i) => {
    'worklet';
    const b = bolt.value;
    const from = i % 2 ? b.a : b.b;
    c[0] = from[0];
    c[1] = from[1];
    c[2] = from[2];
    c[3] = i < 4 ? 0.6 : 1;
  });
  return <Atlas image={BITS()} sprites={cells} transforms={place} colors={colors} colorBlendMode="modulate" sampling={LINEAR} />;
});

const Puppet = memo(({ c, rig, clock, spot, flip, shade }: {
  c: Creature; rig: Rig; clock: SharedValue<number>; spot: Spot; flip: boolean; shade?: boolean;
}) => {
  const sheet = useSheet(c.species, c.level);
  const { still } = sheet;
  // A pose starts at the clock's next beat: the JS thread does not know the time here.
  useAnimatedReaction(() => rig.since.value, v => {
    if (v === -1) rig.since.value = clock.value;
  });
  const frame = useDerivedValue(() => {
    const age = clock.value - rig.since.value;
    if (rig.pose.value === 1 && rig.since.value >= 0) {
      const f = Math.floor(age / ATTACK_MS);
      if (f < ATTACK_FRAMES) return ATTACK_FROM + f;
    }
    if (rig.pose.value === 2) {
      if (rig.since.value === -2) return HURT_FROM + 1;
      if (age < 380) return HURT_FROM + (age < 200 ? 0 : 1);
    }
    return Math.floor(clock.value / IDLE_MS + (flip ? 5 : 0)) % IDLE_FRAMES;
  });
  const place = useDerivedValue(() => {
    const breath = still ? Math.sin(clock.value / 380 + (flip ? 2 : 0)) * 0.02 : 0;
    return [
      { translateX: spot.x + rig.x.value }, { translateY: spot.y + rig.y.value },
      { rotate: rig.turn.value }, { scaleX: (flip ? -1 : 1) * rig.sx.value * (1 - breath) }, { scaleY: rig.sy.value * (1 + breath) },
    ];
  });
  const under = useDerivedValue(() => [
    { translateX: spot.x + rig.x.value }, { translateY: spot.y }, { scale: Math.max(0.05, Math.min(1, 1 + rig.y.value / spot.size)) * rig.sx.value },
  ]);
  const colors = useColorBuffer(1, v => {
    'worklet';
    const [r, g, b] = rig.hue.value;
    const dark = shade ? 0.72 : 0;
    const f = Math.max(rig.flash.value, dark);
    const on = rig.flash.value >= dark;
    v[0] = on ? r : 0.09;
    v[1] = on ? g : 0.14;
    v[2] = on ? b : 0.24;
    v[3] = f;
  });
  const halo = c.rarity !== 'common' && !shade ? RARITY_COLOR[c.rarity] : null;
  return (
    <Group opacity={rig.alpha}>
      <Group transform={under}>
        {halo && <Group opacity={0.5}><Shadow size={spot.size * 1.25} alpha={0.2} /></Group>}
        <Shadow size={spot.size} />
      </Group>
      <Group transform={place}>
        <Figure sheet={sheet} frame={frame} size={spot.size} colors={colors} />
      </Group>
    </Group>
  );
});

const SnareLayer = memo(({ snare, size }: { snare: Snare; size: number }) => {
  const open = useImage(items.snare ?? null);
  const shut = useImage(items['snare-shut'] ?? null);
  const place = useDerivedValue(() => [
    { translateX: snare.x.value }, { translateY: snare.y.value }, { scale: snare.scale.value }, { rotate: snare.turn.value },
  ]);
  const a = useDerivedValue(() => (snare.shut.value ? 0 : 1));
  const b = useDerivedValue(() => (snare.shut.value ? 1 : 0));
  const box = { x: -size / 2, y: -size / 2, width: size, height: size };
  return (
    <Group transform={place}>
      <Group opacity={a}><Image image={open} {...box} sampling={LINEAR} /></Group>
      <Group opacity={b}><Image image={shut} {...box} sampling={LINEAR} /></Group>
    </Group>
  );
});


export const BattleCanvas = memo(({ w, h, clock, me, foe, myRig, foeRig, shadowFoe, bursts, bolt, snare, shake, white }: {
  w: number;
  h: number;
  clock: SharedValue<number>;
  me: Creature;
  foe: Creature;
  myRig: Rig;
  foeRig: Rig;
  /** Sparring partners are made of shadow. */
  shadowFoe: boolean;
  bursts: SharedValue<Burst>[];
  bolt: SharedValue<Bolt>;
  snare: Snare;
  shake: SharedValue<number>;
  white: SharedValue<number>;
}) => {
  const spots = useMemo(() => spotsOf(w, h), [w, h]);
  const back = useImage(scenes.battle ?? null);
  const jolt = useDerivedValue(() => [
    { translateX: Math.sin(clock.value * 0.09) * shake.value }, { translateY: Math.cos(clock.value * 0.075) * shake.value * 0.7 },
  ]);
  return (
    <Canvas style={StyleSheet.absoluteFill} opaque>
      <Fill color="#17342a" />
      <Group transform={jolt}>
        {/* Squeezed a little sideways, so a tall phone still sees the trees that frame it. */}
        <Image image={back} x={-w * 0.25} y={-h * 0.02} width={w * 1.5} height={h * 1.04} fit="fill" sampling={LINEAR} />
        <Leaves clock={clock} w={w} h={h * 0.6} n={6} />
        <Puppet key={`f-${foe.id}-${artKey(foe.species, foe.level)}`} c={foe} rig={foeRig} clock={clock} spot={spots.foe} flip shade={shadowFoe} />
        <Puppet key={`m-${me.id}-${artKey(me.species, me.level)}`} c={me} rig={myRig} clock={clock} spot={spots.me} flip={false} />
        <SnareLayer snare={snare} size={w * 0.24} />
        <BoltLayer clock={clock} bolt={bolt} />
        {bursts.map((b, i) => <BurstLayer key={i} clock={clock} burst={b} />)}
        <Fireflies clock={clock} w={w} h={h * 0.72} n={12} />
      </Group>
      <Fill color="#fff6dc" opacity={white} />
    </Canvas>
  );
});

export const useSnare = (): Snare => {
  const x = useSharedValue(-200);
  const y = useSharedValue(0);
  const turn = useSharedValue(0);
  const scale = useSharedValue(1);
  const shut = useSharedValue(0);
  return useMemo(() => ({ x, y, turn, scale, shut }), [x, y, turn, scale, shut]);
};

