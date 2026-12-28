import React from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { Panel } from './dev/Rig';
import { useGame } from './state/context';
import Provider from './state/Provider';
import Root from './ui/Root';

/** A trainer called `rig...` gets the plain test panel instead of the forest. */
function Game() {
  const { view } = useGame();
  return view.save?.alias.startsWith('rig') ? <Panel /> : <Root />;
}

export default function Main() {
  return (
    <SafeAreaProvider>
      <Provider>
        <Game />
      </Provider>
    </SafeAreaProvider>
  );
}
