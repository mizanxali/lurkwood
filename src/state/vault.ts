import AsyncStorage from '@react-native-async-storage/async-storage';
import type { Vault } from './store';

const KEY = 'lurkwood.save.1';

/** AsyncStorage resolves a write once its database transaction is committed. */
export const phoneVault: Vault = {
  read: () => AsyncStorage.getItem(KEY),
  write: s => AsyncStorage.setItem(KEY, s),
  clear: () => AsyncStorage.removeItem(KEY),
};
