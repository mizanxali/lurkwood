import React, { memo, useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import {
  elementOf, formOf, nameOf, powerOf, skillsOf, statsOf, trainingCap, trainingCost, xpToNext, type Creature,
} from '../../core/creature';
import { RELICS } from '../../core/relics';
import { creatureOf, isRestless } from '../../core/save';
import { SPECIES, STAT_KEYS, STAT_NAMES, type StatKey } from '../../core/species';
import { EVOLVE_AT, MAX_LEVEL, MAX_ROAMING, RESTLESS_BELOW, SHIELDLESS_HEAT, tuning } from '../../core/tuning';
import { playSfx, playVoice } from '../../sound';
import { useGame } from '../../state/context';
import { Art } from '../art/Art';
import { Bar } from '../kit/Bar';
import { ElementBadge, RarityTag } from '../kit/Bits';
import { Board } from '../kit/Board';
import { Btn, Tap } from '../kit/Btn';
import { Screen } from '../kit/Screen';
import { Popup } from '../kit/Sheet';
import { Txt } from '../kit/Txt';
import { ago, countdown } from '../logic/format';
import { storyOf } from '../logic/story';
import { back } from '../nav';
import { StageSprite } from '../scene/Stage';
import { C, ELEMENT } from '../theme';
import { Berries } from './Den';

const STAT_ICON: Record<StatKey, string> = { hp: 'heart', spd: 'foot', ea: 'spark', pa: 'claw', ed: 'ward', pd: 'shield' };
/** The best a stat gets, so bars can be compared between creatures. */
const TOP: Record<StatKey, number> = { hp: 210, spd: 80, ea: 80, pa: 80, ed: 80, pd: 80 };

export const CreaturePage = ({ id }: { id: string }) => {
  const { view, actions } = useGame();
  const save = view.save!;
  const c = creatureOf(save, id);
  const [ask, setAsk] = useState<'release' | 'relic' | null>(null);
  // Stolen or set free while we were looking.
  useEffect(() => {
    if (!c) back();
  }, [c]);
  if (!c) return null;

  const roams = save.roaming.includes(id);
  const restless = isRestless(c);
  const leads = save.roaming[0] === id;
  const bubble = (save.bubbles[id] ?? 0) - view.now;
  const form = formOf(c.level);
  const element = elementOf(c);
  const nextForm = form === 2 ? null : EVOLVE_AT[form];

  return (
    <>
      <Screen title={nameOf(c)} onBack={back} right={<Berries n={save.berries} />}>
        <View>
          <Pressable accessibilityRole="button" accessibilityLabel={`Poke ${nameOf(c)}`} onPress={() => playVoice(c.species, form)}>
            <StageSprite species={c.species} level={c.level} rarity={c.rarity} size={236} bubble={bubble > 0} />
          </Pressable>
          <View style={styles.tags}>
            <ElementBadge element={element} size={34} />
            <Txt kind="display" size={24} color={C.cream} drop>{`Level ${c.level}`}</Txt>
            <RarityTag rarity={c.rarity} size={15} />
            {c.starter && <Art name="crown" size={28} />}
          </View>
        </View>

        <Board look="parchment" inner={styles.pad}>
          <Txt size={17} center color={C.inkSoft}>{SPECIES[c.species].lore[form]}</Txt>
          <Gauge icon="star" label="XP" value={c.level >= MAX_LEVEL ? 1 : c.xp / xpToNext(c.level)} color={C.amber} light={C.glow}
            text={c.level >= MAX_LEVEL ? 'As big as it gets' : `${c.xp} / ${xpToNext(c.level)}`} />
          <Gauge icon="heart" label="Loyalty" value={c.loyalty / 100} color="#d0402a" light="#ff9a7a" text={`${loyaltyWord(c.loyalty)}, ${c.loyalty}`} />
          {nextForm && (
            <Txt kind="bold" size={15} center color={C.leaf}>{`Something is going to happen at level ${nextForm}`}</Txt>
          )}
        </Board>

        <Board inner={styles.actions}>
          <View style={styles.pair}>
            {roams ? (
              <Btn label="Rest" icon="moon" hue="wood" disabled={save.roaming.length <= 1 || restless} onPress={() => actions.setRoaming(id, false)} style={styles.half} />
            ) : (
              <Btn label="Roam" icon="paw" hue="green" disabled={save.roaming.length >= MAX_ROAMING} onPress={() => actions.setRoaming(id, true)} style={styles.half} />
            )}
            <Btn label={leads ? 'Leading' : 'Lead'} icon="star" hue="gold" disabled={!roams || leads} onPress={() => actions.makeLead(id)} style={styles.half} />
          </View>
          {roams && !c.starter && (
            <Btn
              label={bubble > 0 ? `Bubble up, ${countdown(bubble)}` : 'Blow a bubble'} icon="bubble" hue="paper"
              disabled={bubble > 0 || save.heat >= SHIELDLESS_HEAT || save.berries < tuning.bubbleCost} onPress={() => {
                playSfx('bubble');
                actions.bubble(id);
              }}
              extra={bubble > 0 ? null : <Price n={tuning.bubbleCost} dark />}
            />
          )}
          <Txt size={15} center color={C.parchmentDark}>
            {restless && roams ? `Too restless for the den. It settles at ${RESTLESS_BELOW} loyalty, so keep it close until then.`
              : c.starter ? 'Your first. It would never leave you, so roam away.'
              : !roams ? (save.roaming.length >= MAX_ROAMING ? 'Three are out already. Call one back first.' : 'Tucked up in the den. Nobody can touch it here.')
                : save.heat >= SHIELDLESS_HEAT ? 'You are too wanted. Bubbles pop on sight.'
                  : bubble > 0 ? 'Nobody gets through that.' : 'Out roaming. Somebody might fancy it.'}
          </Txt>
        </Board>

        <Board look="parchment" inner={styles.pad}>
          <View style={styles.headRow}>
            <Txt kind="display" size={21}>Training</Txt>
            <Txt kind="bold" size={16} color={C.inkSoft}>{`Power ${powerOf(c)}`}</Txt>
          </View>
          {STAT_KEYS.map(k => <StatRow key={k} c={c} k={k} berries={save.berries} onTrain={() => {
            playSfx('coins');
            actions.train(id, k);
          }} />)}
        </Board>

        <Board look="parchment" inner={styles.pad}>
          <Txt kind="display" size={21}>Skills</Txt>
          {skillsOf(c).map(s => {
            const open = c.level >= s.unlock;
            return (
              <View key={s.id} style={[styles.skill, !open && styles.dim]}>
                {s.kind === 'physical' ? <Art name="claw" size={32} /> : s.kind === 'support' ? <Art name="plus" size={32} /> : <ElementBadge element={element} size={32} />}
                <View style={styles.grow}>
                  <View style={styles.headRow}>
                    <Txt kind="display" size={17} fit style={styles.shrink}>{s.names[form]}</Txt>
                    <Txt kind="bold" size={14} color={C.inkSoft}>
                      {open ? `${s.power ? `${s.power} power, ` : ''}${s.accuracy}% aim` : `Level ${s.unlock}`}
                    </Txt>
                  </View>
                  <Txt size={15} color={C.inkSoft}>{s.blurb}</Txt>
                </View>
              </View>
            );
          })}
        </Board>

        <Board look="parchment" inner={styles.pad}>
          <Txt kind="display" size={21}>Relic</Txt>
          <Tap a11y={c.relic ? `Change ${RELICS[c.relic]?.name}` : 'Give it a relic'} onPress={() => setAsk('relic')}>
            <View style={styles.relic}>
              <View style={styles.slot}>{c.relic ? <Art name={c.relic} size={54} /> : <Art name="plus" size={26} dim />}</View>
              <View style={styles.grow}>
                <Txt kind="display" size={17}>{c.relic ? RELICS[c.relic].name : 'Empty paws'}</Txt>
                <Txt size={15} color={C.inkSoft}>{c.relic ? `${RELICS[c.relic].blurb} ${bonusLine(c.relic)}` : save.relics.length ? 'Tap to give it something shiny.' : 'Relics turn up after a good raid.'}</Txt>
              </View>
            </View>
          </Tap>
        </Board>

        <Board look="parchment" inner={styles.pad}>
          <Txt kind="display" size={21}>Its story</Txt>
          {storyOf(c, save.me).map((s, i) => (
            <View key={i} style={styles.story}>
              <Art name={s.icon} size={26} />
              <Txt size={16} style={styles.grow}>{s.text}</Txt>
              <Txt size={14} color={C.inkSoft}>{ago(view.now - s.at)}</Txt>
            </View>
          ))}
        </Board>

        {!c.starter && (
          <Btn label="Set it free" hue="red" disabled={roams} onPress={() => setAsk('release')} />
        )}
        {!c.starter && roams && <Txt size={15} center color={C.parchmentDark}>{restless ? 'It has to settle in before it can go free.' : 'Call it back to the den before you let it go.'}</Txt>}
      </Screen>

      {ask === 'release' && (
        <Popup
          title="Set it free?" onClose={() => setAsk(null)}
          footer={(
            <>
              <Btn label="Keep it" hue="green" onPress={() => setAsk(null)} style={styles.half} />
              <Btn label="Goodbye" hue="red" style={styles.half} onPress={() => {
                setAsk(null);
                actions.release(id);
              }} />
            </>
          )}>
          <Txt size={17} center>
            {`${nameOf(c)} walks off into the trees and does not come back. It leaves you ${10 + c.level * 3} berries${c.relic ? ' and its relic' : ''}.`}
          </Txt>
        </Popup>
      )}
      {ask === 'relic' && <RelicPicker c={c} relics={save.relics} onClose={() => setAsk(null)} onPick={r => {
        setAsk(null);
        actions.equip(id, r);
      }} />}
    </>
  );
};

const loyaltyWord = (n: number) =>
  n >= 100 ? 'Would bite for you' : n >= 70 ? 'Fond of you' : n >= 50 ? 'Coming round' : n >= 25 ? 'Suspicious' : 'Plotting escape';

const SHORT: Record<StatKey, string> = {
  hp: 'health', spd: 'speed', ea: 'element attack', pa: 'physical attack', ed: 'element defense', pd: 'physical defense',
};
const bonusLine = (relic: string) =>
  (Object.entries(RELICS[relic].bonus) as [StatKey, number][]).map(([k, n]) => `+${n} ${SHORT[k]}`).join(', ');

const Price = ({ n, dark }: { n: number; dark?: boolean }) => (
  <View style={styles.price}>
    <Art name="berry" size={20} />
    <Txt kind="display" size={16} color={dark ? C.ink : C.cream} drop={!dark}>{n}</Txt>
  </View>
);

const Gauge = ({ icon, label, value, color, light, text }: {
  icon: string; label: string; value: number; color: string; light: string; text: string;
}) => (
  <View style={styles.gauge}>
    <Art name={icon} size={24} />
    <View style={styles.grow}>
      <View style={styles.headRow}>
        <Txt kind="bold" size={15}>{label}</Txt>
        <Txt size={15} color={C.inkSoft}>{text}</Txt>
      </View>
      <Bar value={value} color={color} light={light} height={13} />
    </View>
  </View>
);

const StatRow = memo(({ c, k, berries, onTrain }: { c: Creature; k: StatKey; berries: number; onTrain: () => void }) => {
  const points = c.training[k] ?? 0;
  const cost = trainingCost(points);
  const full = points >= trainingCap(c.level);
  const value = statsOf(c)[k];
  const t = ELEMENT[elementOf(c)];
  return (
    <View style={styles.stat}>
      <Art name={STAT_ICON[k]} size={27} />
      <View style={styles.grow}>
        <View style={styles.headRow}>
          <Txt kind="bold" size={15}>{STAT_NAMES[k]}</Txt>
          <Txt kind="display" size={16}>{value}</Txt>
        </View>
        <Bar value={value / TOP[k]} color={t.main} light={t.light} height={12} />
      </View>
      <Btn
        size="small" hue="green" disabled={full || berries < cost} onPress={onTrain} style={styles.train}
        a11y={full ? `${STAT_NAMES[k]} cannot be trained further at this level` : `Train ${STAT_NAMES[k]} for ${cost} berries`}
        label={full ? 'Max' : undefined} extra={full ? null : <Price n={cost} />}
      />
    </View>
  );
}, (a, b) => a.c === b.c && a.k === b.k && (a.berries >= trainingCost(a.c.training[a.k] ?? 0)) === (b.berries >= trainingCost(b.c.training[b.k] ?? 0)));

const RelicPicker = ({ c, relics, onPick, onClose }: {
  c: Creature; relics: string[]; onPick: (r: string | null) => void; onClose: () => void;
}) => (
  <Popup title="Relics" onClose={onClose}>
    <View style={styles.list}>
      {c.relic && <Btn label={`Take off ${RELICS[c.relic].name}`} hue="wood" onPress={() => onPick(null)} />}
      {relics.length === 0 && <Txt size={17} center>The box is empty. Win some raids and check your pockets.</Txt>}
      {relics.map((r, i) => (
        <Tap key={`${r}${i}`} a11y={`Give ${RELICS[r]?.name}`} onPress={() => onPick(r)}>
          <View style={styles.relic}>
            <View style={styles.slot}><Art name={r} size={52} /></View>
            <View style={styles.grow}>
              <Txt kind="display" size={17}>{RELICS[r]?.name}</Txt>
              <Txt size={15} color={C.inkSoft}>{RELICS[r]?.blurb}</Txt>
              <Txt kind="bold" size={15} color={C.leaf}>{bonusLine(r)}</Txt>
            </View>
          </View>
        </Tap>
      ))}
    </View>
  </Popup>
);

const styles = StyleSheet.create({
  tags: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10 },
  pad: { padding: 14, gap: 10 },
  actions: { padding: 12, gap: 10 },
  pair: { flexDirection: 'row', gap: 10 },
  half: { flex: 1 },
  grow: { flex: 1 },
  shrink: { flexShrink: 1 },
  headRow: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: 8 },
  gauge: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  stat: { flexDirection: 'row', alignItems: 'center', gap: 9 },
  train: { width: 86 },
  price: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  skill: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  dim: { opacity: 0.5 },
  relic: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  slot: {
    width: 66, height: 66, borderRadius: 14, borderWidth: 2.5, borderColor: C.ink, backgroundImage: 'linear-gradient(180deg, #cfae78, #e8d2a0)',
    alignItems: 'center', justifyContent: 'center',
  },
  story: { flexDirection: 'row', alignItems: 'center', gap: 9 },
  list: { gap: 12 },
});
