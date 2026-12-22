import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSyncExternalStore } from 'react';

export const ENGLISH_NAV_KEY = '@shiheng/english-nav/v1';
export type EnglishNavMode = 'three' | 'five';

let current: EnglishNavMode = 'three';
let loaded = false;
const listeners = new Set<() => void>();

function emit() {
  for (const listener of listeners) listener();
}

export async function loadEnglishNav(): Promise<EnglishNavMode> {
  if (loaded) return current;
  try {
    const raw = await AsyncStorage.getItem(ENGLISH_NAV_KEY);
    current = raw === 'five' ? 'five' : 'three';
  } catch {
    current = 'three';
  }
  loaded = true;
  emit();
  return current;
}

export async function saveEnglishNav(next: EnglishNavMode): Promise<void> {
  current = next;
  loaded = true;
  emit();
  await AsyncStorage.setItem(ENGLISH_NAV_KEY, next);
}

export function getEnglishNav(): EnglishNavMode {
  return current;
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  if (!loaded) void loadEnglishNav();
  return () => listeners.delete(listener);
}

export function useEnglishNav(): EnglishNavMode {
  return useSyncExternalStore(subscribe, getEnglishNav, getEnglishNav);
}
