import React, { useState } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import { isWanted, trainerLevel, type JournalKind, type Save } from '../../core/save';
import { denCapacity } from '../../core/tuning';
import { useGame } from '../../state/context';
import { Art } from '../art/Art';
import { Bar } from '../kit/Bar';
import { Board } from '../kit/Board';
import { Btn } from '../kit/Btn';
import { Collection } from '../kit/Collection';
import { Screen } from '../kit/Screen';
import { Popup } from '../kit/Sheet';
import { Chunky, Txt } from '../kit/Txt';
import { ago } from '../logic/format';
import { changeMuted, useMuted } from '../hush';
import { askLesson } from '../lesson';
import { back } from '../nav';
import { C } from '../theme';
import { Berries } from './Den';

const ICON: Record<JournalKind, string> = {
  stole: 'snare-shut', lost: 'revenge', defended: 'shield', hatched: 'egg-cracked', evolved: 'star', met: 'paw', back: 'heart', duel: 'spar',
};

/** How far into the current trainer level, 0 to 1. The same steps as `trainerLevel`. */
export const levelPart = (s: Pick<Save, 'trainerXp'>): { have: number; need: number } => {
  let level = 1;
  let left = s.trainerXp;
  while (left >= 40 + level * 20) {
    left -= 40 + level * 20;
    level++;
  }
  return { have: left, need: 40 + level * 20 };
};

export const Journal = () => {
  const { view, actions } = useGame();
  const [sure, setSure] = useState(false);
  const muted = useMuted();
  const { width } = useWindowDimensions();
  const save = view.save!;
  const level = trainerLevel(save);
  const xp = levelPart(save);
  const people = Object.entries(save.met).sort((a, b) => b[1].lastAt - a[1].lastAt);
  const here = new Set(view.nearby.map(t => t.address));

  return (
    <>
      <Screen title="Journal" onBack={back} right={<Berries n={save.berries} />}>
        <Board inner={styles.me}>
          <View style={styles.meRow}>
            <View style={styles.rank}><Chunky size={34}>{`${level}`}</Chunky></View>
            <View style={styles.grow}>
              <Txt kind="display" size={26} color={C.cream} drop fit>{save.alias}</Txt>
              <Bar value={xp.have / xp.need} color="#4f9a3c" light="#b4dd5f" height={14} />
              <Txt kind="bold" size={14} color={C.parchmentDark}>{`${xp.have} of ${xp.need} to level ${level + 1}, room for ${denCapacity(level + 1)}`}</Txt>
            </View>
          </View>
          <View style={styles.counts}>
            <Count icon="snare-shut" n={save.steals} label="stolen" />
            <Count icon="shield" n={save.defends} label="defended" />
            <Count icon="heat" n={save.heat} label={isWanted(save.heat) ? 'wanted!' : 'heat'} />
          </View>
        </Board>

        {/* The page keeps 14 a side, the board another 14 and its edge. */}
        <Collection found={save.found} width={width - 28 - 28 - 6} />

        {save.grudges.length > 0 && (
          <Board look="parchment" inner={styles.pad}>
            <Txt kind="display" size={21}>Grudges</Txt>
            <Txt size={15} color={C.inkSoft}>Marked in red out there. Revenge ignores shields of mercy.</Txt>
            {save.grudges.map(g => (
              <View key={g.creatureId} style={styles.row}>
                <Art name="revenge" size={34} />
                <View style={styles.grow}>
                  <Txt kind="display" size={17}>{g.name}</Txt>
                  <Txt size={15} color={C.inkSoft}>{`${g.thiefAlias} took it, ${ago(view.now - g.at)}`}</Txt>
                </View>
                {here.has(g.thief) && <Txt kind="bold" size={15} color={C.red}>Nearby!</Txt>}
              </View>
            ))}
          </Board>
        )}

        <Board look="parchment" inner={styles.pad}>
          <Txt kind="display" size={21}>What happened</Txt>
          {save.journal.length === 0 && <Txt size={16} color={C.inkSoft}>Nothing yet. The pages are very clean.</Txt>}
          {save.journal.slice(0, 20).map((j, i) => (
            <View key={`${j.at}${i}`} style={styles.row}>
              <Art name={ICON[j.kind] ?? 'paw'} size={30} />
              <Txt size={16} style={styles.grow}>{j.text}</Txt>
              <Txt size={14} color={C.inkSoft}>{ago(view.now - j.at)}</Txt>
            </View>
          ))}
        </Board>

        <Board look="parchment" inner={styles.pad}>
          <Txt kind="display" size={21}>People you met</Txt>
          {people.length === 0 && <Txt size={16} color={C.inkSoft}>Nobody yet. Go outside, it is full of them.</Txt>}
          {people.slice(0, 20).map(([address, m]) => (
            <View key={address} style={styles.row}>
              <View style={styles.initial}><Txt kind="display" size={19} color={C.cream} drop>{m.alias.slice(0, 1).toUpperCase()}</Txt></View>
              <Txt kind="bold" size={17} lines={1} style={styles.grow}>{m.alias}</Txt>
              <Txt size={15} color={here.has(address) ? C.leaf : C.inkSoft}>{here.has(address) ? 'Here now' : ago(view.now - m.lastAt)}</Txt>
            </View>
          ))}
        </Board>

        <Btn label="How to play" icon="paw" hue="gold" onPress={askLesson} />
        <Btn label={muted ? 'Sound is off' : 'Sound is on'} icon={muted ? 'moon' : 'bell'} hue={muted ? 'wood' : 'green'} onPress={() => changeMuted(!muted)} />
        <Btn label="Start all over" hue="red" onPress={() => setSure(true)} />
      </Screen>
      {sure && (
        <Popup
          title="Really?" onClose={() => setSure(false)}
          footer={(
            <>
              <Btn label="Stay" hue="green" onPress={() => setSure(false)} style={styles.half} />
              <Btn label="Wipe it" hue="red" style={styles.half} onPress={() => {
                setSure(false);
                actions.reset();
              }} />
            </>
          )}>
          <Txt size={17} center>
            {`All ${save.creatures.length} Snatchlings, every berry and every page of this journal will be forgotten. There is no undo.`}
          </Txt>
        </Popup>
      )}
    </>
  );
};

const Count = ({ icon, n, label }: { icon: string; n: number; label: string }) => (
  <View style={styles.count}>
    <Art name={icon} size={30} />
    <Txt kind="display" size={20} color={C.cream} drop>{n}</Txt>
    <Txt size={15} color={C.parchmentDark}>{label}</Txt>
  </View>
);

const styles = StyleSheet.create({
  me: { padding: 14, gap: 12 },
  meRow: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  rank: {
    width: 72, height: 72, borderRadius: 36, borderWidth: 3, borderColor: C.ink, alignItems: 'center', justifyContent: 'center',
    backgroundImage: 'linear-gradient(180deg, #b4dd5f, #3f8a3a)', boxShadow: 'inset 0px 3px 0px rgba(255,255,255,0.45), inset 0px -5px 0px rgba(20,60,20,0.4)',
  },
  grow: { flex: 1 },
  half: { flex: 1 },
  counts: { flexDirection: 'row', justifyContent: 'space-around' },
  count: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  pad: { padding: 14, gap: 10 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 34 },
  initial: { width: 36, height: 36, borderRadius: 18, borderWidth: 2.5, borderColor: C.ink, backgroundColor: C.wood, alignItems: 'center', justifyContent: 'center' },
});
