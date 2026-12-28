import { formOf } from '../../core/creature';
import type { SpeciesId } from '../../core/species';

/** The name of a creature's art: `fox-1` to `moth-3`. */
export const artKey = (species: SpeciesId, level: number) => `${species}-${formOf(level) + 1}` as const;
