import type { Element } from '../core/elements';

/** Colours from docs/ART.md. */
export const C = {
  ink: '#2a1710',
  inkSoft: '#5b3a22',
  night: '#0f1f1a',
  dusk: '#17342a',
  deep: '#23513d',
  leaf: '#3f7a4a',
  grass: '#79b356',
  lime: '#c8dd7a',
  bark: '#5b3a22',
  wood: '#8a5a33',
  plank: '#c98f4e',
  parchment: '#f4e6c1',
  parchmentDark: '#e2c98f',
  glow: '#ffd36b',
  amber: '#ff9d1f',
  red: '#d8432b',
  redDark: '#8e2415',
  cream: '#fff6dc',
} as const;

export interface Tone {
  main: string;
  light: string;
  dark: string;
}

export const ELEMENT: Record<Element, Tone> = {
  fire: { main: '#f0702c', light: '#ffb545', dark: '#a22c17' },
  water: { main: '#35a5cb', light: '#a4ecf2', dark: '#1f5f9e' },
  nature: { main: '#5caf3e', light: '#c9e265', dark: '#2f6e3b' },
  earth: { main: '#ad7d50', light: '#e0c08a', dark: '#6d4a35' },
  wind: { main: '#7fa9cd', light: '#e4f3fc', dark: '#4f6f98' },
  lightning: { main: '#8a66d6', light: '#ffe14d', dark: '#4b3192' },
};

/** The file name is also the PostScript name, so one string serves both phones. */
export const FONT = {
  display: 'Skranji-Bold',
  body: 'AlegreyaSans-Medium',
  bold: 'AlegreyaSans-ExtraBold',
} as const;

/** Nothing a finger has to hit is smaller than this. */
export const TOUCH = 44;
