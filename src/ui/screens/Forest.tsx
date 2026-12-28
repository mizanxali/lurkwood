import React, { memo, useEffect, useMemo, useState } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  FadeIn, FadeOut, useAnimatedReaction, useAnimatedStyle, useSharedValue, withDecay, withTiming, type SharedValue,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { scheduleOnRN } from 'react-native-worklets';
import { isWanted, trainerLevel, type Save } from '../../core/save';
import { tuning } from '../../core/tuning';
import { useGame } from '../../state/context';
import type { NearbyTrainer, Range } from '../../state/types';
import { Art } from '../art/Art';
import { Board } from '../kit/Board';
import { Btn, Tap } from '../kit/Btn';
import { Txt } from '../kit/Txt';
import { assign, BANDS, layOut, lookTo, nearest, noSpots, panTo, WORLD, type Group, type Spots } from '../logic/clearing';
import { countdown } from '../logic/format';
import { go } from '../nav';
import { ForestCanvas } from '../scene/ForestCanvas';
import { C } from '../theme';
import { WildCard } from './WildCard';

/** Changes only when something in the picture does, not with every tick of the clock. */
const markOf = (near: readonly NearbyTrainer[]) =>
  JSON.stringify(near.map(t => [
    t.address, t.alias, t.level, t.range, t.wanted, t.mercy,
    t.creatures.map(c => [c.id, c.species, c.level, c.rarity, c.starter, c.bubble, c.raided, c.revenge]),
  ]));

/** Height of the row of buttons at the bottom. */
const NAV = 76;

/** Outlives the screen, so that a look into the den does not reshuffle the clearing. */
const kept: { spots: Spots; pan: number | null } = { spots: noSpots(), pan: null };

export const Forest = () => {
  const { view, actions } = useGame();
  const { width: w, height: h } = useWindowDimensions();
  const safe = useSafeAreaInsets();
  const save = view.save!;
  const [picked, setPicked] = useState<{ who: string; id: string } | null>(null);

  const mark = markOf(view.nearby);
  const groups = useMemo(() => {
    kept.spots = assign(kept.spots, view.nearby);
    return layOut(view.nearby, kept.spots, w, h, h - NAV - Math.max(12, safe.bottom + 4));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mark, w, h]);

  const max = (WORLD - 1) * w;
  const [start] = useState(() => kept.pan ?? (groups.length ? panTo(nearest(groups)!, w) : max / 2));
  const pan = useSharedValue(start);
  const touched = useSharedValue(false);
  const from = useSharedValue(0);
  const drag = useMemo(() => Gesture.Pan().activeOffsetX([-10, 10])
    .onStart(() => {
      from.value = pan.value;
      touched.value = true;
    })
    .onUpdate(e => {
      const p = from.value - e.translationX;
      // Past the edge the forest pulls back.
      pan.value = p < 0 ? p * 0.3 : p > max ? max + (p - max) * 0.3 : p;
    })
    .onEnd(e => {
      if (pan.value < 0 || pan.value > max) pan.value = withTiming(pan.value < 0 ? 0 : max, { duration: 260 });
      else pan.value = withDecay({ velocity: -e.velocityX, clamp: [0, max], deceleration: 0.996 });
    }), [from, pan, max, touched]);

  // Until a finger takes over, look at whoever is nearest. They change places
  // while the radio makes up its mind about how far away they are.
  const target = nearest(groups);
  const goal = target ? panTo(target, w) : null;
  useEffect(() => {
    if (goal !== null && !touched.value) pan.value = withTiming(goal, { duration: 800 });
  }, [goal, pan, touched]);
  useEffect(() => () => {
    // Someone who never dragged gets the nearest trainer again next time.
    kept.pan = touched.value ? pan.value : null;
  }, [pan, touched]);

  const [sign, setSign] = useState<-1 | 0 | 1>(0);
  const at = useMemo(() => groups.map(g => ({ x: g.x, pan: BANDS[g.range].pan })), [groups]);
  useAnimatedReaction(() => lookTo(at, pan.value, w), (now, was) => {
    if (now !== was) scheduleOnRN(setSign, now);
  });

  const trainer = picked && view.nearby.find(t => t.address === picked.who);
  const wild = trainer?.creatures.find(c => c.id === picked?.id);
  const ready = save.eggs.filter(e => e.hatchAt <= view.now).length;
  const quiet = view.mesh === 'on' && view.nearby.length === 0 && !view.busy;

  return (
    <View style={StyleSheet.absoluteFill}>
      <GestureDetector gesture={drag}>
        <View style={StyleSheet.absoluteFill}>
          <ForestCanvas groups={groups} pan={pan} w={w} h={h} />
          {(['far', 'mid', 'near'] as const).map(r => (
            <Marks key={r} range={r} groups={groups} pan={pan} onPick={(who, id) => setPicked({ who, id })} />
          ))}
        </View>
      </GestureDetector>

      <Hud save={save} now={view.now} top={safe.top} />
      <MeshSign top={safe.top + 104} />

      {sign !== 0 && target && (
        <Signpost
          key={sign} side={sign} name={target.trainer.alias} top={h * 0.44}
          onPress={() => {
            pan.value = withTiming(panTo(target, w), { duration: 700 });
          }}
        />
      )}

      {quiet && (
        <Animated.View entering={FadeIn.delay(300)} style={[styles.quiet, { top: h * 0.36 }]} pointerEvents="box-none">
          <Board look="parchment" radius={20} inner={styles.quietIn}>
            <Txt kind="display" size={23} center>It is quiet here</Txt>
            <Txt size={17} center color={C.inkSoft}>
              Only moss and one judgemental squirrel. Find someone else with Lurkwood and watch what follows them.
            </Txt>
            <Btn label="Spar with a shadow" icon="spar" hue="green" onPress={actions.spar} />
          </Board>
        </Animated.View>
      )}

      <View style={[styles.nav, { paddingBottom: Math.max(12, safe.bottom + 4) }]} pointerEvents="box-none">
        <NavBtn icon="den" label="Den" badge={ready} onPress={() => go({ at: 'den' })} />
        {!quiet && <NavBtn icon="spar" label="Spar" onPress={actions.spar} />}
        <NavBtn icon="journal" label="Journal" onPress={() => go({ at: 'journal' })} />
      </View>

      {trainer && wild && (
        <WildCard trainer={trainer} wild={wild} onClose={() => setPicked(null)} />
      )}
    </View>
  );
};

/** Points at somebody standing out of sight. */
const Signpost = ({ side, name, top, onPress }: { side: -1 | 1; name: string; top: number; onPress: () => void }) => (
  <Animated.View entering={FadeIn.delay(250)} exiting={FadeOut.duration(120)} style={[styles.post, { top }, side < 0 ? styles.postLeft : styles.postRight]}>
    <Tap a11y={`${name} is over there`} onPress={onPress}>
      <Board radius={14} inner={[styles.postIn, side > 0 && styles.turned]}>
        <Art name="back" size={28} style={side > 0 ? styles.mirror : undefined} />
        <Txt kind="display" size={17} color={C.cream} drop lines={1} style={styles.alias}>{name}</Txt>
      </Board>
    </Tap>
  </Animated.View>
);

const NavBtn = ({ icon, label, badge = 0, onPress }: { icon: string; label: string; badge?: number; onPress: () => void }) => (
  <Tap a11y={badge ? `${label}, ${badge} waiting` : label} onPress={onPress} style={styles.navBtn}>
    <Board radius={20} inner={styles.navIn}>
      <Art name={icon} size={38} />
      <Txt kind="display" size={16} color={C.cream} drop>{label}</Txt>
    </Board>
    {badge > 0 && <View style={styles.badge}><Txt kind="display" size={14} color={C.cream}>{badge}</Txt></View>}
  </Tap>
);

/** Boards and marks that ride along with one band of the canvas, and take the taps. */
const Marks = memo(({ range, groups, pan, onPick }: {
  range: Range; groups: Group[]; pan: SharedValue<number>; onPick: (who: string, id: string) => void;
}) => {
  const by = BANDS[range].pan;
  const move = useAnimatedStyle(() => ({ transform: [{ translateX: -pan.value * by }] }));
  const k = range === 'near' ? 1 : range === 'mid' ? 0.85 : 0.72;
  return (
    <Animated.View style={[StyleSheet.absoluteFill, move]} pointerEvents="box-none">
      {groups.filter(g => g.range === range).map(g => (
        <View key={g.trainer.address} pointerEvents="box-none" style={StyleSheet.absoluteFill}>
          <View pointerEvents="none" style={[styles.name, { left: g.x - 110, top: boardTop(g, k) }]}>
            <Board look="dark" radius={12} edge={2.5} inner={styles.nameIn}>
              {g.trainer.wanted && <Art name="heat" size={20 * k + 4} />}
              <Txt kind="display" size={13 + 5 * k} color={C.cream} lines={1} style={styles.alias}>{g.trainer.alias}</Txt>
              <View style={styles.lv}><Txt kind="bold" size={11 + 3 * k} color={C.ink}>{g.trainer.level}</Txt></View>
            </Board>
          </View>
          {g.standing.map(s => {
            const box = Math.max(44, s.size * 0.7);
            const mark = s.creature.revenge ? 'revenge' : s.creature.starter ? 'crown' : null;
            return (
              <Tap
                key={s.id} a11y={`${g.trainer.alias}'s level ${s.creature.level} Snatchling`} onPress={() => onPick(g.trainer.address, s.id)}
                style={{ position: 'absolute', left: s.x - box / 2, top: s.y - s.size * 0.8, width: box, height: s.size * 0.84 }}>
                {mark && <Art name={mark} size={mark === 'revenge' ? 44 * k : 32 * k} style={mark === 'revenge' ? styles.grudge : styles.mark} />}
                {s.creature.raided && <Art name="snare" size={34 * k} style={styles.mark} />}
                <View style={styles.level}><Txt kind="display" size={11 + 3 * k} color={C.cream} drop>{`Lv ${s.creature.level}`}</Txt></View>
              </Tap>
            );
          })}
        </View>
      ))}
    </Animated.View>
  );
});

/** The middle row wears its board below its feet, where it cannot cover those further back. */
const boardTop = (g: Group, k: number) => {
  if (g.range === 'mid') return Math.max(...g.standing.map(s => s.y)) + 26;
  const marked = g.standing.some(s => s.creature.starter || s.creature.revenge);
  return g.top - 46 * k - (marked ? 24 * k : 0);
};

const Hud = memo(({ save, now, top }: { save: Save; now: number; top: number }) => {
  const missing = save.snares < tuning.snareMax;
  const left = save.snareAt + tuning.snareRefillMs - now;
  const wanted = isWanted(save.heat);
  return (
    <View style={[styles.hud, { top: top + 6 }]} pointerEvents="box-none">
      <View style={styles.row}>
        <Tap a11y={`${save.alias}, trainer level ${trainerLevel(save)}. Open the journal.`} onPress={() => go({ at: 'journal' })} style={styles.who}>
          <Board radius={16} inner={styles.whoIn}>
            <View style={styles.rank}><Txt kind="display" size={18} color={C.cream} drop>{trainerLevel(save)}</Txt></View>
            <Txt kind="display" size={18} color={C.cream} drop fit style={styles.alias}>{save.alias}</Txt>
          </Board>
        </Tap>
        <Board radius={16} inner={styles.pill}>
          <Art name="berry" size={26} />
          <Txt kind="display" size={18} color={C.cream} drop>{save.berries}</Txt>
        </Board>
      </View>
      <View style={styles.row} pointerEvents="none">
        <Board look="dark" radius={16} edge={2.5} inner={styles.pill}>
          {Array.from({ length: tuning.snareMax }, (_, i) => <Art key={i} name="snare" size={27} dim={i >= save.snares} />)}
          {missing && <Txt kind="bold" size={15} color={C.parchmentDark} style={styles.timer}>{countdown(left)}</Txt>}
        </Board>
        {save.heat > 0 && (
          <Board look="dark" radius={16} edge={2.5} inner={styles.pill}>
            <Art name="heat" size={26} />
            <View style={styles.heat}>
              <View style={[styles.heatIn, { width: `${save.heat}%` }]} />
            </View>
            {wanted && <Txt kind="display" size={14} color="#ffb545" drop>Wanted</Txt>}
          </Board>
        )}
      </View>
    </View>
  );
});

const MeshSign = ({ top }: { top: number }) => {
  const { view, actions } = useGame();
  const { mesh } = view;
  if (mesh === 'on') return null;
  const [line, help] = mesh === 'no-permission' ? ['Bluetooth is off limits', 'Allow it in Settings, then try again.']
    : mesh === 'error' ? ['The forest is not answering', 'Is Bluetooth switched on?']
      : ['Listening to the forest...', ''];
  return (
    <View style={[styles.mesh, { top }]} pointerEvents="box-none">
      <Board look="parchment" radius={16} inner={styles.meshIn}>
        <Art name="signal" size={26} style={styles.signal} />
        <View style={styles.meshText}>
          <Txt kind="bold" size={16}>{line}</Txt>
          {!!help && <Txt size={15} color={C.inkSoft}>{help}</Txt>}
        </View>
        {!!help && <Btn label="Retry" size="small" hue="green" onPress={actions.retryMesh} />}
      </Board>
    </View>
  );
};

const styles = StyleSheet.create({
  quiet: { position: 'absolute', left: 26, right: 26 },
  quietIn: { padding: 18, gap: 10 },
  post: { position: 'absolute', maxWidth: 170 },
  postLeft: { left: -4 },
  postRight: { right: -4 },
  postIn: { flexDirection: 'row', alignItems: 'center', gap: 7, minHeight: 44, paddingHorizontal: 12 },
  turned: { flexDirection: 'row-reverse' },
  mirror: { transform: [{ scaleX: -1 }] },
  nav: { position: 'absolute', left: 14, right: 14, bottom: 0, flexDirection: 'row', gap: 10 },
  navBtn: { flex: 1 },
  navIn: { alignItems: 'center', paddingTop: 7, paddingBottom: 8 },
  badge: {
    position: 'absolute', top: -7, right: -3, minWidth: 27, height: 27, borderRadius: 14, borderWidth: 2.5, borderColor: C.ink,
    backgroundColor: C.red, alignItems: 'center', justifyContent: 'center',
  },
  name: { position: 'absolute', width: 220, alignItems: 'center' },
  nameIn: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingLeft: 9, paddingRight: 6, paddingVertical: 3 },
  alias: { flexShrink: 1 },
  lv: { minWidth: 22, borderRadius: 11, backgroundColor: C.glow, borderWidth: 2, borderColor: C.ink, alignItems: 'center', paddingHorizontal: 4 },
  grudge: { alignSelf: 'center', marginTop: -26 },
  mark: { alignSelf: 'center', marginTop: -16 },
  level: { position: 'absolute', bottom: -20, left: 0, right: 0, alignItems: 'center' },
  hud: { position: 'absolute', left: 12, right: 12, gap: 8 },
  row: { flexDirection: 'row', justifyContent: 'space-between', gap: 8 },
  who: { flexShrink: 1 },
  whoIn: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingRight: 14, paddingLeft: 5, height: 40 },
  rank: {
    width: 32, height: 32, borderRadius: 16, borderWidth: 2.5, borderColor: C.ink, alignItems: 'center', justifyContent: 'center',
    backgroundImage: 'linear-gradient(180deg, #a9d65a, #3f8a3a)',
  },
  pill: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 10, height: 38 },
  timer: { marginLeft: 3 },
  heat: { width: 58, height: 11, borderRadius: 6, borderWidth: 2, borderColor: C.ink, backgroundColor: '#24130b', overflow: 'hidden' },
  heatIn: { height: '100%', backgroundImage: 'linear-gradient(90deg, #ffb545, #d8432b)' },
  mesh: { position: 'absolute', left: 20, right: 20 },
  meshIn: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 10, minHeight: 48 },
  meshText: { flex: 1 },
  signal: { backgroundColor: C.leaf, borderRadius: 8 },
});
