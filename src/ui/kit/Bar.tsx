import React, { memo, useEffect } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import { C } from '../theme';

/** A filled trough. With `trail`, a pale ghost shows how much was just lost. */
export const Bar = memo(({ value, color, light, height = 12, trail, style }: {
  /** 0 to 1. */
  value: number;
  color: string;
  light?: string;
  height?: number;
  trail?: boolean;
  style?: StyleProp<ViewStyle>;
}) => {
  const v = Math.max(0, Math.min(1, value));
  const now = useSharedValue(v);
  const ghost = useSharedValue(v);
  useEffect(() => {
    now.value = withTiming(v, { duration: 260, easing: Easing.out(Easing.quad) });
    ghost.value = withDelay(320, withTiming(v, { duration: 420 }));
  }, [v, now, ghost]);
  const front = useAnimatedStyle(() => ({ width: `${now.value * 100}%` }));
  const back = useAnimatedStyle(() => ({ width: `${Math.max(now.value, ghost.value) * 100}%` }));
  const r = height / 2;
  return (
    <View style={[styles.trough, { height, borderRadius: r }, style]}>
      {trail && <Animated.View style={[styles.part, { borderRadius: r, backgroundColor: '#fff1c9' }, back]} />}
      <Animated.View
        style={[styles.part, { borderRadius: r, backgroundImage: `linear-gradient(180deg, ${light ?? color}, ${color} 60%)` }, front]}
      />
    </View>
  );
});

export const hpColor = (part: number): [string, string] =>
  part > 0.5 ? ['#58b13c', '#b6e264'] : part > 0.22 ? ['#e89a1f', '#ffd96b'] : ['#d23a24', '#ff8d62'];

const styles = StyleSheet.create({
  trough: { backgroundColor: '#24130b', borderWidth: 2, borderColor: C.ink, overflow: 'hidden' },
  part: { position: 'absolute', left: 0, top: 0, bottom: 0 },
});
