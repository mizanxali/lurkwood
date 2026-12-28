export type Element = 'fire' | 'water' | 'nature' | 'earth' | 'wind' | 'lightning';

export const ELEMENTS: readonly Element[] = [
  'fire', 'water', 'nature', 'earth', 'wind', 'lightning',
];

/** Two triangles. Each element beats the one it points at. */
const BEATS: Record<Element, Element> = {
  fire: 'nature',
  nature: 'water',
  water: 'fire',
  earth: 'lightning',
  lightning: 'wind',
  wind: 'earth',
};

export const beats = (e: Element): Element => BEATS[e];

/** Damage multiplier in percent. */
export const matchup = (attack: Element, defend: Element): number =>
  BEATS[attack] === defend ? 150 : BEATS[defend] === attack ? 70 : 100;
