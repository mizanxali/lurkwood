import React, { useMemo, useState, useSyncExternalStore } from 'react';
import { Dimensions, LogBox, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { GameContext } from '../state/context';
import { FakeGame, type Scene } from './fake/store';
import { go } from './nav';
import Root from './Root';

// They cover the very buttons under test. The console still has them.
LogBox.ignoreAllLogs();

const game = new FakeGame();
game.show('rich');

// Lets a script drive the preview: `lurk.game.show('raid')`.
(globalThis as Record<string, unknown>).lurk = {
  game,
  go,
  /** Lays the game out as a phone of another size would: `lurk.size(360, 780)`. */
  size: (width: number, height: number) => {
    const { window, screen } = { window: Dimensions.get('window'), screen: Dimensions.get('screen') };
    Dimensions.set({ window: { ...window, width, height }, screen });
  },
};

const SCENES: Scene[] = [
  'forest', 'empty', 'raid', 'late', 'defence', 'alert', 'spar', 'duel', 'invite', 'evolve', 'egg',
  'berries', 'busy', 'toasts', 'starting', 'no-permission', 'error', 'rich', 'fresh',
];

/** The whole game over made-up neighbours, with a drawer to jump anywhere. */
export default function Preview() {
  const view = useSyncExternalStore(game.subscribe, game.getView);
  const value = useMemo(() => ({ view, actions: game.actions }), [view]);
  const [open, setOpen] = useState(false);
  const { width, height } = useWindowDimensions();
  return (
    <GameContext.Provider value={value}>
      <View style={{ width, height }}><Root /></View>
      <View style={styles.dock} pointerEvents="box-none">
        <Pressable style={styles.knob} onPress={() => setOpen(o => !o)} accessibilityLabel="Preview menu"><Text style={styles.dots}>:</Text></Pressable>
        {open && (
          <View style={styles.menu}>
            {SCENES.map(s => (
              <Pressable key={s} style={styles.item} onPress={() => {
                setOpen(false);
                if (s === 'egg') go({ at: 'den' });
                game.show(s);
              }}>
                <Text style={styles.text}>{s}</Text>
              </Pressable>
            ))}
          </View>
        )}
      </View>
    </GameContext.Provider>
  );
}

const styles = StyleSheet.create({
  dock: { position: 'absolute', right: 0, top: '30%', alignItems: 'flex-end', zIndex: 200 },
  knob: { width: 14, height: 44, borderTopLeftRadius: 8, borderBottomLeftRadius: 8, backgroundColor: 'rgba(0,0,0,0.3)', alignItems: 'center', justifyContent: 'center' },
  dots: { color: 'white' },
  menu: { width: 210, flexDirection: 'row', flexWrap: 'wrap', backgroundColor: 'rgba(0,0,0,0.85)', borderTopLeftRadius: 10, borderBottomLeftRadius: 10, padding: 6 },
  item: { width: '50%', height: 40, justifyContent: 'center', paddingLeft: 8 },
  text: { color: 'white', fontSize: 14 },
});
