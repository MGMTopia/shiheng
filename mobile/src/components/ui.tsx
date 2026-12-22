import { PropsWithChildren, ReactNode } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleProp, StyleSheet, Text, View, ViewStyle } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { colors, overview, radii, shadows, spacing } from '@/constants/theme';
import { currentAppLanguage } from '@/i18n/locale';
import { t } from '@/i18n/messages';
import { useProfile } from '@/store/nutrition-store';
import type { FoodSource } from '@/types/nutrition';

export function Screen({ children, scroll = true, footer, backgroundColor }: PropsWithChildren<{ scroll?: boolean; footer?: ReactNode; backgroundColor?: string }>) {
  const language = useProfile().profile.language;
  const light = language === 'zh' || language === 'en';
  const bg = backgroundColor ?? (light ? overview.background : colors.background);
  const content = <View style={[styles.screenContent, !scroll && styles.fill]}>{children}</View>;
  return <SafeAreaView edges={footer ? ['top', 'bottom'] : ['top']} style={[styles.safeArea, { backgroundColor: bg }]}>{scroll
    ? <ScrollView contentContainerStyle={footer ? styles.scrollContentWithFooter : styles.scrollContent} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">{content}</ScrollView>
    : content}{footer ? <View style={[styles.footer, { backgroundColor: bg, borderTopColor: light ? overview.line : colors.border }]}>{footer}</View> : null}</SafeAreaView>;
}

export function Card({ children, style }: PropsWithChildren<{ style?: StyleProp<ViewStyle> }>) {
  const language = useProfile().profile.language;
  return <View style={[styles.card, (language === 'zh' || language === 'en') && styles.cardZh, style]}>{children}</View>;
}

export function SectionTitle({ children, action }: PropsWithChildren<{ action?: ReactNode }>) {
  return <View style={styles.sectionHeader}><Text style={styles.sectionTitle}>{children}</Text>{action}</View>;
}

export function PrimaryButton({ label, onPress, disabled = false }: { label: string; onPress: () => void; disabled?: boolean }) {
  const language = useProfile().profile.language;
  return <Pressable disabled={disabled} onPress={onPress} style={({ pressed }) => [styles.primaryButton, (language === 'zh' || language === 'en') && styles.primaryButtonZh, pressed && styles.pressed, disabled && styles.disabled]}>
    <Text style={styles.primaryButtonText}>{label}</Text>
  </Pressable>;
}

export function TextButton({ label, onPress, tone = 'brand' }: { label: string; onPress: () => void; tone?: 'brand' | 'danger' }) {
  return <Pressable onPress={onPress} hitSlop={8}><Text style={[styles.textButton, tone === 'danger' && styles.textButtonDanger]}>{label}</Text></Pressable>;
}

export function Chip({ label, active = false, onPress, tone = 'brand' }: { label: string; active?: boolean; onPress?: () => void; tone?: 'brand' | 'amber' }) {
  return <Pressable onPress={onPress} disabled={!onPress} style={({ pressed }) => [styles.chip, active && (tone === 'amber' ? styles.chipActiveAmber : styles.chipActive), pressed && styles.pressed]}>
    <Text style={[styles.chipText, active && styles.chipTextActive]}>{label}</Text>
  </Pressable>;
}

export function SecondaryButton({ label, onPress, disabled = false }: { label: string; onPress: () => void; disabled?: boolean }) {
  return <Pressable disabled={disabled} onPress={onPress} style={({ pressed }) => [styles.secondaryButton, pressed && styles.pressed, disabled && styles.disabled]}>
    <Text style={styles.secondaryButtonText}>{label}</Text>
  </Pressable>;
}

export function Notice({ children, tone = 'info' }: PropsWithChildren<{ tone?: 'info' | 'warn' | 'error' }>) {
  return <View style={[styles.notice, tone === 'warn' && styles.noticeWarn, tone === 'error' && styles.noticeError]}>
    <Text style={[styles.noticeText, tone === 'error' && styles.noticeTextError]}>{children}</Text>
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
});
