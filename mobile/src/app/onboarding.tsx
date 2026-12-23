import AsyncStorage from '@react-native-async-storage/async-storage';
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { appAlert } from '@/components/app-alert';
import { BrandMarkTile } from '@/components/brand-mark';
import { Card, PrimaryButton, Screen, Title } from '@/components/ui';
import { colors, radii, spacing } from '@/constants/theme';
import { useI18n } from '@/i18n/use-i18n';
import { loadAiSettings, saveAiSettings } from '@/services/ai-settings';
import { incrementLocalMetric } from '@/services/local-metrics';
import { useProfile, useSession } from '@/store/nutrition-store';
import type { AppLanguage, EnergyUnit } from '@/types/nutrition';
import { chromeStyles } from '@/components/chrome';

const ONBOARDING_KEY = '@shiheng/onboarding-complete/v1';

export default function OnboardingScreen() {
  const { hydrated } = useSession();
  const { profile, updateProfile } = useProfile();
  const { t, language } = useI18n();
  const [saving, setSaving] = useState(false);
  const [energyOverride, setEnergyOverride] = useState<EnergyUnit | null>(null);
  const energyUnit = energyOverride ?? profile.energyUnit;

  const setLanguage = (next: AppLanguage) => updateProfile({ ...profile, language: next });

  const start = async () => {
    if (!hydrated) return;
    setSaving(true);
    try {
      updateProfile({ ...profile, energyUnit, language });
      const existing = await loadAiSettings();
      await saveAiSettings({ ...existing, onlineBarcodeLookup: existing.onlineBarcodeLookup === true });
      await AsyncStorage.setItem(ONBOARDING_KEY, 'done');
      await incrementLocalMetric('onboarding_completed');
      router.replace('/(tabs)');
    } catch {
      appAlert(t('onboardingSaveFailTitle'), t('onboardingSaveFailBody'));
    } finally {
      setSaving(false);
    }
  };

  const principles = [
    [t('onboardingP1Title'), t('onboardingP1Body')],
    [t('onboardingP2Title'), t('onboardingP2Body')],
    [t('onboardingP3Title'), t('onboardingP3Body')],
    [t('onboardingP4Title'), t('onboardingP4Body')],
  ] as const;

  return <Screen>
    <View style={styles.hero}>
      <BrandMarkTile size={72} />
      <Text style={styles.kicker}>{t('onboardingKicker')}</Text>
      <Title style={styles.title}>{t('onboardingTitle')}</Title>
      <Text style={styles.subtitle}>{t('onboardingSubtitle')}</Text>
    </View>

    <Card style={styles.unitCard}>
      <Text style={styles.unitTitle}>{t('onboardingLangTitle')}</Text>
      <View style={styles.unitRow}>
        {(['en', 'zh'] as const).map((item) => <Pressable key={item} onPress={() => setLanguage(item)} style={[styles.unitChip, language === item && styles.unitChipActive]}>
          <Text style={[styles.unitChipText, language === item && styles.unitChipTextActive]}>{item === 'en' ? t('english') : t('chinese')}</Text>
        </Pressable>)}
      </View>
    </Card>

    <Card style={styles.principles}>
      {principles.map(([label, description], index) => <View key={label} style={[styles.principle, index < principles.length - 1 && styles.principleBorder]}>
        <View style={styles.number}><Text style={styles.numberText}>{index + 1}</Text></View>
        <View style={styles.principleText}><Text style={styles.principleLabel}>{label}</Text><Text style={styles.principleDescription}>{description}</Text></View>
      </View>)}
    </Card>

    <Card style={styles.unitCard}>
      <Text style={styles.unitTitle}>{t('onboardingUnitTitle')}</Text>
      <Text style={styles.unitHint}>{t('onboardingUnitHint')}</Text>
      <View style={styles.unitRow}>
        <Pressable onPress={() => setEnergyOverride('kj')} style={[styles.unitChip, energyUnit === 'kj' && styles.unitChipActive]}><Text style={[styles.unitChipText, energyUnit === 'kj' && styles.unitChipTextActive]}>{t('onboardingKj')}</Text></Pressable>
        <Pressable onPress={() => setEnergyOverride('kcal')} style={[styles.unitChip, energyUnit === 'kcal' && styles.unitChipActive]}><Text style={[styles.unitChipText, energyUnit === 'kcal' && styles.unitChipTextActive]}>kcal</Text></Pressable>
      </View>
    </Card>

    <View style={styles.footer}>
      <PrimaryButton label={saving ? t('onboardingSaving') : t('onboardingStart')} onPress={start} disabled={saving || !hydrated} />
      <Pressable onPress={() => router.push('/privacy')} hitSlop={8}><Text style={styles.link}>{t('onboardingPrivacy')}</Text></Pressable>
    </View>
  </Screen>;
}

const styles = chromeStyles(StyleSheet.create({
  hero: { alignItems: 'center', paddingTop: spacing.xl, paddingBottom: spacing.md, gap: spacing.xl },
  kicker: { color: colors.brand, fontSize: 13, fontWeight: '800', letterSpacing: 0.5 },
  title: { color: colors.ink, maxWidth: 320, marginTop: spacing.sm, fontSize: 28, fontWeight: '800', lineHeight: 36, letterSpacing: -0.7, textAlign: 'center' },
  subtitle: { color: colors.inkMuted, maxWidth: 330, marginTop: spacing.md, fontSize: 13, lineHeight: 21, textAlign: 'center' },
  principles: { gap: 0 },
  principle: { flexDirection: 'row', gap: spacing.md, paddingVertical: spacing.md },
  principleBorder: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
  number: { width: 28, height: 28, alignItems: 'center', justifyContent: 'center', borderRadius: radii.pill, backgroundColor: colors.brandSoft },
  numberText: { color: colors.brandDark, fontSize: 13, fontWeight: '800' },
  principleText: { flex: 1, gap: 3 }, principleLabel: { color: colors.ink, fontSize: 15, fontWeight: '700' }, principleDescription: { color: colors.inkMuted, fontSize: 12, lineHeight: 19 },
  unitCard: { gap: spacing.sm }, unitTitle: { color: colors.ink, fontSize: 15, fontWeight: '800' }, unitHint: { color: colors.inkMuted, fontSize: 12, lineHeight: 18 },
  unitRow: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.sm },
  unitChip: { flex: 1, paddingVertical: 12, borderRadius: radii.sm, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, alignItems: 'center' },
  unitChipActive: { backgroundColor: colors.brand, borderColor: colors.brand },
  unitChipText: { color: colors.inkMuted, fontSize: 14, fontWeight: '700' }, unitChipTextActive: { color: colors.white },
  footer: { gap: spacing.lg, paddingBottom: spacing.xl }, link: { color: colors.brand, fontSize: 13, fontWeight: '700', textAlign: 'center' },
}));
