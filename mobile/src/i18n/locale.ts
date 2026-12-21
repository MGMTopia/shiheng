import { getLocales } from 'expo-localization';
import type { AppLanguage } from '@/types/nutrition';

const LANGUAGE_HINT_KEY = 'shiheng.language';
let rememberedLanguage: AppLanguage | null = null;

export function rememberAppLanguage(language: AppLanguage) {
  rememberedLanguage = language;
  try {
    if (typeof localStorage !== 'undefined') localStorage.setItem(LANGUAGE_HINT_KEY, language);
  } catch {
    // Native has no localStorage; the in-memory hint still covers this session.
  }
}

export function currentAppLanguage(): AppLanguage {
  if (rememberedLanguage) return rememberedLanguage;
  try {
    if (typeof localStorage !== 'undefined') {
      const stored = localStorage.getItem(LANGUAGE_HINT_KEY);
      if (stored === 'en' || stored === 'zh') return stored;
    }
  } catch {
    // Ignore storage access errors and fall back to the device language.
  }
  return deviceAppLanguage();
}

/** New installs follow the device language. Non-Chinese devices start in English. */
export function deviceAppLanguage(): AppLanguage {
  try {
    const code = getLocales()[0]?.languageCode?.toLowerCase() ?? '';
    return code.startsWith('zh') ? 'zh' : 'en';
  } catch {
    return 'en';
  }
}

export function localeTag(language: AppLanguage): 'zh-CN' | 'en-AU' {
  return language === 'en' ? 'en-AU' : 'zh-CN';
}

export function defaultFirstName(language: AppLanguage): string {
  return language === 'en' ? 'friend' : '朋友';
}
