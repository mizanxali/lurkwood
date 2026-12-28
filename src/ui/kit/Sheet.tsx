import React, { useEffect, useRef, type ReactNode } from 'react';
import { BackHandler, Pressable, ScrollView, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { FadeIn, FadeOut, ZoomIn } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { playSfx } from '../../sound';
import { Board } from './Board';
import { Btn } from './Btn';
import { Nine } from './Nine';
import { Chunky } from './Txt';

export const popIn = ZoomIn.springify().damping(13).stiffness(210).mass(0.7);

/** Android's back button belongs to whatever is on top. Without a way to close it, it does nothing. */
export const useBack = (onBack?: () => void) => {
  const latest = useRef(onBack);
  latest.current = onBack;
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      latest.current?.();
      return true;
    });
    return () => sub.remove();
  }, []);
};

/** Darkens the forest and puts one board in the middle of it. */
export const Popup = ({ title, onClose, children, footer, dim = 0.62, silent = false, style }: {
  title?: string;
  /** Leave out for boards that need an answer. */
  onClose?: () => void;
  children: ReactNode;
  footer?: ReactNode;
  dim?: number;
  /** For boards that come with a sound of their own. */
  silent?: boolean;
  style?: StyleProp<ViewStyle>;
}) => {
  const safe = useSafeAreaInsets();
  useBack(onClose);
  useEffect(() => {
    if (!silent) playSfx('card');
  }, [silent]);
  return (
    <Animated.View entering={FadeIn.duration(140)} exiting={FadeOut.duration(120)} style={[StyleSheet.absoluteFill, styles.wrap, { paddingTop: safe.top + 24, paddingBottom: safe.bottom + 16 }]} accessibilityViewIsModal>
      <Pressable
        style={[StyleSheet.absoluteFill, { backgroundColor: `rgba(8,18,14,${dim})` }]}
        onPress={onClose} disabled={!onClose} accessibilityLabel="Close" accessibilityRole="button"
      />
      <Animated.View entering={popIn} style={[styles.box, style]}>
        <View style={styles.frame}>
          <Nine name="panel" />
          <ScrollView bounces={false} showsVerticalScrollIndicator={false} style={styles.scroll} contentContainerStyle={[styles.paper, !!title && styles.titled]}>
            {children}
          </ScrollView>
          {footer && <View style={styles.footer}>{footer}</View>}
        </View>
        {title && <View pointerEvents="none" style={styles.title}><Ribbon>{title}</Ribbon></View>}
        {onClose && <Btn icon="close" hue="red" size="small" a11y="Close" onPress={onClose} style={styles.close} />}
      </Animated.View>
    </Animated.View>
  );
};

/** A plank with a name on it. */
export const Ribbon = ({ children }: { children: string }) => (
  <Board look="wood" radius={14} inner={styles.ribbon}>
    <Chunky size={24}>{children}</Chunky>
  </Board>
);

const styles = StyleSheet.create({
  wrap: { justifyContent: 'center', alignItems: 'center', paddingHorizontal: 18, zIndex: 50 },
  box: { width: '100%', maxWidth: 420, flexShrink: 1 },
  frame: { padding: 19, flexShrink: 1 },
  scroll: { flexGrow: 0, flexShrink: 1 },
  paper: { padding: 10 },
  titled: { paddingTop: 22 },
  footer: { flexDirection: 'row', gap: 8, paddingHorizontal: 6, paddingTop: 6, paddingBottom: 4 },
  title: { position: 'absolute', top: -28, left: 0, right: 0, alignItems: 'center' },
  ribbon: { paddingHorizontal: 16, paddingVertical: 4 },
  close: { position: 'absolute', top: -16, right: -8 },
});
