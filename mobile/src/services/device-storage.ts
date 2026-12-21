import AsyncStorage from '@react-native-async-storage/async-storage';

const FAIL_SLICE_KEY = 'shiheng.debug.failSlice';
const FAIL_SECURE_KEY = 'shiheng.debug.failSecureStore';

function debugEnabled(): boolean {
  return typeof __DEV__ !== 'undefined' ? __DEV__ : process.env.NODE_ENV !== 'production';
}

async function debugFlag(name: string): Promise<string | null> {
  if (!debugEnabled()) return null;
  try {
    const web = globalThis.localStorage?.getItem(name);
    if (web) return web;
  } catch {
    // Native builds do not expose localStorage.
  }
  return AsyncStorage.getItem(name).catch(() => null);
}

export async function setDebugFlag(name: 'failSlice' | 'failSecureStore', value: string | null): Promise<void> {
  if (!debugEnabled()) return;
  const key = name === 'failSlice' ? FAIL_SLICE_KEY : FAIL_SECURE_KEY;
  try {
    if (value) globalThis.localStorage?.setItem(key, value);
    else globalThis.localStorage?.removeItem(key);
  } catch {
    // Native builds do not expose localStorage.
  }
  if (value) await AsyncStorage.setItem(key, value);
  else await AsyncStorage.removeItem(key);
}

export async function simulatedSliceFailure(key: string): Promise<boolean> {
  const fail = await debugFlag(FAIL_SLICE_KEY);
  return Boolean(fail && (fail === '*' || fail === key || key.includes(fail)));
}

export async function simulatedSecureStoreFailure(): Promise<boolean> {
  return (await debugFlag(FAIL_SECURE_KEY)) === '1';
}

export async function setStoredItem(key: string, value: string): Promise<void> {
  if (await simulatedSliceFailure(key)) {
    throw new Error(`simulated write failure for ${key}`);
  }
  await AsyncStorage.setItem(key, value);
}
