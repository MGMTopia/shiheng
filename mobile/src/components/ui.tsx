import { PropsWithChildren, ReactNode, useRef } from 'react';
import { useScrollToTop } from 'expo-router';
import { ActivityIndicator, Pressable, ScrollView, StyleProp, StyleSheet, Text, TextStyle, View, ViewStyle } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { colors, english, fonts, overview, radii, shadows, spacing } from '@/constants/theme';
import { currentAppLanguage } from '@/i18n/locale';
import { t } from '@/i18n/messages';
import { useProfile } from '@/store/nutrition-store';
import type { FoodSource } from '@/types/nutrition';

/** True when the app is in English, which uses the editorial chrome. */
export function useEnglishChrome(): boolean {
  return useProfile().profile.language === 'en';
}

/** Page heading. English pages set it in serif, as on the English Today screen. */
export function Title({ children, style }: PropsWithChildren<{ style?: StyleProp<TextStyle> }>) {
  const en = useEnglishChrome();
  return <Text accessibilityRole="header" style={[style, en && styles.titleEn]}>{children}</Text>;
}

export function Screen({ children, scroll = true, footer, backgroundColor }: PropsWithChildren<{ scroll?: boolean; footer?: ReactNode; backgroundColor?: string }>) {
  const language = useProfile().profile.language;
  const light = language === 'zh' || language === 'en';
  const bg = backgroundColor ?? (language === 'en' ? english.background : light ? overview.background : colors.background);
  const scrollRef = useRef<ScrollView>(null);
  // On a tab screen, tapping its tab again scrolls back to the top.
  useScrollToTop(scrollRef);
  const content = <View style={[styles.screenContent, !scroll && styles.fill]}>{children}</View>;
  return <SafeAreaView edges={footer ? ['top', 'bottom'] : ['top']} style={[styles.safeArea, { backgroundColor: bg }]}>{scroll
    ? <ScrollView ref={scrollRef} contentContainerStyle={footer ? styles.scrollContentWithFooter : styles.scrollContent} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">{content}</ScrollView>
    : content}{footer ? <View style={[styles.footer, { backgroundColor: bg, borderTopColor: light ? overview.line : colors.border }]}>{footer}</View> : null}</SafeAreaView>;
}

export function Card({ children, style }: PropsWithChildren<{ style?: StyleProp<ViewStyle> }>) {
  const language = useProfile().profile.language;
  if (language === 'en') {
    // English: a flat section under a hairline. A card given its own colour (a highlight or total)
    // stays a rounded panel so the colour still reads as a block.
    const fill = StyleSheet.flatten(style)?.backgroundColor;
    const panel = fill && fill !== 'transparent' && fill !== colors.surface && fill !== colors.white;
    return <View style={[styles.card, panel ? styles.panelEn : styles.sectionEn, style]}>{children}</View>;
  }
  return <View style={[styles.card, language === 'zh' && styles.cardZh, style]}>{children}</View>;
}

export function SectionTitle({ children, action }: PropsWithChildren<{ action?: ReactNode }>) {
  const en = useEnglishChrome();
  return <View style={styles.sectionHeader}><Text accessibilityRole="header" style={[styles.sectionTitle, en && styles.sectionTitleEn]}>{children}</Text>{action}</View>;
}

export function PrimaryButton({ label, onPress, disabled = false }: { label: string; onPress: () => void; disabled?: boolean }) {
  const language = useProfile().profile.language;
  return <Pressable disabled={disabled} onPress={onPress} style={({ pressed }) => [styles.primaryButton, (language === 'zh' || language === 'en') && styles.primaryButtonZh, language === 'en' && styles.primaryButtonEn, pressed && styles.pressed, disabled && styles.disabled]}>
    <Text style={styles.primaryButtonText}>{label}</Text>
  </Pressable>;
}

export function TextButton({ label, onPress, tone = 'brand' }: { label: string; onPress: () => void; tone?: 'brand' | 'danger' }) {
  const en = useEnglishChrome();
  return <Pressable onPress={onPress} hitSlop={8}><Text style={[styles.textButton, en && styles.textButtonEn, tone === 'danger' && styles.textButtonDanger]}>{label}</Text></Pressable>;
}

export function Chip({ label, active = false, onPress, tone = 'brand' }: { label: string; active?: boolean; onPress?: () => void; tone?: 'brand' | 'amber' }) {
  const en = useEnglishChrome();
  return <Pressable accessibilityRole={onPress ? 'button' : undefined} accessibilityState={onPress ? { selected: active } : undefined} onPress={onPress} disabled={!onPress} style={({ pressed }) => [styles.chip, en && styles.chipEn, active && (tone === 'amber' ? styles.chipActiveAmber : en ? styles.chipActiveEn : styles.chipActive), pressed && styles.pressed]}>
    <Text style={[styles.chipText, en && styles.chipTextEn, active && styles.chipTextActive]}>{label}</Text>
  </Pressable>;
}

export function SecondaryButton({ label, onPress, disabled = false }: { label: string; onPress: () => void; disabled?: boolean }) {
  const en = useEnglishChrome();
  return <Pressable accessibilityRole="button" disabled={disabled} onPress={onPress} style={({ pressed }) => [styles.secondaryButton, en && styles.secondaryButtonEn, pressed && styles.pressed, disabled && styles.disabled]}>
    <Text style={[styles.secondaryButtonText, en && styles.secondaryButtonTextEn]}>{label}</Text>
  </Pressable>;
}

export function Notice({ children, tone = 'info' }: PropsWithChildren<{ tone?: 'info' | 'warn' | 'error' }>) {
  const en = useEnglishChrome();
  return <View style={[styles.notice, tone === 'warn' && styles.noticeWarn, tone === 'error' && styles.noticeError, en && styles.noticeEn, en && tone === 'warn' && styles.noticeWarnEn, en && tone === 'error' && styles.noticeErrorEn]}>
    <Text style={[styles.noticeText, tone === 'error' && styles.noticeTextError]}>{children}</Text>
  </View>;
}

/**
 * A row of mutually exclusive options. Chinese: separate rounded buttons. English: one hairline
 * segmented bar with the chosen option in ink.
 */
export function Segmented<T extends string>({ options, value, onChange }: { options: readonly { value: T; label: string }[]; value: T | undefined; onChange: (value: T) => void }) {
  const en = useEnglishChrome();
  return <View accessibilityRole="radiogroup" style={en ? styles.segmentedEn : styles.segmented}>
    {options.map((option, index) => {
      const active = option.value === value;
      return <Pressable key={option.value} accessibilityRole="radio" accessibilityState={{ checked: active }} onPress={() => onChange(option.value)}
        style={({ pressed }) => [en ? styles.segmentEn : styles.segment, en && index > 0 && styles.segmentDividerEn, active && (en ? styles.segmentActiveEn : styles.segmentActive), pressed && styles.pressed]}>
        <Text style={[en ? styles.segmentTextEn : styles.segmentText, active && styles.segmentTextActive]}>{option.label}</Text>
      </Pressable>;
    })}
  </View>;
}

export function LoadingScreen() {
  const language = currentAppLanguage();
  return <SafeAreaView style={[styles.loading, styles.loadingZh]}><ActivityIndicator color={overview.brand} size="large" /><Text style={styles.muted}>{t(language, 'loadingRecords')}</Text></SafeAreaView>;
}

export function SourceBadge({ confidence, dataset }: { confidence: FoodSource['confidence']; dataset?: FoodSource['dataset'] }) {
  const language = useProfile().profile.language;
  const label = confidence === 'high' ? t(language, 'sourceHigh')
    : confidence === 'medium' ? t(language, 'sourceMedium')
    : dataset === 'recipe-estimate' ? t(language, 'sourceRecipe')
    : dataset === 'open-food-facts' ? t(language, 'sourceLabel')
    : dataset === 'user-entry' ? t(language, 'sourceUser')
    : dataset === 'ai-estimate' ? t(language, 'sourceAi')
    : t(language, 'sourceEstimate');
  return <View style={[styles.badge, confidence === 'estimate' && styles.badgeEstimate]}><Text style={styles.badgeText}>{label}</Text></View>;
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: colors.background }, scrollContent: { paddingBottom: 120 }, scrollContentWithFooter: { paddingBottom: spacing.xl },
  footer: { paddingHorizontal: spacing.lg, paddingTop: spacing.sm, paddingBottom: spacing.sm, backgroundColor: colors.background, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
  screenContent: { paddingHorizontal: spacing.lg, paddingTop: spacing.md, gap: spacing.lg },
  fill: { flex: 1, minHeight: 0, paddingBottom: spacing.md },
  card: { backgroundColor: colors.surface, borderRadius: radii.md, borderWidth: 0, padding: spacing.lg, ...shadows.card },
  cardZh: { borderRadius: 16, borderWidth: 1, borderColor: overview.line, shadowOpacity: 0, elevation: 0 },
  sectionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  sectionTitle: { fontSize: 20, fontWeight: '700', color: colors.ink, letterSpacing: -0.3 },
  primaryButton: { minHeight: 54, backgroundColor: colors.brand, borderRadius: radii.pill, alignItems: 'center', justifyContent: 'center', paddingHorizontal: spacing.xl },
  primaryButtonZh: { backgroundColor: overview.brand, borderRadius: 16 },
  primaryButtonText: { color: colors.white, fontSize: 16, fontWeight: '700' }, pressed: { opacity: 0.78, transform: [{ scale: 0.99 }] }, disabled: { opacity: 0.45 },
  textButton: { color: colors.brand, fontSize: 14, fontWeight: '700' }, textButtonDanger: { color: colors.red },
  loading: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.background, gap: spacing.md },
  loadingZh: { backgroundColor: overview.background }, muted: { color: colors.inkMuted, fontSize: 14 },
  badge: { paddingHorizontal: 9, paddingVertical: 5, borderRadius: radii.pill, backgroundColor: colors.brandSoft }, badgeEstimate: { backgroundColor: colors.amberSoft },
  badgeText: { color: colors.brandDark, fontSize: 11, fontWeight: '700' },
  chip: { paddingHorizontal: 14, paddingVertical: 9, borderRadius: radii.pill, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border },
  chipActive: { backgroundColor: colors.brand, borderColor: colors.brand }, chipActiveAmber: { backgroundColor: colors.amber, borderColor: colors.amber },
  chipText: { color: colors.inkMuted, fontSize: 13, fontWeight: '700' }, chipTextActive: { color: colors.white },
  secondaryButton: { minHeight: 48, backgroundColor: colors.brandSoft, borderRadius: radii.pill, alignItems: 'center', justifyContent: 'center', paddingHorizontal: spacing.xl },
  secondaryButtonText: { color: colors.brandDark, fontSize: 15, fontWeight: '700' },
  notice: { backgroundColor: colors.blueSoft, borderRadius: radii.sm, padding: spacing.md }, noticeWarn: { backgroundColor: colors.amberSoft }, noticeError: { backgroundColor: colors.redSoft },
  noticeText: { color: colors.ink, fontSize: 13, lineHeight: 20 }, noticeTextError: { color: colors.red },
  segmented: { flexDirection: 'row', gap: spacing.sm },
  segment: { flex: 1, paddingVertical: 12, borderRadius: radii.sm, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, alignItems: 'center' },
  segmentActive: { backgroundColor: colors.brand, borderColor: colors.brand },
  segmentText: { color: colors.inkMuted, fontSize: 14, fontWeight: '700' }, segmentTextActive: { color: colors.white },
  // English editorial chrome.
  segmentedEn: { flexDirection: 'row', borderWidth: 1, borderColor: english.line, borderRadius: 12, overflow: 'hidden' },
  segmentEn: { flex: 1, minHeight: 44, alignItems: 'center', justifyContent: 'center', paddingHorizontal: spacing.sm, backgroundColor: english.background },
  segmentDividerEn: { borderLeftWidth: 1, borderLeftColor: english.line },
  segmentActiveEn: { backgroundColor: english.ink },
  segmentTextEn: { color: english.ink, fontSize: 14, fontWeight: '600' },
  titleEn: { fontFamily: fonts.serif, fontWeight: '600', fontSize: 34, lineHeight: 41, letterSpacing: -0.3 },
  sectionEn: { backgroundColor: 'transparent', borderRadius: 0, paddingHorizontal: 0, paddingTop: spacing.lg, paddingBottom: spacing.xs, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: english.line, shadowOpacity: 0, elevation: 0 },
  panelEn: { borderRadius: 16, shadowOpacity: 0, elevation: 0 },
  sectionTitleEn: { color: english.ink, fontFamily: fonts.serif, fontWeight: '600', fontSize: 24, letterSpacing: -0.2 },
  primaryButtonEn: { backgroundColor: english.brand, borderRadius: 16 },
  textButtonEn: { color: english.brand, textDecorationLine: 'underline' },
  chipEn: { borderRadius: 10, borderColor: english.line, backgroundColor: english.background, paddingHorizontal: 12, paddingVertical: 8 },
  chipActiveEn: { backgroundColor: english.ink, borderColor: english.ink },
  chipTextEn: { color: english.ink, fontWeight: '600' },
  secondaryButtonEn: { backgroundColor: english.background, borderWidth: 1, borderColor: english.brand, borderRadius: 16, minHeight: 48 },
  secondaryButtonTextEn: { color: english.brand },
  noticeEn: { backgroundColor: english.soft, borderRadius: 0, borderLeftWidth: 3, borderLeftColor: english.brand },
  noticeWarnEn: { backgroundColor: colors.amberSoft, borderLeftColor: colors.amber },
  noticeErrorEn: { backgroundColor: colors.redSoft, borderLeftColor: colors.red },
});
