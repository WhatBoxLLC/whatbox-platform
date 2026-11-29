// Small key-value wrapper: localStorage on the web, AsyncStorage on iOS/Android.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';

const web = Platform.OS === 'web';

/** Web only: kept until the browser tab closes ("not my device"). Native apps always remember. */
export const tabStorage = {
  get(key: string): string | null { try { return web ? globalThis.sessionStorage?.getItem(key) ?? null : null; } catch { return null; } },
  set(key: string, value: string | null) {
    try { if (web) { if (value === null) globalThis.sessionStorage?.removeItem(key); else globalThis.sessionStorage?.setItem(key, value); } } catch { /* blocked */ }
  },
};

export const storage = {
  async get(key: string): Promise<string | null> {
    try {
      return web ? globalThis.localStorage?.getItem(key) ?? null : await AsyncStorage.getItem(key);
    } catch { return null; }
  },
  async set(key: string, value: string | null): Promise<void> {
    try {
      if (web) {
        if (value === null) globalThis.localStorage?.removeItem(key);
        else globalThis.localStorage?.setItem(key, value);
      } else if (value === null) await AsyncStorage.removeItem(key);
      else await AsyncStorage.setItem(key, value);
    } catch { /* storage full or blocked: the app still works for this visit */ }
  },
};
