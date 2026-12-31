import React, { memo } from 'react';
import { StyleSheet, View } from 'react-native';
import { FORMS_TOTAL, formId } from '../../core/collection';
import { nameOf } from '../../core/creature';
import { RARITY_COLOR, SPECIES, SPECIES_IDS, type Rarity } from '../../core/species';
import { EVOLVE_AT } from '../../core/tuning';
import { Portrait } from '../art/Art';
import { C } from '../theme';
import { Bar } from './Bar';
import { ElementBadge } from './Bits';
import { Board } from './Board';
import { Txt } from './Txt';

/** A level at which each form is worn. */
const LEVELS = [1, ...EVOLVE_AT];

/** What there is to have: a column for each kind, a row for each form. */
export const Collection = memo(({ found = {}, width }: { found?: Record<string, Rarity>; width: number }) => {
  const have = Object.keys(found).length;
  const cell = Math.floor((width - (SPECIES_IDS.length - 1) * GAP) / SPECIES_IDS.length);
  return (
    <Board look="parchment" inner={styles.pad}>
      <View style={styles.head}>
        <Txt kind="display" size={21}>Collection</Txt>
        <Txt kind="bold" size={16} color={C.inkSoft}>{`${have} of ${FORMS_TOTAL}`}</Txt>
      </View>
      <Bar value={have / FORMS_TOTAL} color={C.amber} light={C.glow} height={13} />
      <View style={styles.row}>
        {SPECIES_IDS.map(s => (
          <View key={s} style={[styles.badge, { width: cell }]}><ElementBadge element={SPECIES[s].element} size={24} /></View>
        ))}
      </View>
      {LEVELS.map((level, form) => (
        <View key={level} style={styles.row}>
          {SPECIES_IDS.map(species => {
            const best = found[formId(species, level)];
            return (
              <View
                key={species} accessible accessibilityRole="image"
                accessibilityLabel={best ? `${nameOf({ species, level })}, ${best}` : `A ${SPECIES[species].element} Snatchling you have not had, form ${form + 1}`}
                style={[styles.cell, { width: cell, height: cell }, best ? [styles.had, { borderColor: RARITY_COLOR[best] }] : styles.missing]}>
                <Portrait species={species} level={level} size={cell * 0.86} style={best ? undefined : styles.shadow} />
              </View>
            );
          })}
        </View>
      ))}
      <Txt size={15} center color={C.inkSoft}>
        {have === FORMS_TOTAL ? 'Every last one. Now guard them.'
          : 'Once yours, always counted, even if somebody steals it. The rim shows the rarest you have had.'}
      </Txt>
    </Board>
  );
});

const GAP = 6;

const styles = StyleSheet.create({
  pad: { padding: 14, gap: 8 },
  head: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' },
  row: { flexDirection: 'row', gap: GAP },
  badge: { alignItems: 'center' },
  cell: { borderRadius: 12, alignItems: 'center', justifyContent: 'flex-end', overflow: 'hidden' },
  had: { borderWidth: 3, backgroundImage: 'linear-gradient(180deg, #a9cf86, #3f7a4a)' },
  missing: { borderWidth: 2, borderStyle: 'dashed', borderColor: 'rgba(91,58,34,0.45)', backgroundColor: 'rgba(91,58,34,0.14)' },
  shadow: { tintColor: '#5b3a22', opacity: 0.4 },
});
