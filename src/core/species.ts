import type { Element } from './elements';

export type StatKey = 'hp' | 'spd' | 'ea' | 'pa' | 'ed' | 'pd';
export const STAT_KEYS: readonly StatKey[] = ['hp', 'spd', 'ea', 'pa', 'ed', 'pd'];
export const STAT_NAMES: Record<StatKey, string> = {
  hp: 'Health', spd: 'Speed', ea: 'Element Attack', pa: 'Physical Attack',
  ed: 'Element Defense', pd: 'Physical Defense',
};

export type SpeciesId = 'fox' | 'axolotl' | 'jackalope' | 'mole' | 'owl' | 'moth';

export interface Species {
  id: SpeciesId;
  element: Element;
  forms: [string, string, string];
  lore: [string, string, string];
  /** 1 to 5, five is best. The six always add up to 18. */
  base: Record<StatKey, number>;
}

export const SPECIES: Record<SpeciesId, Species> = {
  fox: {
    id: 'fox', element: 'fire', forms: ['Cindling', 'Smolderfox', 'Pyrevulp'],
    lore: [
      'Its tail never quite goes out. Neither does its temper.',
      'Leaves scorched pawprints on purpose, so you know who took it.',
      'Old woodsmen say the sunset is just a Pyrevulp going home.',
    ],
    base: { hp: 2, spd: 4, ea: 5, pa: 3, ed: 2, pd: 2 },
  },
  axolotl: {
    id: 'axolotl', element: 'water', forms: ['Plipple', 'Gillgulp', 'Maelotl'],
    lore: [
      'Smiles at everyone. Has never once meant it.',
      'Drinks puddles, then ponds, then asks about the lake.',
      'Where it sleeps, the rain falls upwards.',
    ],
    base: { hp: 4, spd: 2, ea: 3, pa: 2, ed: 4, pd: 3 },
  },
  jackalope: {
    id: 'jackalope', element: 'nature', forms: ['Twigbit', 'Bramblehare', 'Thornlope'],
    lore: [
      'Grew one twig and has been unbearable about it since.',
      'Its antlers bloom in spring and fight in autumn.',
      'The forest moves aside for it. Trees included.',
    ],
    base: { hp: 3, spd: 4, ea: 3, pa: 4, ed: 2, pd: 2 },
  },
  mole: {
    id: 'mole', element: 'earth', forms: ['Pebblit', 'Cragmole', 'Terramaw'],
    lore: [
      'Collects shiny rocks. Will bite for a good one.',
      'Digs through walls because doors are for others.',
      'Mountains are only the parts of Terramaw that stick out.',
    ],
    base: { hp: 4, spd: 1, ea: 3, pa: 4, ed: 2, pd: 4 },
  },
  owl: {
    id: 'owl', element: 'wind', forms: ['Hootle', 'Gustrel', 'Tempestrix'],
    lore: [
      'Too round to fly well. Flies anyway.',
      'Turns its head all the way round to check you are still wrong.',
      'One wingbeat closes every door in the village.',
    ],
    base: { hp: 3, spd: 5, ea: 4, pa: 2, ed: 2, pd: 2 },
  },
  moth: {
    id: 'moth', element: 'lightning', forms: ['Zizzle', 'Joltmoth', 'Stormwing'],
    lore: [
      'Mistook a storm for a lamp. Liked it.',
      'Hums in the key of a power line.',
      'Lightning strikes twice. Stormwing asked it to.',
    ],
    base: { hp: 2, spd: 4, ea: 5, pa: 2, ed: 3, pd: 2 },
  },
};

export const SPECIES_IDS = Object.keys(SPECIES) as SpeciesId[];

export type Rarity = 'common' | 'rare' | 'epic' | 'exotic' | 'legendary';
export const RARITIES: readonly Rarity[] = ['common', 'rare', 'epic', 'exotic', 'legendary'];
export const RARITY_COLOR: Record<Rarity, string> = {
  common: '#c9bfa5', rare: '#4d8dff', epic: '#43c95a', exotic: '#d65cf0', legendary: '#ff9d1f',
};
/** Chance per thousand when an egg hatches. */
export const RARITY_ODDS: Record<Rarity, number> = {
  common: 520, rare: 270, epic: 130, exotic: 60, legendary: 20,
};
/** Added to every stat's growth. */
export const RARITY_BONUS: Record<Rarity, number> = {
  common: 0, rare: 1, epic: 2, exotic: 3, legendary: 4,
};
/** Base snare chance per thousand at full health. */
export const RARITY_CATCH: Record<Rarity, number> = {
  common: 300, rare: 240, epic: 190, exotic: 140, legendary: 100,
};
