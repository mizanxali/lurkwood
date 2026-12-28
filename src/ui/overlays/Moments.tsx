import React, { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  FadeIn, FadeInUp, FadeOut, useAnimatedStyle, useSharedValue, withDelay, withSequence, withTiming, ZoomIn,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { elementOf, formOf, nameOf, type Creature } from '../../core/creature';
import { SPECIES } from '../../core/species';
import { playSfx, playVoice } from '../../sound';
import { Art } from '../art/Art';
import { ElementBadge, RarityTag } from '../kit/Bits';
import { Btn } from '../kit/Btn';
import { useBack } from '../kit/Sheet';
import { Chunky, Txt } from '../kit/Txt';
import { StageSprite } from '../scene/Stage';
import { C } from '../theme';

/** The big full-screen moments: an egg opening, a creature growing up. */

const Dark = ({ children }: { children: React.ReactNode }) => {
  const safe = useSafeAreaInsets();
  useBack();
  return (
    <Animated.View entering={FadeIn.duration(180)} exiting={FadeOut.duration(160)} accessibilityViewIsModal
      style={[StyleSheet.absoluteFill, styles.dark, { paddingTop: safe.top + 20, paddingBottom: safe.bottom + 20 }]}>
      {children}
    </Animated.View>
  );
};

/** Covers everything for a blink, at the instant one thing becomes another. */
const Blink = ({ at }: { at: number }) => {
  const a = useSharedValue(0);
  useEffect(() => {
    a.value = withDelay(at - 120, withSequence(withTiming(1, { duration: 120 }), withTiming(0, { duration: 520 })));
  }, [a, at]);
  const s = useAnimatedStyle(() => ({ opacity: a.value }));
  return <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.blink, s]} />;
};

const useLater = (ms: number) => {
  const [done, setDone] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setDone(true), ms);
    return () => clearTimeout(t);
  }, [ms]);
  return done;
};

/** Sounds whose high point has to land on the blink start that much earlier. */
const POP = 550;
const CHORD = 1550;

/** A sound with its high point at `at`, then the newcomer's own voice. */
const useFanfare = (name: 'egg_hatch' | 'evolve', at: number, lead: number, c: Creature) => {
  const { species, level } = c;
  useEffect(() => {
    const a = setTimeout(() => playSfx(name), Math.max(0, at - lead));
    const b = setTimeout(() => playVoice(species, formOf(level)), at + 500);
    return () => {
      clearTimeout(a);
      clearTimeout(b);
    };
  }, [name, at, lead, species, level]);
};

const HATCH = 1700;

export const Hatching = ({ c, onClose, onVisit }: { c: Creature; onClose: () => void; onVisit: () => void }) => {
  const out = useLater(HATCH);
  useFanfare('egg_hatch', HATCH, POP, c);
  const cracked = useLater(HATCH * 0.5);
  const rock = useSharedValue(0);
  const grow = useSharedValue(1);
  useEffect(() => {
    playSfx('egg_wobble');
    const kick = (a: number, d: number) => [withTiming(a, { duration: d }), withTiming(-a, { duration: d }), withTiming(0, { duration: d })];
    rock.value = withSequence(...kick(7, 80), withTiming(0, { duration: 260 }), ...kick(11, 70), withTiming(0, { duration: 160 }), ...kick(15, 50), ...kick(17, 45), ...kick(19, 40));
    grow.value = withDelay(HATCH - 420, withTiming(1.25, { duration: 420 }));
  }, [rock, grow]);
  const egg = useAnimatedStyle(() => ({ transform: [{ translateY: 80 }, { rotate: `${rock.value}deg` }, { translateY: -80 }, { scale: grow.value }] }));
  return (
    <Dark>
      <View style={styles.stage}>
        {out
          ? <Animated.View entering={ZoomIn.springify().damping(9).stiffness(150)}><StageSprite species={c.species} level={c.level} rarity={c.rarity} size={250} rays /></Animated.View>
          : <Animated.View style={egg}><Art name={cracked ? 'egg-cracked' : 'egg'} size={220} /></Animated.View>}
      </View>
      {out ? (
        <Animated.View entering={FadeInUp.delay(250).springify().damping(14)} style={styles.words}>
          <Chunky size={40}>{nameOf(c)}</Chunky>
          <View style={styles.tags}>
            <ElementBadge element={elementOf(c)} size={34} />
            <Txt kind="display" size={20} color={C.cream} drop>{`Level ${c.level}`}</Txt>
            <RarityTag rarity={c.rarity} size={15} />
          </View>
          <Txt size={18} center color={C.parchment}>{SPECIES[c.species].lore[formOf(c.level)]}</Txt>
          <View style={styles.pair}>
            <Btn label="Say hello" hue="gold" onPress={onVisit} style={styles.fill} />
            <Btn label="Tuck it in" hue="wood" onPress={onClose} style={styles.fill} />
          </View>
        </Animated.View>
      ) : <View style={styles.words}><Chunky size={30}>Something stirs...</Chunky></View>}
      <Blink at={HATCH} />
    </Dark>
  );
};

const GROW = 2300;

export const Evolution = ({ c, was, onClose }: { c: Creature; was: number; onClose: () => void }) => {
  const done = useLater(GROW);
  useFanfare('evolve', GROW, CHORD, c);
  const flick = useSharedValue(1);
  const lift = useSharedValue(1);
  useEffect(() => {
    // Faster and faster, until it gives.
    const steps = [260, 240, 220, 190, 160, 130, 100, 80, 70, 60, 60, 60];
    flick.value = withSequence(...steps.map((d, i) => withTiming(i % 2 ? 1 : 0.25, { duration: d })));
    lift.value = withSequence(withTiming(1.02, { duration: 1100 }), withTiming(1.3, { duration: GROW - 1100 }));
  }, [flick, lift]);
  const old = useAnimatedStyle(() => ({ opacity: 0.35 + flick.value * 0.65, transform: [{ scale: lift.value * (0.97 + flick.value * 0.03) }] }));
  const before = nameOf({ species: c.species, level: was });
  return (
    <Dark>
      <View style={styles.stage}>
        {done
          ? <Animated.View entering={ZoomIn.springify().damping(9).stiffness(140)}><StageSprite species={c.species} level={c.level} rarity={c.rarity} size={280} rays /></Animated.View>
          : <Animated.View style={old}><StageSprite species={c.species} level={was} rarity={c.rarity} size={230} /></Animated.View>}
      </View>
      {done ? (
        <Animated.View entering={FadeInUp.delay(250).springify().damping(14)} style={styles.words}>
          <Txt kind="display" size={20} color={C.glow} drop center>{`${before} grew into`}</Txt>
          <Chunky size={46}>{nameOf(c)}</Chunky>
          <Txt size={18} center color={C.parchment}>{SPECIES[c.species].lore[formOf(c.level)]}</Txt>
          <Btn label="Look at you!" hue="gold" size="big" onPress={onClose} style={styles.wide} />
        </Animated.View>
      ) : <View style={styles.words}><Chunky size={28}>{`${before} feels odd...`}</Chunky></View>}
      <Blink at={GROW} />
    </Dark>
  );
};

const styles = StyleSheet.create({
  dark: { zIndex: 70, backgroundImage: 'radial-gradient(circle at 50% 38%, #2f6a55, #0f1f1a 75%)', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 24, gap: 12 },
  blink: { backgroundColor: '#fff6dc' },
  stage: { height: 330, justifyContent: 'flex-end', alignItems: 'center' },
  words: { minHeight: 240, width: '100%', gap: 12, alignItems: 'center' },
  tags: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  pair: { flexDirection: 'row', gap: 10, marginTop: 8 },
  fill: { flex: 1 },
  wide: { alignSelf: 'stretch', marginTop: 8 },
});
