import React, { memo, useEffect, useState } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withRepeat, withSequence, withTiming } from 'react-native-reanimated';
import { elementOf, nameOf, type Creature } from '../../core/creature';
import { capacity, creatureOf, type Egg } from '../../core/save';
import { MAX_ROAMING } from '../../core/tuning';
import { useGame } from '../../state/context';
import { Art } from '../art/Art';
import { Face } from '../kit/Bits';
import { Board } from '../kit/Board';
import { Tap } from '../kit/Btn';
import { Screen } from '../kit/Screen';
import { Txt } from '../kit/Txt';
import { countdown } from '../logic/format';
import { back, go } from '../nav';
import { Hatching } from '../overlays/Moments';
import { C } from '../theme';

export const Den = () => {
  const { view, actions } = useGame();
  const { width } = useWindowDimensions();
  const [born, setBorn] = useState<Creature | null>(null);
  const save = view.save!;
  const roaming = save.roaming.map(id => creatureOf(save, id)).filter((c): c is Creature => !!c);
  const resting = save.creatures.filter(c => !save.roaming.includes(c.id));
  const cols = 3;
  const cell = Math.floor((width - 28 - 30 - (cols - 1) * 12) / cols);
  const open = (id: string) => go({ at: 'creature', id, from: 'den' });

  return (
    <>
      <Screen title="Den" onBack={back} right={<Berries n={save.berries} />}>
        <Board inner={styles.board}>
          <Head title="Out roaming" note="They earn berries and learn, but they can be stolen." />
          <View style={styles.grid}>
            {Array.from({ length: MAX_ROAMING }, (_, i) => {
              const c = roaming[i];
              if (!c) {
                return (
                  <View key={i} style={[styles.hole, { width: cell, height: cell }]}>
                    <Art name="paw" size={34} dim />
                    <Txt size={14} center color={C.parchmentDark}>Free spot</Txt>
                  </View>
                );
              }
              return <Cell key={c.id} c={c} size={cell} lead={i === 0} bubble={(save.bubbles[c.id] ?? 0) > view.now} raided={save.hosted?.creatureId === c.id} onPress={open} />;
            })}
          </View>
        </Board>

        {save.eggs.length > 0 && (
          <Board inner={styles.board}>
            <Head title="Nest" note="Every new face you meet leaves an egg." />
            <View style={styles.grid}>
              {save.eggs.map(e => (
                <EggCell key={e.id} egg={e} left={e.hatchAt - view.now} size={cell} onHatch={() => {
                  const c = actions.hatch(e.id);
                  if (c) setBorn(c);
                }} />
              ))}
            </View>
          </Board>
        )}

        <Board inner={styles.board}>
          <Head title="Safe and snoring" note={`${save.creatures.length} of ${capacity(save)} beds taken.`} />
          {resting.length === 0
            ? <Txt size={16} center color={C.parchmentDark} style={styles.none}>Everyone is out. Suspiciously tidy in here.</Txt>
            : <View style={styles.grid}>{resting.map(c => <Cell key={c.id} c={c} size={cell} onPress={open} />)}</View>}
        </Board>
      </Screen>
      {born && <Hatching c={born} onClose={() => setBorn(null)} onVisit={() => {
        setBorn(null);
        open(born.id);
      }} />}
    </>
  );
};

export const Berries = ({ n }: { n: number }) => (
  <Board look="dark" radius={14} edge={2.5} inner={styles.berries}>
    <Art name="berry" size={24} />
    <Txt kind="display" size={17} color={C.cream} drop>{n}</Txt>
  </Board>
);

const Head = ({ title, note }: { title: string; note: string }) => (
  <View>
    <Txt kind="display" size={21} color={C.cream} drop>{title}</Txt>
    <Txt size={15} color={C.parchmentDark}>{note}</Txt>
  </View>
);

const Cell = memo(({ c, size, lead, bubble, raided, onPress }: {
  c: Creature; size: number; lead?: boolean; bubble?: boolean; raided?: boolean; onPress: (id: string) => void;
}) => (
  <Tap a11y={`${nameOf(c)}, level ${c.level}${lead ? ', leads the team' : ''}`} onPress={() => onPress(c.id)} style={{ width: size }}>
    <Face species={c.species} level={c.level} rarity={c.rarity} element={elementOf(c)} size={size} />
    {bubble && <Art name="bubble" size={size * 1.06} style={[styles.bubble, { left: -size * 0.03, top: -size * 0.03 }]} />}
    {(lead || c.starter) && <Art name={lead ? 'star' : 'crown'} size={size * 0.3} style={styles.lead} />}
    {raided && <Art name="snare" size={size * 0.36} style={styles.raided} />}
    <Txt kind="display" size={15} center color={C.cream} drop fit style={styles.name}>{nameOf(c)}</Txt>
    <View style={styles.lowRow}>
      <Txt kind="bold" size={14} color={C.glow} drop>{`Lv ${c.level}`}</Txt>
      <Art name="heart" size={14} />
      <Txt kind="bold" size={14} color={C.cream} drop>{c.loyalty}</Txt>
    </View>
  </Tap>
));

const EggCell = ({ egg, left, size, onHatch }: { egg: Egg; left: number; size: number; onHatch: () => void }) => {
  const ready = left <= 0;
  const rock = useSharedValue(0);
  useEffect(() => {
    rock.value = withRepeat(
      withSequence(...(ready ? [7, -7, 5, -5, 0] : [2, -2, 0]).map(a => withTiming(a, { duration: ready ? 80 : 420 })), withTiming(0, { duration: ready ? 500 : 1800 })), -1,
    );
  }, [ready, rock]);
  const move = useAnimatedStyle(() => ({ transform: [{ translateY: size * 0.3 }, { rotate: `${rock.value}deg` }, { translateY: -size * 0.3 }] }));
  return (
    <Tap a11y={ready ? 'Hatch this egg' : `Egg, ready in ${countdown(left)}`} disabled={!ready} onPress={onHatch} style={{ width: size }}>
      <View style={[styles.nest, { width: size, height: size }, ready && styles.nestReady]}>
        <Animated.View style={move}><Art name={ready ? 'egg-cracked' : 'egg'} size={size * 0.86} /></Animated.View>
      </View>
      <Txt kind="display" size={16} center color={ready ? C.glow : C.cream} drop style={styles.name}>{ready ? 'Tap it!' : countdown(left)}</Txt>
      <Txt size={14} center color={C.parchmentDark} lines={1}>{egg.from ? `From ${egg.from}` : 'A gift'}</Txt>
    </Tap>
  );
};

const styles = StyleSheet.create({
  board: { padding: 12, paddingBottom: 14, gap: 12 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, rowGap: 14 },
  hole: {
    borderRadius: 16, borderWidth: 2.5, borderStyle: 'dashed', borderColor: 'rgba(244,230,193,0.45)', backgroundColor: 'rgba(30,14,6,0.35)',
    alignItems: 'center', justifyContent: 'center', gap: 2,
  },
  none: { paddingVertical: 16 },
  name: { marginTop: 5 },
  lowRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4 },
  lead: { position: 'absolute', top: -8, left: -8 },
  raided: { position: 'absolute', top: -8, right: -8 },
  bubble: { position: 'absolute' },
  nest: { borderRadius: 16, borderWidth: 2.5, borderColor: C.ink, backgroundImage: 'linear-gradient(180deg, #4c2f1c, #2c180d)', alignItems: 'center', justifyContent: 'center' },
  nestReady: { backgroundImage: 'radial-gradient(circle, #ffd98a, #b5702a)' },
  berries: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 8, height: 36 },
});
