import React, { memo } from 'react';
import { StyleSheet, View } from 'react-native';
import type { Element } from '../../core/elements';
import { RARITY_COLOR, type Rarity } from '../../core/species';
import { Art, Portrait } from '../art/Art';
import type { SpeciesId } from '../../core/species';
import { C } from '../theme';
import { Txt } from './Txt';

/** Small pieces several screens share. */

export const RarityTag = memo(({ rarity, size = 13 }: { rarity: Rarity; size?: number }) => (
  <View style={[styles.rarity, { backgroundColor: RARITY_COLOR[rarity] }]}>
    <Txt kind="display" size={size} color={rarity === 'common' ? C.ink : C.cream} drop={rarity !== 'common'}>
      {rarity[0].toUpperCase() + rarity.slice(1)}
    </Txt>
  </View>
));

export const ElementBadge = memo(({ element, size = 28 }: { element: Element; size?: number }) => (
  <Art name={`element-${element}`} size={size} />
));

/** A framed face: rarity on the rim, element in the corner. */
export const Face = memo(({ species, level, rarity, element, size, flip, dim }: {
  species: SpeciesId; level: number; rarity: Rarity; element?: Element; size: number; flip?: boolean; dim?: boolean;
}) => (
  <View style={[styles.face, { width: size, height: size, borderRadius: size * 0.2, borderColor: C.ink, opacity: dim ? 0.5 : 1 }]}>
    <View style={[StyleSheet.absoluteFill, { borderRadius: size * 0.16, borderWidth: Math.max(2.5, size * 0.045), borderColor: RARITY_COLOR[rarity], backgroundImage: 'linear-gradient(180deg, #a9cf86, #3f7a4a)' }]} />
    <Portrait species={species} level={level} size={size * 0.88} flip={flip} />
    {element && <View style={styles.corner}><ElementBadge element={element} size={size * 0.32} /></View>}
  </View>
));

export const Row = ({ icon, children }: { icon: string; children: React.ReactNode }) => (
  <View style={styles.row}>
    <Art name={icon} size={22} />
    <View style={styles.grow}>{children}</View>
  </View>
);

const styles = StyleSheet.create({
  rarity: { alignSelf: 'center', borderRadius: 9, borderWidth: 2, borderColor: C.ink, paddingHorizontal: 8, paddingVertical: 1 },
  face: { borderWidth: 2.5, alignItems: 'center', justifyContent: 'flex-end', overflow: 'visible' },
  corner: { position: 'absolute', right: -7, bottom: -7 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  grow: { flex: 1 },
});
