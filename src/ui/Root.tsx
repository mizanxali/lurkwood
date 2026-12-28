import React, { useEffect, useState } from 'react';
import { BackHandler, StatusBar, StyleSheet, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { useGame } from '../state/context';
import { playMusic } from '../sound';
import { recallMuted } from './hush';
import { back, usePlace } from './nav';
import { Overlays } from './overlays/Overlays';
import { Battle } from './screens/Battle';
import { CreaturePage } from './screens/CreaturePage';
import { Den } from './screens/Den';
import { Forest } from './screens/Forest';
import { Journal } from './screens/Journal';
import { Onboarding } from './screens/Onboarding';
import { C } from './theme';

const Places = () => {
  const { view } = useGame();
  const place = usePlace();
  if (!view.ready) return null;
  if (!view.save) return <Onboarding />;
  if (view.battle) return <Battle key={`${view.battle.kind}${view.battle.state.setup.seed}`} battle={view.battle} />;
  switch (place.at) {
    case 'forest': return <Forest />;
    case 'den': return <Den />;
    case 'creature': return <CreaturePage key={place.id} id={place.id} />;
    case 'journal': return <Journal />;
  }
};

export default function Root() {
  const { view } = useGame();
  const { battle } = view;
  const fighting = !!battle;
  const [heard, setHeard] = useState(false);
  useEffect(() => {
    recallMuted().then(() => setHeard(true));
  }, []);
  // Silence under the result, so the sting has the room to itself.
  const tune = !battle ? 'forest' : battle.state.ending ? null : 'battle';
  useEffect(() => {
    if (heard && view.ready) playMusic(tune);
  }, [heard, tune, view.ready]);
  useEffect(() => {
    // A fight is left by its own button, never by the back gesture.
    const sub = BackHandler.addEventListener('hardwareBackPress', () => fighting || back());
    return () => sub.remove();
  }, [fighting]);
  return (
    <GestureHandlerRootView style={styles.fill}>
      <SafeAreaProvider>
        <StatusBar barStyle="light-content" />
        <View style={styles.back}>
          <Places />
          <Overlays />
        </View>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  back: { flex: 1, backgroundColor: C.night },
});
