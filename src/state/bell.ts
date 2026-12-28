import { AppState } from 'react-native';
import notifee, { AndroidImportance } from 'react-native-notify-kit';
import { log } from '../dev/log';

const CHANNEL = 'raids';
const RAID = 'raid';

/** Rings the phone when something happens to a creature while the game is away. */
export const askToRing = async () => {
  try {
    await notifee.requestPermission();
    await notifee.createChannel({
      id: CHANNEL, name: 'Raids', importance: AndroidImportance.HIGH, vibration: true,
    });
  } catch (e) {
    log('bell', String(e));
  }
};

export const ring = async (title: string, body: string) => {
  if (AppState.currentState === 'active') return;
  try {
    // One id: "stolen" replaces "someone is stealing", never piles up on it.
    await notifee.displayNotification({
      id: RAID, title, body,
      android: { channelId: CHANNEL, pressAction: { id: 'default' }, smallIcon: 'ic_stat_lurk' },
      ios: { sound: 'default', interruptionLevel: 'timeSensitive' },
    });
    log('rang', title);
  } catch (e) {
    log('bell', String(e));
  }
};

export const hush = () => {
  notifee.cancelNotification(RAID).catch(() => {});
};
