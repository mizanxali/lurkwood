import { formOf } from './creature';
import type { Save } from './save';
import { RARITIES, SPECIES_IDS, type Rarity, type SpeciesId } from './species';

/** One form of one kind: `fox-1` to `moth-3`. */
export const formId = (species: SpeciesId, level: number) => `${species}-${formOf(level) + 1}` as const;

/** Every form there is to have. */
export const FORMS_TOTAL = SPECIES_IDS.length * 3;

/**
 * Writes down every form in the den, with the best rarity it was ever held in.
 * What is written stays, so a theft takes the creature but not the memory of it.
 * Gives back the same save when there is nothing new.
 */
export const remember = (s: Save): Save => {
  const found: Record<string, Rarity> = { ...s.found };
  let news = !s.found;
  for (const c of s.creatures) {
    const id = formId(c.species, c.level);
    if (found[id] && RARITIES.indexOf(found[id]) >= RARITIES.indexOf(c.rarity)) continue;
    found[id] = c.rarity;
    news = true;
  }
  return news ? { ...s, found } : s;
};
