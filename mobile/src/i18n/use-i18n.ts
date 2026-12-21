import { useMemo } from 'react';
import { localeTag } from '@/i18n/locale';
import { t, tn, type MessageKey, type MessageParams } from '@/i18n/messages';
import { useProfile } from '@/store/nutrition-store';
import type { AppLanguage } from '@/types/nutrition';

export function useI18n() {
  const language = useProfile().profile.language;
  return useMemo(() => ({
    language,
    locale: localeTag(language),
    t: (key: MessageKey, params?: MessageParams) => t(language, key, params),
    tn: (one: MessageKey, other: MessageKey, count: number, params?: MessageParams) => tn(language, one, other, count, params),
  }), [language]);
}

export function useLanguage(): AppLanguage {
  return useProfile().profile.language;
}
