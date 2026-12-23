import { colors, english } from '@/constants/theme';
import { currentAppLanguage } from '@/i18n/locale';

/**
 * English editorial skin for a screen's own styles. In English, the soft mint fills, bright green,
 * pill shapes, shadows and heavy weights of the shared Chinese look give way to the English Today
 * screen's white, deep green, hairline and lighter type. Chinese reads the styles unchanged.
 *
 * Wrap a StyleSheet: `const styles = chromeStyles(StyleSheet.create({ ... }))`.
 */
const FILL: Record<string, string> = {
  [colors.background]: english.background,
  [colors.brandSoft]: english.soft, // also colors.surfaceMuted
  [colors.brand]: english.brand,
  [colors.brandDark]: english.brand,
  '#DDF0E2': english.soft,
  '#B9E2C5': english.soft,
  '#E4F1E8': english.soft,
};
const INK: Record<string, string> = {
  [colors.brand]: english.brand,
  [colors.brandDark]: english.brand,
  [colors.ink]: english.ink,
};
const LINE: Record<string, string> = {
  [colors.border]: english.line,
  [colors.brand]: english.brand,
};
const BORDER_KEYS = ['borderColor', 'borderTopColor', 'borderBottomColor', 'borderLeftColor', 'borderRightColor'];

type Style = Record<string, unknown>;

export function englishStyle<T>(style: T): T {
  if (!style || typeof style !== 'object' || Array.isArray(style)) return style;
  const out: Style = { ...(style as Style) };
  for (const [key, value] of Object.entries(out)) {
    if (key === 'backgroundColor' && typeof value === 'string' && FILL[value]) out[key] = FILL[value];
    else if (key === 'color' && typeof value === 'string' && INK[value]) out[key] = INK[value];
    else if (BORDER_KEYS.includes(key) && typeof value === 'string' && LINE[value]) out[key] = LINE[value];
    else if (key === 'borderRadius' && typeof value === 'number') out[key] = value >= 999 ? 12 : value >= 28 ? 16 : value >= 20 ? 14 : value;
    else if (key === 'fontWeight' && (value === '800' || value === '900')) out[key] = '700';
  }
  if ('shadowOpacity' in out) out.shadowOpacity = 0;
  if ('elevation' in out) out.elevation = 0;
  return out as T;
}

export function chromeStyles<T extends Record<string, unknown>>(styles: T): T {
  const cache = new Map<string | symbol, unknown>();
  return new Proxy(styles, {
    get(target, key, receiver) {
      const base = Reflect.get(target, key, receiver);
      if (currentAppLanguage() !== 'en' || typeof key !== 'string') return base;
      if (!cache.has(key)) cache.set(key, englishStyle(base));
      return cache.get(key);
    },
  });
}
