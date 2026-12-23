/// <reference types="jest" />
import { StyleSheet } from 'react-native';
import { chromeStyles, englishStyle } from '@/components/chrome';
import { colors, english } from '@/constants/theme';
import { rememberAppLanguage } from '@/i18n/locale';

const base = StyleSheet.create({
  pill: { borderRadius: 999, backgroundColor: colors.brandSoft, borderColor: colors.border, borderWidth: 1 },
  heavy: { color: colors.brand, fontWeight: '900', fontSize: 15 },
  card: { borderRadius: 20, backgroundColor: colors.surface, shadowOpacity: 0.06, elevation: 2 },
  warning: { backgroundColor: colors.amberSoft, color: colors.red },
});

test('Chinese reads a screen style unchanged', () => {
  rememberAppLanguage('zh');
  const styles = chromeStyles(base);
  expect(styles.pill).toBe(base.pill);
  expect(styles.heavy).toBe(base.heavy);
});

test('English swaps mint, bright green, pills, shadows and heavy weights', () => {
  rememberAppLanguage('en');
  const styles = chromeStyles(base);
  expect(styles.pill).toMatchObject({ borderRadius: 12, backgroundColor: english.soft, borderColor: english.line, borderWidth: 1 });
  expect(styles.heavy).toMatchObject({ color: english.brand, fontWeight: '700', fontSize: 15 });
  expect(styles.card).toMatchObject({ borderRadius: 14, backgroundColor: colors.surface, shadowOpacity: 0, elevation: 0 });
  // Meaning colours (warnings, errors) are left alone.
  expect(styles.warning).toEqual(base.warning);
  expect(styles.pill).toBe(styles.pill);
  rememberAppLanguage('zh');
});

test('non-object styles pass through', () => {
  expect(englishStyle(undefined)).toBeUndefined();
  expect(englishStyle([1, 2])).toEqual([1, 2]);
});
