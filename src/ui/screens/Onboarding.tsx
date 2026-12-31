import { Canvas, Fill, useClock } from '@shopify/react-native-skia';
import React, { useState } from 'react';
import { Image, Keyboard, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, TextInput, useWindowDimensions, View } from 'react-native';
import Animated, { FadeInDown, FadeInUp, useDerivedValue } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { elementOf } from '../../core/creature';
import { STARTERS } from '../../core/save';
import { SPECIES, type SpeciesId } from '../../core/species';
import { useGame } from '../../state/context';
import { ui } from '../art/manifest';
import { Portrait } from '../art/Art';
import { ElementBadge } from '../kit/Bits';
import { Board } from '../kit/Board';
import { Btn, Tap } from '../kit/Btn';
import { Chunky, Txt } from '../kit/Txt';
import { Fireflies, Leaves } from '../scene/Air';
import { Scenery } from '../scene/ForestCanvas';
import { StageSprite } from '../scene/Stage';
import { C, ELEMENT, FONT } from '../theme';

const PITCH: Record<string, string> = {
  fox: 'Hits hard, burns harder. Poor listener.',
  axolotl: 'Shrugs things off and heals. Never stops smiling.',
  jackalope: 'Quick, thorny and extremely sure of itself.',
};

const LOGO = 0.42;
/** The starter board at its tallest, on a narrow phone. */
const CARD = 352;
/** The air above a young creature's ears, which may slide under the logo. */
const AIR = 0.2;

export const Onboarding = () => {
  const { actions } = useGame();
  const { width: w, height: h } = useWindowDimensions();
  const safe = useSafeAreaInsets();
  const [step, setStep] = useState<'name' | 'starter'>('name');
  const [name, setName] = useState('');
  const [pick, setPick] = useState<SpeciesId>(STARTERS[0]);
  const alias = name.trim();
  // Everything has to fit at once, above the navigation bar: the logo and the
  // creature give way, the choice does not.
  const free = h - safe.top - safe.bottom - 38 - CARD;
  const logo = Math.min((w - 24) * LOGO, step === 'name' ? 200 : Math.max(84, free * 0.42));
  const hero = Math.max(96, Math.min(230, (free - logo - 18) / (1.12 - AIR)));

  return (
    <View style={StyleSheet.absoluteFill}>
      <Backdrop w={w} h={h} />
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.fill}>
        <ScrollView
          keyboardShouldPersistTaps="handled" bounces={false} showsVerticalScrollIndicator={false}
          contentContainerStyle={[styles.page, { paddingTop: safe.top + 18, paddingBottom: safe.bottom + 20 }]}>
          <Animated.View entering={FadeInDown.springify().damping(14)} style={styles.logo}>
            {ui.logo !== undefined
              ? <Image source={ui.logo} style={{ width: logo / LOGO, height: logo }} resizeMode="contain" accessibilityLabel="Lurkwood" />
              : <Chunky size={58}>Lurkwood</Chunky>}
          </Animated.View>

          {step === 'name' ? (
            <Animated.View key="name" entering={FadeInUp.delay(200).springify().damping(15)} style={styles.card}>
              <Board look="parchment" inner={styles.pad}>
                <Txt size={18} center>There is a second forest on top of this one. Its creatures follow people around, and they are terribly easy to steal. Take the best, raise them, and build the finest den out there.</Txt>
                <Txt kind="display" size={20} center>What do they call you?</Txt>
                <TextInput
                  value={name} onChangeText={t => setName(t.replace(/\s+/g, ' ').slice(0, 16))} maxLength={16}
                  placeholder="Trainer name" placeholderTextColor="#a58a5c" autoCorrect={false} autoCapitalize="words" returnKeyType="done"
                  selectionColor={C.amber} accessibilityLabel="Trainer name" maxFontSizeMultiplier={1.15}
                  onSubmitEditing={() => alias && setStep('starter')} style={styles.input}
                />
                <Txt size={15} center color={C.inkSoft}>People nearby will see it, so a nickname is wise.</Txt>
                <Btn label="Into the woods" size="big" hue="gold" disabled={!alias} onPress={() => {
                  Keyboard.dismiss();
                  setStep('starter');
                }} />
              </Board>
            </Animated.View>
          ) : (
            <Animated.View key="starter" entering={FadeInUp.springify().damping(15)} style={styles.card}>
              <View style={{ marginTop: -hero * AIR }}>
                <StageSprite species={pick} level={5} rarity="rare" size={hero} />
              </View>
              <Board look="parchment" inner={styles.pad}>
                <View style={styles.titleRow}>
                  <ElementBadge element={elementOf({ species: pick })} size={34} />
                  <Txt kind="display" size={26}>{SPECIES[pick].forms[0]}</Txt>
                </View>
                <Txt size={17} center style={styles.pitch}>{PITCH[pick]}</Txt>
                <View style={styles.three}>
                  {STARTERS.map(s => {
                    const t = ELEMENT[SPECIES[s].element];
                    const on = s === pick;
                    return (
                      <Tap key={s} a11y={SPECIES[s].forms[0]} selected={on} onPress={() => setPick(s)} style={styles.fill}>
                        <View style={[styles.choice, { backgroundImage: `linear-gradient(180deg, ${t.light}, ${t.main})` }, on ? styles.on : styles.offChoice]}>
                          <Portrait species={s} level={5} size={(w - 28 - 34 - 24) / 3 - 12} />
                        </View>
                      </Tap>
                    );
                  })}
                </View>
                <Txt size={15} center color={C.inkSoft}>Your first one can never be stolen. All the others can.</Txt>
                <View style={styles.pair}>
                  <Btn icon="back" hue="wood" size="big" a11y="Back" onPress={() => setStep('name')} />
                  <Btn label={`Take ${SPECIES[pick].forms[0]}`} size="big" hue="gold" onPress={() => actions.begin(alias, pick)} style={styles.fill} />
                </View>
              </Board>
            </Animated.View>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
};

const Backdrop = React.memo(({ w, h }: { w: number; h: number }) => {
  const clock = useClock();
  // The forest drifts past on its own, slowly there and back.
  const pan = useDerivedValue(() => w * 0.5 + Math.sin(clock.value / 9000) * w * 0.4);
  return (
    <Canvas style={StyleSheet.absoluteFill} opaque>
      <Fill color="#17342a" />
      <Scenery name="forest-sky" by={0.12} pan={pan} w={w} h={h} />
      <Scenery name="forest-far" by={0.4} pan={pan} w={w} h={h} />
      <Scenery name="forest-mid" by={1} pan={pan} w={w} h={h} />
      <Fireflies clock={clock} w={w} h={h} n={20} />
      <Leaves clock={clock} w={w} h={h} />
    </Canvas>
  );
});

const styles = StyleSheet.create({
  fill: { flex: 1 },
  page: { flexGrow: 1, paddingHorizontal: 14, justifyContent: 'space-between', gap: 14 },
  logo: { alignItems: 'center' },
  card: { gap: 4 },
  pad: { padding: 17, gap: 12 },
  input: {
    height: 58, borderRadius: 14, borderWidth: 2.5, borderColor: C.ink, backgroundColor: '#fffaea', textAlign: 'center',
    fontFamily: FONT.display, fontSize: 24, color: C.ink, paddingVertical: 0,
    boxShadow: 'inset 0px 3px 0px rgba(120,80,30,0.25)',
  },
  titleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10 },
  pitch: { minHeight: 44 },
  three: { flexDirection: 'row', gap: 12 },
  choice: { borderRadius: 18, borderWidth: 3, borderColor: C.ink, alignItems: 'center', justifyContent: 'flex-end', overflow: 'hidden' },
  on: { boxShadow: '0px 0px 0px 4px #ffd36b, 0px 6px 12px rgba(60,30,0,0.5)' },
  offChoice: { opacity: 0.62 },
  pair: { flexDirection: 'row', gap: 10 },
});
