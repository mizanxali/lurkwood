import { createContext, useContext } from 'react';
import type { GameActions, GameView } from './types';

export interface Game {
  view: GameView;
  actions: GameActions;
}

export const GameContext = createContext<Game | null>(null);

export const useGame = (): Game => {
  const g = useContext(GameContext);
  if (!g) throw new Error('useGame outside a GameContext');
  return g;
};
