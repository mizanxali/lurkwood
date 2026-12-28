import React from 'react';
import { StyleSheet, View } from 'react-native';
import { nameOf, elementOf } from '../../core/creature';
import { formOf } from '../../core/creature';
import { SPECIES } from '../../core/species';
import { useGame } from '../../state/context';
import type { NearbyTrainer, WildCreature } from '../../state/types';
import { Art } from '../art/Art';
import { Btn } from '../kit/Btn';
import { ElementBadge, RarityTag } from '../kit/Bits';
import { Popup } from '../kit/Sheet';
import { Txt } from '../kit/Txt';
import { canSteal } from '../logic/raid';
import { StageSprite } from '../scene/Stage';
import { C } from '../theme';

/** Up close with somebody else's creature. */
export const WildCard = ({ trainer, wild, onClose }: {
  trainer: NearbyTrainer; wild: WildCreature; onClose: () => void;
}) => {
  const { view, actions } = useGame();
  const save = view.save!;
  const name = nameOf(wild);
  const chance = canSteal(save, trainer, wild, view.now);
  const element = elementOf(wild);
  return (
    <Popup
      title={name} onClose={onClose}
      footer={(
        <>
          <Btn
            icon="spar" hue="green" a11y={`Challenge ${trainer.alias} to a duel`} style={styles.duel} label="Duel"
            onPress={() => {
              onClose();
              actions.challenge(trainer.address);
            }}
          />
          <Btn
            label={wild.revenge ? 'Take it back' : 'Steal'} icon="snare" hue={wild.revenge ? 'red' : 'gold'} disabled={!chance.ok} style={styles.steal}
            onPress={() => {
              onClose();
              actions.raid(trainer.address, wild.id);
            }}
          />
        </>
      )}>
      <StageSprite species={wild.species} level={wild.level} rarity={wild.rarity} size={176} flip bubble={wild.bubble} />
      <View style={styles.tags}>
        <ElementBadge element={element} size={32} />
        <Txt kind="display" size={20}>{`Level ${wild.level}`}</Txt>
        <RarityTag rarity={wild.rarity} />
      </View>
      <Txt size={16} center color={C.inkSoft} style={styles.lore}>{SPECIES[wild.species].lore[formOf(wild.level)]}</Txt>
      <View style={styles.owner}>
        <Txt kind="bold" size={16}>{`Follows ${trainer.alias}`}</Txt>
        <Txt size={16} color={C.inkSoft}>{`trainer level ${trainer.level}`}</Txt>
        {trainer.wanted && <Art name="heat" size={22} />}
      </View>
      <View style={[styles.verdict, chance.ok ? styles.yes : styles.no]}>
        <Art name={chance.ok ? 'check' : 'lock'} size={24} />
        <Txt kind="bold" size={16} style={styles.grow}>{chance.line}</Txt>
      </View>
    </Popup>
  );
};

const styles = StyleSheet.create({
  tags: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 9 },
  lore: { marginTop: 6 },
  owner: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, marginTop: 8 },
  verdict: { flexDirection: 'row', alignItems: 'center', gap: 9, padding: 10, borderRadius: 12, borderWidth: 2, marginTop: 10 },
  yes: { backgroundColor: '#dbe9a8', borderColor: '#5d9a45' },
  no: { backgroundColor: '#ecc9a0', borderColor: '#a8562f' },
  grow: { flex: 1 },
  duel: { flex: 2 },
  steal: { flex: 3 },
});
