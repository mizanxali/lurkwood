import React, { memo, type ReactNode } from 'react';
import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import { playSfx } from '../../sound';
import { Art } from '../art/Art';
import { C, TOUCH } from '../theme';
import { Nine, type FrameName } from './Nine';
import { Txt } from './Txt';

type Hue = Exclude<FrameName, 'panel'>;

const heard = (f?: () => void) => f && (() => {
  playSfx('press');
  f();
});

/** Springy push, shared by everything that can be pressed. */
export const usePress = () => {
  const down = useSharedValue(0);
  return {
    down,
    onPressIn: () => { down.value = withTiming(1, { duration: 60 }); },
    onPressOut: () => { down.value = withSpring(0, { damping: 9, stiffness: 380, mass: 0.6 }); },
  };
};

export interface BtnProps {
  label?: string;
  icon?: string;
  hue?: Hue;
  size?: 'small' | 'normal' | 'big';
  onPress?: () => void;
  disabled?: boolean;
  /** What a screen reader says when the picture alone carries the meaning. */
  a11y?: string;
  style?: StyleProp<ViewStyle>;
  /** A small line beside the label: a price, a count. */
  extra?: ReactNode;
}

export const Btn = memo(({ label, icon, hue = 'gold', size = 'normal', onPress, disabled, a11y, style, extra }: BtnProps) => {
  const press = usePress();
  const height = size === 'big' ? 62 : size === 'small' ? TOUCH : 54;
  const font = size === 'big' ? 24 : size === 'small' ? 17 : 20;
  // Cream lettering drowns on the two pale boards.
  const dark = !disabled && (hue === 'gold' || hue === 'paper');
  const face = useAnimatedStyle(() => ({
    transform: [
      { translateY: press.down.value * 3 },
      { scaleX: 1 + press.down.value * 0.02 },
      { scaleY: 1 - press.down.value * 0.07 },
    ],
  }));
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={a11y ?? label}
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      onPress={heard(onPress)}
      onPressIn={press.onPressIn}
      onPressOut={press.onPressOut}
      style={[{ height, minWidth: height + 4 }, disabled && styles.off, style]}>
      <Animated.View style={[styles.face, face]}>
        <Nine name={disabled ? 'wood' : hue} scale={height / 162} />
        {icon && <Art name={icon} size={label ? font * 1.35 : height * 0.56} />}
        {label && (
          <Txt kind="display" size={font} color={dark ? '#4a2208' : C.cream} drop={!dark} fit style={styles.label}>
            {label}
          </Txt>
        )}
        {extra}
      </Animated.View>
    </Pressable>
  );
});

/** Any content that springs when pressed. */
export const Tap = memo(({ children, onPress, disabled, a11y, style, selected }: {
  children: ReactNode;
  onPress?: () => void;
  disabled?: boolean;
  a11y: string;
  style?: StyleProp<ViewStyle>;
  selected?: boolean;
}) => {
  const press = usePress();
  const face = useAnimatedStyle(() => ({ transform: [{ scale: 1 - press.down.value * 0.06 }] }));
  return (
    <Pressable
      accessibilityRole="button" accessibilityLabel={a11y} accessibilityState={{ disabled: !!disabled, selected }}
      disabled={disabled} onPress={heard(onPress)} onPressIn={press.onPressIn} onPressOut={press.onPressOut} style={style}>
      <Animated.View style={[styles.fill, face]}>{children}</Animated.View>
    </Pressable>
  );
});

const styles = StyleSheet.create({
  fill: { flexGrow: 1 },
  off: { opacity: 0.68 },
  face: {
    flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7,
    paddingHorizontal: 14, paddingBottom: 6,
  },
  label: { flexShrink: 1 },
});
