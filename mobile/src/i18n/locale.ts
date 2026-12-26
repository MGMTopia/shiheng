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

/** The stored placeholder name follows the current language ("friend" was saved when the phone was in English). */
export function displayFirstName(stored: string, language: AppLanguage): string {
  const name = stored.trim();
  return name === defaultFirstName('en') || name === defaultFirstName('zh') ? defaultFirstName(language) : name;
}

const ZH_WEEKDAYS = '日一二三四五六';

/**
 * Dates on the home screen. Chinese is built by hand: some Android builds ship JavaScript date
 * formatting without Chinese data and silently print English.
 */
export function formatDayLabel(date: Date, language: AppLanguage, style: 'long' | 'short' | 'narrow'): string {
  if (language === 'zh') {
    const weekday = ZH_WEEKDAYS[date.getDay()];
    if (style === 'narrow') return weekday;
    return style === 'long' ? `${date.getMonth() + 1}月${date.getDate()}日星期${weekday}` : `${date.getMonth() + 1}月${date.getDate()}日 周${weekday}`;
  }
  const options: Intl.DateTimeFormatOptions = style === 'long' ? { month: 'long', day: 'numeric', weekday: 'long' }
    : style === 'short' ? { weekday: 'short', day: 'numeric', month: 'short' } : { weekday: 'narrow' };
  return new Intl.DateTimeFormat(localeTag(language), options).format(date);
}
