import React, { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  FadeIn, FadeOut, SlideInUp, SlideOutUp, useAnimatedStyle, useSharedValue, withRepeat, withSequence, withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { elementOf, formOf, nameOf, type Creature } from '../../core/creature';
import { useGame } from '../../state/context';
import type { Toast } from '../../state/types';
import { playSfx } from '../../sound';
import { Art } from '../art/Art';
import { Face } from '../kit/Bits';
import { Board } from '../kit/Board';
import { Btn, Tap } from '../kit/Btn';
import { Popup } from '../kit/Sheet';
import { Txt } from '../kit/Txt';
import { C } from '../theme';
import { useLesson } from '../lesson';
import { HowTo } from './HowTo';
import { Evolution } from './Moments';

/** Everything that may interrupt, whatever screen is underneath. */
export const Overlays = () => {
  const { view, actions } = useGame();
  const { alert, invite, toast, busy, battle } = view;
  const [grown, next] = useGrown();
  const alarm = !!alert && !battle;
  const lesson = useLesson(view.save?.createdAt);
  useEffect(() => {
    if (alarm) playSfx('raid_alert');
  }, [alarm]);
  return (
    <>
      {lesson && !battle && !grown && <HowTo />}
      {grown && !battle && <Evolution key={grown.c.id} c={grown.c} was={grown.was} onClose={next} />}
      {alert && !battle && (
        <Popup
          title="Thief!" dim={0.7} silent
          footer={(
            <>
              <Btn label="Let it go" hue="wood" onPress={actions.dismissAlert} style={styles.two} />
              <Btn label="Defend!" icon="shield" hue="red" onPress={actions.defend} style={styles.three} />
            </>
          )}>
          <Alarm>
            <Face species={alert.creature.species} level={alert.creature.level} rarity={alert.creature.rarity} element={elementOf(alert.creature)} size={128} />
            <Art name="snare" size={64} style={styles.snare} />
          </Alarm>
          <Txt kind="display" size={23} center style={styles.gap}>{`${alert.thiefAlias} is stealing your ${nameOf(alert.creature)}!`}</Txt>
          <Txt size={17} center color={C.inkSoft}>
            {alert.revenge ? 'It used to be theirs, and they have not forgotten.' : 'It is putting up a fight. It would fight better with you there.'}
          </Txt>
        </Popup>
      )}
      {invite && !battle && !alert && (
        <Popup
          title="A challenge"
          footer={(
            <>
              <Btn label="Not now" hue="wood" onPress={() => actions.answerInvite(false)} style={styles.two} />
              <Btn label="You are on" icon="spar" hue="green" onPress={() => actions.answerInvite(true)} style={styles.three} />
            </>
          )}>
          <View style={styles.center}><Art name="spar" size={96} /></View>
          <Txt kind="display" size={23} center style={styles.gap}>{`${invite.alias} wants a duel`}</Txt>
          <Txt size={17} center color={C.inkSoft}>Nothing at stake but pride. And a little XP.</Txt>
        </Popup>
      )}
      {busy && <Busy line={busy} />}
      {toast && <ToastSign key={toast.id} toast={toast} onDone={actions.clearToast} />}
    </>
  );
};

const Alarm = ({ children }: { children: React.ReactNode }) => {
  const a = useSharedValue(0);
  useEffect(() => {
    a.value = withRepeat(withSequence(...[4, -4, 3, -3, 0].map(d => withTiming(d, { duration: 70 })), withTiming(0, { duration: 700 })), -1);
  }, [a]);
  const s = useAnimatedStyle(() => ({ transform: [{ rotate: `${a.value}deg` }] }));
  return <Animated.View style={[styles.center, s]}>{children}</Animated.View>;
};

const Busy = ({ line }: { line: string }) => {
  const step = useSharedValue(0);
  useEffect(() => {
    step.value = withRepeat(withTiming(1, { duration: 900 }), -1, true);
  }, [step]);
  const s = useAnimatedStyle(() => ({ transform: [{ translateX: (step.value - 0.5) * 26 }, { rotate: `${(step.value - 0.5) * 26}deg` }] }));
  return (
    <Animated.View entering={FadeIn.duration(160)} exiting={FadeOut.duration(120)} style={[StyleSheet.absoluteFill, styles.busy]} accessibilityLiveRegion="polite">
      <Board inner={styles.busyIn}>
        <Animated.View style={s}><Art name="paw" size={52} /></Animated.View>
        <Txt kind="display" size={20} color={C.cream} drop center>{line}</Txt>
      </Board>
    </Animated.View>
  );
};

const TONE = { good: ['check', '#dbe9a8'], bad: ['revenge', '#f3c4a4'], plain: ['paw', '#f4e6c1'] } as const;

const ToastSign = ({ toast, onDone }: { toast: Toast; onDone: () => void }) => {
  const safe = useSafeAreaInsets();
  useEffect(() => {
    if (toast.tone === 'bad') playSfx('denied');
    else if (toast.tone === 'good') playSfx('met');
  }, [toast]);
  const done = useRef(onDone);
  done.current = onDone;
  useEffect(() => {
    const t = setTimeout(() => done.current(), 1800 + toast.text.length * 40);
    return () => clearTimeout(t);
  }, [toast]);
  const [icon, tint] = TONE[toast.tone];
  return (
    <Animated.View
      entering={SlideInUp.springify().damping(15).stiffness(170)} exiting={SlideOutUp.duration(200)}
      style={[styles.toast, { top: safe.top + 8 }]} pointerEvents="box-none" accessibilityLiveRegion="polite">
      <Tap a11y={toast.text} onPress={onDone}>
        <Board look="parchment" inner={[styles.toastIn, { backgroundColor: tint }]}>
          <Art name={icon} size={30} />
          <Txt kind="bold" size={17} style={styles.toastText}>{toast.text}</Txt>
        </Board>
      </Tap>
    </Animated.View>
  );
};

/** Watches the save for creatures that changed form, and queues them up. */
const useGrown = (): [{ c: Creature; was: number } | null, () => void] => {
  const { view } = useGame();
  const levels = useRef<Map<string, number> | null>(null);
  const [queue, setQueue] = useState<{ c: Creature; was: number }[]>([]);
  const creatures = view.save?.creatures;
  useEffect(() => {
    if (!creatures) {
      levels.current = null;
      return;
    }
    const old = levels.current;
    const news = old
      ? creatures.filter(c => old.has(c.id) && formOf(c.level) > formOf(old.get(c.id)!)).map(c => ({ c, was: old.get(c.id)! }))
      : [];
    levels.current = new Map(creatures.map(c => [c.id, c.level]));
    if (news.length) setQueue(q => [...q, ...news]);
  }, [creatures]);
  return [queue[0] ?? null, () => setQueue(q => q.slice(1))];
};

const styles = StyleSheet.create({
  two: { flex: 2 },
  three: { flex: 3 },
  gap: { marginTop: 10, marginBottom: 6 },
  center: { alignItems: 'center', alignSelf: 'center' },
  snare: { position: 'absolute', right: -34, top: -14, transform: [{ rotate: '18deg' }] },
  busy: { alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(8,18,14,0.45)', zIndex: 80 },
  busyIn: { paddingHorizontal: 26, paddingVertical: 18, alignItems: 'center', gap: 6 },
  toast: { position: 'absolute', left: 16, right: 16, zIndex: 90 },
  toastIn: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 14, paddingVertical: 11, borderRadius: 14, minHeight: 50 },
  toastText: { flex: 1 },
});
