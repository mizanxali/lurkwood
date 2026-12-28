import React, { memo, useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, {
  FadeIn, SlideInDown, SlideInUp, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withSequence, withSpring, withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { canUse, legalActions, type Action, type Fighter } from '../../core/battle';
import { elementOf, formOf, nameOf, skillsOf } from '../../core/creature';
import { matchup } from '../../core/elements';
import { isRestless } from '../../core/save';
import { RELICS } from '../../core/relics';
import type { Skill } from '../../core/skills';
import { playSfx, playVoice } from '../../sound';
import { useGame } from '../../state/context';
import type { LiveBattle } from '../../state/types';
import { Art } from '../art/Art';
import { Bar, hpColor } from '../kit/Bar';
import { ElementBadge, Face } from '../kit/Bits';
import { Board } from '../kit/Board';
import { Btn, Tap, usePress } from '../kit/Btn';
import { Popup } from '../kit/Sheet';
import { Chunky, Txt } from '../kit/Txt';
import { verdictOf } from '../logic/ending';
import { oddsOf } from '../logic/raid';
import { BattleCanvas, type Spot } from '../scene/BattleCanvas';
import { C, ELEMENT } from '../theme';
import { useDirector, type Pop } from './useDirector';

export const Battle = ({ battle }: { battle: LiveBattle }) => {
  const { actions } = useGame();
  const { width: w, height: h } = useWindowDimensions();
  const safe = useSafeAreaInsets();
  const d = useDirector(battle, w, h);
  const [swapping, setSwapping] = useState(false);
  const { state, mySide } = battle;
  const theirs = mySide === 0 ? 1 : 0;
  const me = state.teams[mySide][d.shown.active[mySide]];
  const foe = state.teams[theirs][d.shown.active[theirs]];
  const over = !!state.ending && !d.playing;
  const locked = d.playing || battle.waiting || !!state.ending;
  const legal = useMemo(() => (locked ? [] : legalActions(state, mySide)), [locked, state, mySide]);
  const can = (t: Action['t'], i?: number) => legal.some(a => a.t === t && (i === undefined || ('i' in a && a.i === i)));

  useEffect(() => {
    if (locked) setSwapping(false);
  }, [locked]);

  const act = (a: Action) => {
    setSwapping(false);
    actions.act(a);
  };
  const line = d.line || (battle.waiting ? `${battle.foeAlias} is thinking...` : over || state.round > 0 ? '' : opener(battle, nameOf(foe.c)));

  return (
    <View style={StyleSheet.absoluteFill}>
      <BattleCanvas
        w={w} h={h} clock={d.clock} me={me.c} foe={foe.c} myRig={d.myRig} foeRig={d.foeRig} shadowFoe={battle.kind === 'spar'}
        bursts={d.bursts} bolt={d.bolt} snare={d.snare} shake={d.shake} white={d.white}
      />
      <View style={[styles.plaques, { top: safe.top + 6 }]} pointerEvents="none">
        <Plaque f={me} hp={d.shown.hp[mySide][d.shown.active[mySide]]} burn={d.shown.burn[mySide][d.shown.active[mySide]]} stunned={d.shown.stunned[mySide][d.shown.active[mySide]]} owner="You" left={d.shown.hp[mySide]} />
        <Plaque f={foe} hp={d.shown.hp[theirs][d.shown.active[theirs]]} burn={d.shown.burn[theirs][d.shown.active[theirs]]} stunned={d.shown.stunned[theirs][d.shown.active[theirs]]} owner={battle.foeAlias} left={d.shown.hp[theirs]} foe />
      </View>
      {!!line && (
        <Animated.View key={line} entering={FadeIn.duration(130)} style={[styles.line, { top: safe.top + 118 }]} pointerEvents="none">
          <Board look="parchment" radius={14} edge={2.5} inner={styles.lineIn}>
            <Txt kind="display" size={18} center>{line}</Txt>
          </Board>
        </Animated.View>
      )}
      <View style={StyleSheet.absoluteFill} pointerEvents="none">
        {d.pops.map(p => <PopText key={p.id} p={p} at={d.spots[p.side]} />)}
      </View>

      <Animated.View entering={SlideInDown.springify().damping(16).stiffness(140)} style={styles.bar}>
        <Board radius={24} style={styles.barBoard} inner={[styles.barIn, { paddingBottom: Math.max(14, safe.bottom + 4) }]}>
          <View style={styles.skills}>
            {skillsOf(me.c).map((s, i) => (
              <SkillBtn
                key={s.id} f={me} slot={i} skill={s} foe={foe} enabled={can('skill', i)} waiting={locked}
                onPress={() => act({ t: 'skill', i })} onHold={() => d.setLine(s.blurb)}
              />
            ))}
          </View>
          <View style={styles.acts}>
            {battle.kind === 'defence' ? (
              <Board look="dark" radius={16} edge={2.5} flat style={styles.theirs} inner={styles.theirsIn}>
                <Txt kind="bold" size={15} color={C.parchmentDark} lines={1} style={styles.owner}>{`${battle.foeAlias}'s snares`}</Txt>
                {Array.from({ length: state.setup.snares }, (_, i) => <Art key={i} name="snare" size={26} dim={i >= state.snares} />)}
              </Board>
            ) : state.teams[mySide].length > 1 && (
              <Btn label="Swap" icon="swap" hue="wood" disabled={!can('swap')} onPress={() => setSwapping(true)} style={styles.act} />
            )}
            {battle.kind === 'raid' && <SnareBtn battle={battle} enabled={can('snare')} onPress={() => act({ t: 'snare' })} />}
            <Leave battle={battle} enabled={can('flee')} onFlee={() => act({ t: 'flee' })} onLeave={actions.closeBattle} over={over} />
          </View>
        </Board>
      </Animated.View>

      {swapping && (
        <Popup title="Send in" onClose={() => setSwapping(false)}>
          <View style={styles.team}>
            {state.teams[mySide].map((f, i) => (
              <Tap key={f.c.id} a11y={`Send in ${nameOf(f.c)}`} disabled={!can('swap', i)} onPress={() => act({ t: 'swap', i })}>
                <View style={[styles.mate, !can('swap', i) && styles.off]}>
                  <Face species={f.c.species} level={f.c.level} rarity={f.c.rarity} element={elementOf(f.c)} size={62} />
                  <View style={styles.grow}>
                    <Txt kind="display" size={18}>{nameOf(f.c)}</Txt>
                    <Bar value={f.hp / f.stats.hp} color={hpColor(f.hp / f.stats.hp)[0]} light={hpColor(f.hp / f.stats.hp)[1]} />
                    <Txt size={15} color={C.inkSoft}>
                      {i === state.active[mySide] ? 'Out there now' : f.hp > 0 ? `${f.hp} of ${f.stats.hp} health, level ${f.c.level}` : 'Fast asleep'}
                    </Txt>
                  </View>
                </View>
              </Tap>
            ))}
          </View>
        </Popup>
      )}
      {over && <Ending battle={battle} me={me} foe={foe} />}
    </View>
  );
};

const opener = (b: LiveBattle, foe: string) =>
  b.kind === 'raid' ? `Wear ${foe} down, then snare it`
    : b.kind === 'defence' ? `${b.foeAlias} is here. Hold on!`
      : b.kind === 'spar' ? 'A shadow steps out of the trees' : `${b.foeAlias} sends ${foe}`;

// Plaques ---------------------------------------------------------------------

const Plaque = memo(({ f, hp, burn, stunned, owner, left, foe }: {
  f: Fighter; hp: number; burn: number; stunned: boolean; owner: string; left: number[]; foe?: boolean;
}) => {
  const part = hp / f.stats.hp;
  const [color, light] = hpColor(part);
  return (
    <Animated.View entering={SlideInUp.springify().damping(15).delay(foe ? 160 : 60)} style={styles.plaque}>
      <Board radius={16} inner={styles.plaqueIn}>
        <View style={styles.plaqueTop}>
          <ElementBadge element={elementOf(f.c)} size={27} />
          <Txt kind="display" size={18} color={C.cream} drop fit style={styles.grow}>{nameOf(f.c)}</Txt>
          <Txt kind="display" size={15} color={C.glow} drop>{`Lv ${f.c.level}`}</Txt>
        </View>
        <Bar value={part} color={color} light={light} height={15} trail />
        <View style={styles.plaqueLow}>
          <Txt kind="bold" size={14} color={C.parchmentDark} lines={1} style={styles.owner}>{owner}</Txt>
          {left.length > 1 && left.map((x, i) => <View key={i} style={[styles.pip, x <= 0 && styles.pipOut]} />)}
          <View style={styles.grow} />
          <Txt kind="bold" size={14} color={C.cream}>{`${hp}/${f.stats.hp}`}</Txt>
        </View>
      </Board>
      <View style={styles.status}>
        {burn > 0 && <Chip icon="element-fire" text="Burning" color="#d8541f" />}
        {stunned && <Chip icon="star" text="Stunned" color="#7a5cc0" />}
      </View>
    </Animated.View>
  );
});

const Chip = ({ icon, text, color }: { icon: string; text: string; color: string }) => (
  <Animated.View entering={FadeIn} style={[styles.chip, { backgroundColor: color }]}>
    <Art name={icon} size={17} />
    <Txt kind="display" size={13} color={C.cream} drop>{text}</Txt>
  </Animated.View>
);

const PopText = memo(({ p, at }: { p: Pop; at: Spot }) => {
  const y = useSharedValue(0);
  const k = useSharedValue(0.3);
  const a = useSharedValue(1);
  useEffect(() => {
    k.value = withSequence(withTiming(1.25, { duration: 110 }), withSpring(1, { damping: 9, stiffness: 260 }));
    y.value = withTiming(-44, { duration: 1000 });
    a.value = withDelay(760, withTiming(0, { duration: 260 }));
  }, [k, y, a]);
  const move = useAnimatedStyle(() => ({ opacity: a.value, transform: [{ translateY: y.value }, { scale: k.value }] }));
  const side = p.id % 2 ? -1 : 1;
  return (
    <Animated.View style={[styles.pop, { left: at.x - 110 + (p.lift ? 0 : side * 14), top: at.y - at.size * 0.66 - p.lift * 44 }, move]}>
      <Chunky size={p.size} color={p.color}>{p.text}</Chunky>
    </Animated.View>
  );
});

// The bar ----------------------------------------------------------------------

const kindIcon = (s: Skill) => (s.kind === 'physical' ? 'claw' : s.kind === 'support' ? 'plus' : null);

const SkillBtn = memo(({ f, slot, skill, foe, enabled, waiting, onPress, onHold }: {
  f: Fighter; slot: number; skill: Skill; foe: Fighter; enabled: boolean; waiting: boolean; onPress: () => void; onHold: () => void;
}) => {
  const press = usePress();
  const element = elementOf(f.c);
  const lockedAt = f.c.level < skill.unlock ? skill.unlock : 0;
  const cool = f.cooldowns[slot];
  const plain = skill.kind === 'physical';
  const t = plain ? { main: '#a9744a', light: '#dcb27e', dark: '#5f3a20' } : ELEMENT[element];
  const usable = canUse(f, slot);
  const edge = skill.kind === 'elemental' ? matchup(element, elementOf(foe.c)) : 100;
  const face = useAnimatedStyle(() => ({ transform: [{ translateY: press.down.value * 4 }, { scale: 1 - press.down.value * 0.025 }] }));
  const icon = kindIcon(skill);
  const name = skill.names[formOf(f.c.level)];
  return (
    <Pressable
      accessibilityRole="button" accessibilityState={{ disabled: !enabled }} accessibilityHint={skill.blurb}
      accessibilityLabel={lockedAt ? `${name}, unlocks at level ${lockedAt}` : cool ? `${name}, ready in ${cool} rounds` : name}
      disabled={!enabled && !waiting && !lockedAt && !cool} onPress={enabled ? onPress : undefined} onLongPress={onHold}
      onPressIn={enabled ? press.onPressIn : undefined} onPressOut={press.onPressOut} style={styles.skill}>
      <View style={[styles.skillBase, { backgroundColor: t.dark }]} />
      <Animated.View style={[styles.skillFace, { backgroundImage: `linear-gradient(180deg, ${t.light}, ${t.main} 45%, ${t.main})` }, face, !usable && styles.spent, waiting && usable && styles.wait]}>
        <View style={styles.gloss} />
        {icon ? <Art name={icon} size={32} /> : <ElementBadge element={element} size={34} />}
        <View style={styles.grow}>
          <Txt kind="display" size={17} color={C.cream} drop fit>{name}</Txt>
          <View style={styles.power}>
            <Txt kind="bold" size={14} color={C.cream} drop>
              {skill.power ? `Power ${skill.power}${skill.hits ? ` x${skill.hits[0]}-${skill.hits[1]}` : ''}` : 'Trick'}
            </Txt>
            {edge > 100 && <Txt kind="display" size={13} color="#fff2a8" drop>Super</Txt>}
            {edge < 100 && <Txt kind="display" size={13} color="#e1e8f2" drop>Weak</Txt>}
          </View>
        </View>
      </Animated.View>
      {(!!lockedAt || cool > 0) && (
        <View style={styles.cover} pointerEvents="none">
          <Art name={lockedAt ? 'lock' : 'clock'} size={24} />
          <Txt kind="display" size={18} color={C.cream} drop>{lockedAt ? `Level ${lockedAt}` : `${cool}`}</Txt>
        </View>
      )}
    </Pressable>
  );
});

/** The odds as a filling meter and one honest word. */
const SnareBtn = ({ battle, enabled, onPress }: { battle: LiveBattle; enabled: boolean; onPress: () => void }) => {
  const odds = oddsOf(battle.state);
  const beat = useSharedValue(1);
  const hot = odds.part >= 0.5 && enabled;
  useEffect(() => {
    beat.value = hot ? withRepeat(withSequence(withTiming(1.05, { duration: 300 }), withTiming(1, { duration: 340 })), -1) : withTiming(1);
  }, [hot, beat]);
  const pulse = useAnimatedStyle(() => ({ transform: [{ scale: beat.value }] }));
  const color = odds.part < 0.3 ? C.red : odds.part < 0.5 ? '#e89a1f' : '#58b13c';
  return (
    <View style={styles.snare}><Animated.View style={pulse}>
      <Btn
        icon="snare" hue="gold" disabled={!enabled} onPress={onPress}
        a11y={`Throw a snare. ${battle.state.snares} left. Odds: ${odds.word}`}
        extra={(
          <View style={styles.odds}>
            <View style={styles.oddsRow}>
              <Txt kind="display" size={18} color={enabled ? '#4a2208' : C.cream} fit style={styles.grow}>{odds.word}</Txt>
              <Txt kind="display" size={15} color={enabled ? '#4a2208' : C.cream}>{`x${battle.state.snares}`}</Txt>
            </View>
            <Bar value={odds.part} color={color} height={9} />
          </View>
        )}
      />
    </Animated.View></View>
  );
};

/** Asks once more in its own label, so a stray thumb does not end the hunt. */
const Leave = ({ battle, enabled, onFlee, onLeave, over }: {
  battle: LiveBattle; enabled: boolean; onFlee: () => void; onLeave: () => void; over: boolean;
}) => {
  const [sure, setSure] = useState(false);
  useEffect(() => {
    if (!sure) return;
    const t = setTimeout(() => setSure(false), 2200);
    return () => clearTimeout(t);
  }, [sure]);
  const defence = battle.kind === 'defence';
  // Whoever waits for another phone must always have a way out.
  const open = defence || battle.waiting ? !over : enabled;
  return (
    <Btn
      label={sure ? 'Sure?' : defence ? 'Leave' : 'Flee'} icon={sure ? undefined : 'flee'} hue={sure ? 'red' : 'wood'} disabled={!open} style={styles.act}
      onPress={() => {
        if (!sure) return setSure(true);
        setSure(false);
        if (enabled) onFlee();
        else onLeave();
      }}
    />
  );
};

// The end ------------------------------------------------------------------------

const Ending = ({ battle, me, foe }: { battle: LiveBattle; me: Fighter; foe: Fighter }) => {
  const { view, actions } = useGame();
  // The fight was fought with the creatures as they were; the save has moved on.
  const [grew] = useState(() => battle.state.teams[battle.mySide].flatMap(f => {
    const now = view.save?.creatures.find(c => c.id === f.c.id);
    return now && now.level > f.c.level ? [`${nameOf(f.c)} is level ${now.level} now`] : [];
  }));
  const home = battle.handOver === 'done';
  const prize = foe.c;
  useEffect(() => {
    if (!grew.length) return;
    const t = setTimeout(() => playSfx('level_up'), 900);
    return () => clearTimeout(t);
  }, [grew]);
  useEffect(() => {
    if (!home) return;
    playSfx('arrive');
    playVoice(prize.species, formOf(prize.level));
  }, [home, prize]);
  const v = verdictOf(battle, nameOf(foe.c), nameOf(me.c));
  const won = view.save?.creatures.find(c => c.id === foe.c.id);
  const homeLine = won && !isRestless(won)
    ? `${nameOf(foe.c)} is home again, and very pleased to see you.`
    : `${nameOf(foe.c)} is yours. It is sulking, and will not hide in the den until it likes you.`;
  const { spoils, handOver } = battle;
  const failed = handOver && typeof handOver === 'object' ? handOver.failed : null;
  return (
    <Popup title={failed ? 'Lost it!' : v.title} dim={0.5} footer={<Btn label={handOver === 'pending' ? 'Keep walking' : 'Back to the forest'} hue={v.tone === 'bad' ? 'wood' : 'green'} onPress={actions.closeBattle} style={styles.fill} />}>
      <View style={styles.endFace}>
        {battle.kind === 'raid' && battle.state.ending === 'caught'
          ? <Prize handOver={handOver} f={foe} />
          : <Face species={(battle.kind === 'raid' ? foe : me).c.species} level={(battle.kind === 'raid' ? foe : me).c.level} rarity={(battle.kind === 'raid' ? foe : me).c.rarity} size={92} dim={v.tone === 'bad'} />}
      </View>
      <Txt size={18} center>{failed ?? (handOver === 'done' ? homeLine : v.line)}</Txt>
      {handOver === 'pending' && <Txt kind="bold" size={16} center color={C.leaf}>Tiptoeing home with it. Stay close!</Txt>}
      {spoils && (spoils.xp > 0 || spoils.berries > 0) && (
        <View style={styles.spoils}>
          <Spoil icon="star" text={`+${spoils.xp} XP`} />
          <Spoil icon="berry" text={`+${spoils.berries}`} />
          {spoils.relic && <Spoil icon={spoils.relic} text={RELICS[spoils.relic]?.name ?? 'Relic'} />}
        </View>
      )}
      {grew.map(g => (
        <View key={g} style={styles.grew}>
          <Art name="star" size={24} />
          <Txt kind="display" size={17}>{g}</Txt>
        </View>
      ))}
    </Popup>
  );
};

const Spoil = ({ icon, text }: { icon: string; text: string }) => (
  <View style={styles.spoil}>
    <Art name={icon} size={34} />
    <Txt kind="display" size={17}>{text}</Txt>
  </View>
);

/** The shut snare, rocking until the creature is really here. */
const Prize = ({ handOver, f }: { handOver: LiveBattle['handOver']; f: Fighter }) => {
  const rock = useSharedValue(0);
  const wait = handOver === 'pending';
  useEffect(() => {
    rock.value = wait
      ? withRepeat(withSequence(withTiming(9, { duration: 90 }), withTiming(-9, { duration: 160 }), withTiming(0, { duration: 90 }), withDelay(620, withTiming(0, { duration: 1 }))), -1)
      : withTiming(0);
  }, [wait, rock]);
  const move = useAnimatedStyle(() => ({ transform: [{ rotate: `${rock.value}deg` }] }));
  if (handOver === 'done') return <Face species={f.c.species} level={f.c.level} rarity={f.c.rarity} element={elementOf(f.c)} size={110} />;
  return <Animated.View style={move}><Art name={wait ? 'snare-shut' : 'snare'} size={104} dim={!wait} /></Animated.View>;
};

const styles = StyleSheet.create({
  grow: { flex: 1 },
  fill: { flex: 1 },
  off: { opacity: 0.55 },
  plaques: { position: 'absolute', left: 8, right: 8, flexDirection: 'row', gap: 8 },
  plaque: { flex: 1 },
  plaqueIn: { padding: 8, paddingBottom: 9, gap: 4 },
  plaqueTop: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  plaqueLow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  owner: { flexShrink: 1 },
  pip: { width: 10, height: 10, borderRadius: 5, borderWidth: 1.5, borderColor: C.ink, backgroundColor: '#a9d65a' },
  pipOut: { backgroundColor: '#3a2216' },
  status: { flexDirection: 'row', gap: 5, marginTop: 7, marginLeft: 6 },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 3, borderRadius: 10, borderWidth: 2, borderColor: C.ink, paddingHorizontal: 6 },
  line: { position: 'absolute', left: 24, right: 24, alignItems: 'center' },
  lineIn: { paddingHorizontal: 16, paddingVertical: 6 },
  pop: { position: 'absolute', width: 220, alignItems: 'center' },
  bar: { position: 'absolute', left: 0, right: 0, bottom: 0 },
  barBoard: { borderBottomLeftRadius: 0, borderBottomRightRadius: 0, borderBottomWidth: 0, borderLeftWidth: 0, borderRightWidth: 0 },
  barIn: { paddingTop: 13, paddingHorizontal: 11, gap: 10 },
  skills: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  skill: { height: 60, flexBasis: '47%', flexGrow: 1 },
  skillBase: { position: 'absolute', left: 0, right: 0, top: 4, bottom: 0, borderRadius: 15, borderWidth: 2.5, borderColor: C.ink },
  skillFace: {
    position: 'absolute', left: 0, right: 0, top: 0, bottom: 5, borderRadius: 15, borderWidth: 2.5, borderColor: C.ink,
    flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 9,
  },
  spent: { opacity: 0.38 },
  wait: { opacity: 0.8 },
  gloss: { position: 'absolute', left: 7, right: 7, top: 3, height: 4, borderRadius: 3, backgroundColor: 'rgba(255,255,255,0.4)' },
  power: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  cover: { ...StyleSheet.absoluteFill as object, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5, borderRadius: 15, backgroundColor: 'rgba(26,12,6,0.5)' },
  acts: { flexDirection: 'row', gap: 8 },
  // Shares of the row, not flex weights: a long label would claim more than its own.
  act: { width: '27.5%', flexGrow: 1 },
  snare: { width: '40%' },
  theirs: { width: '64%', height: 48 },
  theirsIn: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5, paddingHorizontal: 10 },
  oddsRow: { flexDirection: 'row', alignItems: 'baseline', gap: 4 },
  odds: { flex: 1, gap: 1 },
  team: { gap: 10 },
  mate: { flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 66 },
  endFace: { alignItems: 'center', marginBottom: 10 },
  spoils: { flexDirection: 'row', justifyContent: 'center', gap: 16, marginTop: 12 },
  grew: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, marginTop: 8 },
  spoil: { alignItems: 'center', gap: 2 },
});
