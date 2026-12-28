import React, { useEffect, useReducer } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { instinct, legalActions } from '../core/battle';
import { nameOf } from '../core/creature';
import { SPECIES } from '../core/species';
import { useGame } from '../state/context';
import Provider from '../state/Provider';
import { logLines, onLog } from './log';

/** A plain control panel over the real store, to prove the mesh on phones. */
const B = ({ t, f }: { t: string; f: () => void }) => (
  <Pressable accessibilityLabel={t} accessibilityRole="button" onPress={f} style={st.b}>
    <Text style={st.bt}>{t}</Text>
  </Pressable>
);

function Panel() {
  const { view, actions } = useGame();
  const [, redraw] = useReducer(x => x + 1, 0);
  useEffect(() => onLog(redraw), []);
  const s = view.save;
  const b = view.battle;
  const auto = () => {
    if (!b) return;
    const foe = b.state.teams[1][b.state.active[1]];
    const snare = legalActions(b.state, 0).some(a => a.t === 'snare');
    actions.act(b.mySide === 0 && snare && foe.hp * 2 < foe.stats.hp ? { t: 'snare' } : instinct(b.state, b.mySide));
  };
  return (
    <SafeAreaView style={st.root}>
      <Text style={st.h}>
        {s?.alias ?? 'new'} mesh:{view.mesh} snares:{s?.snares} heat:{s?.heat} out:{s?.outgoing.length} hunt:{s?.hunt?.phase ?? '-'} busy:{view.busy ?? '-'}
      </Text>
      {!s && view.ready && <B t="Begin" f={() => actions.begin(`T${Math.floor(Math.random() * 1000)}`, 'fox')} />}
      <Text style={st.p}>mine: {s?.creatures.map(c => `${nameOf(c)}${c.level}${c.starter ? '*' : ''}#${c.id.slice(0, 4)}`).join(' ')}</Text>
      {view.nearby.map(t => (
        <View key={t.address}>
          <Text style={st.p}>{t.alias} {t.range} {t.address.slice(0, 12)}</Text>
          <View style={st.row}>
            {t.creatures.filter(c => !c.starter).map((c, i) => (
              <B key={c.id} t={`Steal ${i + 1}`} f={() => actions.raid(t.address, c.id)} />
            ))}
            <B t="Duel" f={() => actions.challenge(t.address)} />
          </View>
          <Text style={st.p}>{t.creatures.map(c => `${SPECIES[c.species].forms[0]}${c.level}#${c.id.slice(0, 4)}`).join(' ')}</Text>
        </View>
      ))}
      {view.alert && <B t="Defend" f={actions.defend} />}
      {view.invite && <B t="Accept duel" f={() => actions.answerInvite(true)} />}
      {b && (
        <View>
          <Text style={st.p}>
            {b.kind} r{b.state.round} {b.state.teams.map((x, i) => `${x[b.state.active[i]].hp}hp`).join(' v ')} {b.state.ending ?? ''} give:{JSON.stringify(b.handOver)} {b.waiting ? 'waiting' : ''}
          </Text>
          <View style={st.row}>
            <B t="Act" f={auto} />
            <B t="Close" f={actions.closeBattle} />
          </View>
        </View>
      )}
      <View style={st.row}>
        <B t="Spar" f={() => actions.spar()} />
        <B t="Reset" f={() => actions.reset()} />
      </View>
      <ScrollView style={st.log}>
        {logLines().slice(-40).reverse().map((l, i) => <Text key={i} style={st.l}>{l}</Text>)}
      </ScrollView>
    </SafeAreaView>
  );
}

export default function Rig() {
  return (
    <SafeAreaProvider>
      <Provider>
        <Panel />
      </Provider>
    </SafeAreaProvider>
  );
}

const st = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#14251c', padding: 8 },
  h: { color: '#ffd36b', fontSize: 13 },
  p: { color: '#f4e6c1', fontSize: 12, marginVertical: 2 },
  row: { flexDirection: 'row', flexWrap: 'wrap' },
  b: { backgroundColor: '#8a5a33', padding: 12, margin: 4, borderRadius: 8 },
  bt: { color: '#fff', fontWeight: '700' },
  log: { flex: 1, marginTop: 6 },
  l: { color: '#9fc5a8', fontSize: 9 },
});
