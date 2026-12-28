import React, { useEffect, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  FadeIn, SlideInLeft, SlideInRight, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withSequence, withTiming, ZoomIn,
} from 'react-native-reanimated';
import { nameOf } from '../../core/creature';
import { beats, type Element } from '../../core/elements';
import { useGame } from '../../state/context';
import { Art } from '../art/Art';
import { ElementBadge, Face } from '../kit/Bits';
import { Btn } from '../kit/Btn';
import { Popup } from '../kit/Sheet';
import { Txt } from '../kit/Txt';
import { cards, type CardId } from '../logic/howto';
import { endLesson } from '../lesson';
import { C } from '../theme';

/** Six cards that say how the game works and what to do first. */
export const HowTo = () => {
  const { view } = useGame();
  const save = view.save!;
  const starter = save.creatures.find(c => c.starter);
  const all = useMemo(() => cards(starter ? nameOf(starter) : 'your team'), [starter]);
  const [at, setAt] = useState({ i: 0, from: 1 });
  const { i } = at;
  const card = all[i];
  const last = i === all.length - 1;
  const done = () => endLesson(save.createdAt);
  const turn = (by: 1 | -1) => setAt(p => {
    const next = Math.max(0, Math.min(all.length - 1, p.i + by));
    return next === p.i ? p : { i: next, from: by };
  });
  const swipe = Gesture.Pan().runOnJS(true).activeOffsetX([-18, 18]).failOffsetY([-14, 14])
    .onEnd(e => {
      if (Math.abs(e.translationX) > 40) turn(e.translationX < 0 ? 1 : -1);
    });

  return (
    <Popup
      title={card.title} dim={0.72} onClose={done}
      footer={(
        <>
          {i > 0 && <Btn icon="back" hue="wood" a11y="Previous card" onPress={() => turn(-1)} />}
          <Btn label={last ? 'Into the forest' : 'Next'} hue={last ? 'gold' : 'green'} onPress={last ? done : () => turn(1)} style={styles.fill} />
        </>
      )}>
      <GestureDetector gesture={swipe}>
        <View style={styles.page}>
          <Animated.View key={card.id} entering={(at.from > 0 ? SlideInRight : SlideInLeft).duration(240)} style={styles.card}>
            <View style={styles.picture}><Picture id={card.id} species={starter?.species ?? 'fox'} /></View>
            {card.lines.map(l => <Txt key={l} size={18} center>{l}</Txt>)}
            {card.steps?.map(s => (
              <View key={s.text} style={styles.step}>
                <Art name={s.icon} size={36} />
                <Txt size={17} style={styles.fill}>{s.text}</Txt>
              </View>
            ))}
          </Animated.View>
          <View style={styles.dots} accessible accessibilityLabel={`Card ${i + 1} of ${all.length}`}>
            {all.map((c, k) => <View key={c.id} style={[styles.dot, k === i && styles.here]} />)}
          </View>
        </View>
      </GestureDetector>
    </Popup>
  );
};

const Picture = ({ id, species }: { id: CardId; species: React.ComponentProps<typeof Face>['species'] }) => {
  switch (id) {
    case 'forest':
      return (
        <View style={styles.row}>
          {(['owl', 'mole', 'moth'] as const).map((s, k) => (
            <Animated.View key={s} entering={ZoomIn.delay(160 + k * 140).springify().damping(12)} style={k === 1 && styles.front}>
              <Face species={s} level={5} rarity={(['rare', 'common', 'epic'] as const)[k]} size={84} />
            </Animated.View>
          ))}
        </View>
      );
    case 'steal':
      return <Weaken />;
    case 'elements':
      return (
        <View style={styles.wheels}>
          <Chain from="fire" />
          <Chain from="earth" />
        </View>
      );
    case 'keep':
      return (
        <View>
          <Face species={species} level={5} rarity="rare" size={104} />
          <Pulse style={styles.bubble}><Art name="bubble" size={150} /></Pulse>
        </View>
      );
    case 'revenge':
      return (
        <View>
          <Face species="moth" level={12} rarity="epic" size={104} />
          <Pulse style={styles.mask}><Art name="revenge" size={56} /></Pulse>
        </View>
      );
    case 'start':
      return <Face species={species} level={5} rarity="rare" size={104} />;
  }
};

/** Its health runs down, and the snare lands. Over and over. */
const Weaken = () => {
  const t = useSharedValue(0);
  useEffect(() => {
    t.value = withRepeat(withSequence(
      withTiming(0, { duration: 0 }),
      withDelay(500, withTiming(1, { duration: 1300 })),
      withTiming(2, { duration: 380 }),
      withDelay(1300, withTiming(2, { duration: 0 })),
    ), -1);
  }, [t]);
  const bar = useAnimatedStyle(() => {
    const hurt = Math.min(1, t.value);
    return { width: `${100 - hurt * 78}%`, backgroundColor: hurt < 0.45 ? '#58b13c' : hurt < 0.75 ? '#e89a1f' : '#d23a24' };
  });
  const snare = useAnimatedStyle(() => {
    const on = Math.max(0, t.value - 1);
    return { opacity: Math.min(1, on * 3), transform: [{ translateY: (1 - on) * -46 }, { scale: 1.5 - on * 0.5 }] };
  });
  return (
    <View style={styles.center}>
      <View style={styles.trough}><Animated.View style={[styles.health, bar]} /></View>
      <View>
        <Face species="mole" level={5} rarity="common" size={96} />
        <Animated.View style={[styles.snare, snare]}><Art name="snare" size={112} /></Animated.View>
      </View>
    </View>
  );
};

/** Three elements, each pointing at the one it beats, and round again. */
const Chain = ({ from }: { from: Element }) => {
  const ring = [from, beats(from), beats(beats(from)), from];
  return (
    <View style={styles.chain} accessible accessibilityLabel={ring.join(' beats ')}>
      {ring.map((e, k) => (
        <React.Fragment key={k}>
          {k > 0 && <Txt kind="display" size={34} color={C.leaf} style={styles.arrow}>{'›'}</Txt>}
          <Animated.View entering={FadeIn.delay(120 + k * 160)} style={styles.element}>
            <ElementBadge element={e} size={42} />
            <Txt kind="bold" size={13} color={C.inkSoft} fit>{e[0].toUpperCase() + e.slice(1)}</Txt>
          </Animated.View>
        </React.Fragment>
      ))}
    </View>
  );
};

const Pulse = ({ children, style }: { children: React.ReactNode; style: object }) => {
  const t = useSharedValue(0);
  useEffect(() => {
    t.value = withRepeat(withTiming(1, { duration: 1100 }), -1, true);
  }, [t]);
  const s = useAnimatedStyle(() => ({ transform: [{ scale: 0.96 + t.value * 0.08 }] }));
  return <Animated.View pointerEvents="none" style={[style, s]}>{children}</Animated.View>;
};

const styles = StyleSheet.create({
  fill: { flex: 1 },
  center: { alignItems: 'center', gap: 9 },
  // One height for every card, so the buttons stay under the thumb.
  page: { minHeight: 396, justifyContent: 'space-between', overflow: 'hidden' },
  card: { gap: 11 },
  picture: { height: 150, alignItems: 'center', justifyContent: 'center' },
  row: { flexDirection: 'row', gap: 10, alignItems: 'center' },
  front: { marginTop: 26 },
  step: { flexDirection: 'row', alignItems: 'center', gap: 11 },
  dots: { flexDirection: 'row', justifyContent: 'center', gap: 8, paddingTop: 14, paddingBottom: 4 },
  dot: { width: 10, height: 10, borderRadius: 5, borderWidth: 2, borderColor: C.ink, backgroundColor: C.parchmentDark },
  here: { backgroundColor: C.amber, transform: [{ scale: 1.25 }] },
  wheels: { gap: 12, alignSelf: 'stretch' },
  chain: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  arrow: { marginTop: -20 },
  // Shares the width: four of a fixed size are cut off on a narrow phone.
  element: { flex: 1, alignItems: 'center' },
  bubble: { position: 'absolute', left: -23, top: -23 },
  mask: { position: 'absolute', right: -24, top: -16 },
  snare: { position: 'absolute', left: -8, top: -8 },
  trough: { width: 130, height: 14, borderRadius: 7, borderWidth: 2, borderColor: C.ink, backgroundColor: '#24130b', overflow: 'hidden' },
  health: { height: '100%', borderRadius: 5 },
});
