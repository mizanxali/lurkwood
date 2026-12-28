import React, { type ReactNode } from 'react';
import { Image, ScrollView, StyleSheet, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { scenes } from '../art/manifest';
import { Board } from './Board';
import { Btn } from './Btn';
import { Ribbon } from './Sheet';

/** A quiet indoor page: a sign, a way back and something to scroll. */
export const Screen = ({ title, onBack, right, children }: {
  title: string; onBack: () => void; right?: ReactNode; children: ReactNode;
}) => {
  const safe = useSafeAreaInsets();
  const den = scenes.den;
  return (
    <Animated.View entering={FadeIn.duration(160)} style={[StyleSheet.absoluteFill, styles.back]}>
      {den !== undefined && <Image source={den} style={styles.art} resizeMode="cover" fadeDuration={0} />}
      <View style={[StyleSheet.absoluteFill, styles.veil]} />
      <ScrollView
        contentContainerStyle={{ paddingTop: safe.top + 82, paddingBottom: safe.bottom + 28, paddingHorizontal: 14, gap: 14 }}
        showsVerticalScrollIndicator={false}>
        {children}
      </ScrollView>
      <Board look="dark" radius={0} style={[styles.beam, { height: safe.top + 60 }]} />
      <View style={[styles.top, { paddingTop: safe.top + 4 }]} pointerEvents="box-none">
        <Btn icon="back" hue="wood" size="small" a11y="Back" onPress={onBack} style={styles.key} />
        <View style={styles.title}><Ribbon>{title}</Ribbon></View>
        <View style={styles.right}>{right}</View>
      </View>
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  back: { backgroundColor: '#17342a' },
  art: { position: 'absolute', width: '100%', height: '100%' },
  veil: { backgroundImage: 'linear-gradient(180deg, rgba(15,31,26,0.75), rgba(15,31,26,0.15) 22%, rgba(15,31,26,0.55))' },
  beam: { position: 'absolute', left: -4, right: -4, top: -4 },
  top: { position: 'absolute', left: 12, right: 12, top: 0, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  key: { width: 56 },
  title: { flexShrink: 1 },
  right: { minWidth: 56, alignItems: 'flex-end' },
});
