import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { router } from 'expo-router';
import { appAlert } from '@/components/app-alert';
import { AndroidUpdateCard } from '@/components/android-update-card';
import { Icon, type IconName } from '@/components/icons';
import { StorageRecoveryBanner } from '@/components/storage-recovery-banner';
import { Card, LoadingScreen, Screen, SectionTitle, Segmented, TextButton, Title, useEnglishChrome } from '@/components/ui';
import { colors, english, overview, radii, spacing } from '@/constants/theme';
import Constants from 'expo-constants';
import { catalogMeta, loggedFoodIds } from '@/data/catalog-constants';
import { formatEnergy } from '@/domain/nutrition';
import { localeTag } from '@/i18n/locale';
import { useI18n } from '@/i18n/use-i18n';
import { saveEnglishNav, useEnglishNav } from '@/services/english-nav';
import { useDiary, usePersonalFoods, useProfile, useSession } from '@/store/nutrition-store';
import type { EnergyUnit, NutritionTargets } from '@/types/nutrition';
import { chromeStyles } from '@/components/chrome';

const foodGroups = { vegetableServes: 5, grainServes: 6, proteinServes: 3 };
const presets: { id: 'balanced' | 'active' | 'lighter'; targets: NutritionTargets }[] = [
  { id: 'balanced', targets: { energyKcal: 2000, proteinG: 90, fibreG: 30, sodiumMg: 2000, ...foodGroups } },
  { id: 'active', targets: { energyKcal: 2400, proteinG: 130, fibreG: 32, sodiumMg: 2000, ...foodGroups } },
  { id: 'lighter', targets: { energyKcal: 1700, proteinG: 95, fibreG: 30, sodiumMg: 2000, ...foodGroups } },
];

export default function ProfileScreen() {
  const { profile, updateProfile } = useProfile();
  const { hydrated, lastBackupAt, clearAllPersonalData } = useSession();
  const { entries, clearEntries } = useDiary();
  const { verifiedFoodIds } = usePersonalFoods();
  const { t, language } = useI18n();
  const zh = language === 'zh';
  const en = language === 'en';
  const englishNav = useEnglishNav();
  if (!hydrated) return <LoadingScreen />;
  const activeId = presets.find((preset) => preset.targets.energyKcal === profile.targets.energyKcal && preset.targets.proteinG === profile.targets.proteinG)?.id;
  const confirmClear = () => appAlert(t('clearLogTitle'), t('clearLogBody'), [
    { text: t('cancel'), style: 'cancel' },
    { text: t('backupFirst'), onPress: () => router.push('/data') },
    { text: t('clearLogConfirm'), style: 'destructive', onPress: () => appAlert(t('clearLogAgainTitle'), t('clearLogAgainBody'), [
      { text: t('cancel'), style: 'cancel' },
      { text: t('delete'), style: 'destructive', onPress: clearEntries },
    ]) },
  ]);
  const confirmClearAll = () => appAlert(t('clearAllTitle'), t('clearAllBody'), [
    { text: t('cancel'), style: 'cancel' },
    { text: t('backupFirst'), onPress: () => router.push('/data') },
    { text: t('continue'), style: 'destructive', onPress: () => appAlert(t('clearAllAgainTitle'), t('clearAllAgainBody'), [
      { text: t('cancel'), style: 'cancel' },
      { text: t('profileClearAll'), style: 'destructive', onPress: () => { void clearAllPersonalData().then((ok) => { if (!ok) appAlert(t('clearAllFailedTitle'), t('clearAllFailedBody')); }); } },
    ]) },
  ]);
  const dexCount = loggedFoodIds(entries).length;
  const presetCopy = {
    balanced: [t('presetBalanced'), t('presetBalancedBody')],
    active: [t('presetActive'), t('presetActiveBody')],
    lighter: [t('presetLighter'), t('presetLighterBody')],
  } as const;

  return <Screen>
    <StorageRecoveryBanner />
    <View><Title style={[styles.title, zh && styles.titleZh]}>{t('profileTitle')}</Title><Text style={styles.subtitle}>{t('profileSubtitle')}</Text></View>
    <Card style={styles.notice}>
      <Text style={styles.noticeTitle}>{t('profileHealthTitle')}</Text><Text style={styles.noticeText}>{t('profileHealthBody')}</Text>
    </Card>

    <SectionTitle>{t('profileName')}</SectionTitle>
    <Card>
      <TextInput
        value={profile.firstName}
        onChangeText={(value) => updateProfile({ ...profile, firstName: value })}
        placeholder={t('profileNamePlaceholder')}
        placeholderTextColor={colors.inkMuted}
        style={styles.nameInput}
        autoCapitalize="words"
      />
    </Card>

    <Card>
      <Text style={styles.presetLabel}>{t('profileDexTitle')}</Text>
      <Text style={styles.presetDescription}>{t('profileDexBody', {
        logged: dexCount,
        featured: catalogMeta.counts.featured,
        official: catalogMeta.counts.ausnut + catalogMeta.counts.afcdExtra,
        usda: catalogMeta.counts.usda,
        verified: verifiedFoodIds.length,
      })}</Text>
    </Card>

    {language === 'en' ? <>
      <SectionTitle>{t('englishNavTitle')}</SectionTitle>
      <Text style={styles.presetDescription}>{t('englishNavBody')}</Text>
      <Segmented value={englishNav} onChange={(item) => { void saveEnglishNav(item); }}
        options={[{ value: 'three', label: t('englishNavThree') }, { value: 'five', label: t('englishNavFive') }]} />
    </> : null}

    <SectionTitle>{t('language')}</SectionTitle>
    <Segmented value={profile.language} onChange={(item) => updateProfile({ ...profile, language: item })}
      options={[{ value: 'zh', label: t('chinese') }, { value: 'en', label: t('english') }]} />

    <SectionTitle>{t('profileUnit')}</SectionTitle>
    <Segmented<EnergyUnit> value={profile.energyUnit} onChange={(unit) => updateProfile({ ...profile, energyUnit: unit })}
      options={[{ value: 'kj', label: 'kJ' }, { value: 'kcal', label: 'kcal' }]} />

    <SectionTitle>{t('profilePresets')}</SectionTitle>
    <View style={[styles.presetList, en && styles.listEn]}>{presets.map((preset) => {
      const active = activeId === preset.id;
      const [label, description] = presetCopy[preset.id];
      return <Pressable key={preset.id} accessibilityRole="radio" accessibilityState={{ checked: active }} onPress={() => updateProfile({ ...profile, targets: preset.targets })} style={[styles.preset, en && styles.presetEn, active && (en ? styles.presetActiveEn : styles.presetActive)]}>
        <View style={styles.presetMain}><Text style={[styles.presetLabel, active && styles.presetLabelActive]}>{label}</Text><Text style={styles.presetDescription}>{description}</Text></View>
        {en && active ? <Icon name="check" color={english.brand} size={18} /> : null}
        <View style={styles.presetValues}><Text style={styles.presetEnergy}>{formatEnergy(preset.targets.energyKcal, profile.energyUnit, 0, language)}</Text><Text style={styles.presetProtein}>{t('presetProtein', { grams: preset.targets.proteinG })}</Text></View>
      </Pressable>;
    })}</View>

    <SectionTitle>{t('profileSettings')}</SectionTitle>
    <View style={[styles.actionList, zh && styles.actionListZh, en && styles.listEn]}>
      <SettingsRow icon="sparkle" title={t('settingsAi')} description={t('settingsAiBody')} onPress={() => router.push('/ai-settings')} />
      <SettingsRow icon="flame" title={t('settingsDrinks')} description={t('settingsDrinksBody')} onPress={() => router.push('/drink')} />
      <SettingsRow icon="book" title={t('settingsPlan')} description={t('settingsPlanBody')} onPress={() => router.push('/plan')} />
      <SettingsRow icon="search" title={t('settingsNearby')} description={t('settingsNearbyBody')} onPress={() => router.push('/nearby')} />
      <SettingsRow icon="pot" title={t('settingsPrep')} description={t('settingsPrepBody')} onPress={() => router.push('/prep')} />
      <SettingsRow icon="chart" title={t('settingsCompare')} description={t('settingsCompareBody')} onPress={() => router.push('/compare')} />
      <SettingsRow icon="barcode" title={t('settingsPacks')} description={t('settingsPacksBody')} onPress={() => router.push('/food-packs')} />
      <SettingsRow icon="chart" title={t('settingsTrends')} description={t('settingsTrendsBody')} onPress={() => router.push('/trends')} />
      <SettingsRow icon="backup" title={t('settingsBackup')} description={lastBackupAt ? t('settingsBackupAt', { when: new Date(lastBackupAt).toLocaleString(localeTag(language)) }) : t('settingsBackupNone')} onPress={() => router.push('/data')} />
      <SettingsRow icon="shield" title={t('settingsPrivacy')} description={t('settingsPrivacyBody')} onPress={() => router.push('/privacy')} />
      <SettingsRow icon="info" title={t('settingsGuide')} description={t('settingsGuideBody')} onPress={() => router.push('/onboarding')} />
      <SettingsRow icon="chat" title={t('settingsFeedback')} description={t('settingsFeedbackBody')} onPress={() => router.push('/feedback')} />
      <SettingsRow icon="list" title={t('settingsMetrics')} description={t('settingsMetricsBody')} onPress={() => router.push('/metrics')} />
    </View>

    <SectionTitle>{t('profilePrinciples')}</SectionTitle>
    <Card style={styles.principles}>
      {[t('profilePrinciple1'), t('profilePrinciple2'), t('profilePrinciple3'), t('profilePrinciple4')].map((item) => <View key={item} style={styles.principleRow}><Icon name="check" color={colors.brand} size={16} /><Text style={styles.principleText}>{item}</Text></View>)}
    </Card>

    <AndroidUpdateCard />

    <Card style={styles.dataCard}><View style={styles.dataText}><Text style={styles.dataTitle}>{t('profileLocalData')}</Text><Text style={styles.dataDescription}>{t('profileLocalDataBody')}</Text></View><View><TextButton label={t('profileClearLog')} tone="danger" onPress={confirmClear} /><TextButton label={t('profileClearAll')} tone="danger" onPress={confirmClearAll} /></View></Card>

    <SectionTitle>{t('profileAbout')}</SectionTitle>
    <Card>
      <Text style={styles.presetLabel}>{t('profileAboutTitle')}</Text>
      <Text style={styles.presetDescription}>{t('profileAboutVersion', { version: Constants.expoConfig?.version ?? '1.1.5', catalog: catalogMeta.version })}</Text>
      <Text style={styles.aboutBody}>{t('profileAboutBody')}</Text>
    </Card>
    <Text style={styles.version}>{t('profileAboutTitle')} {Constants.expoConfig?.version ?? '1.1.5'} · {catalogMeta.version}</Text>
  </Screen>;
}

function SettingsRow({ icon, title, description, onPress }: { icon: IconName; title: string; description: string; onPress: () => void }) {
  const en = useEnglishChrome();
  return <Pressable accessibilityRole="button" onPress={onPress} style={[styles.actionRow, en && styles.actionRowEn]}>
    <View style={styles.actionIcon}><Icon name={icon} color={en ? english.ink : colors.brand} size={20} /></View>
    <View style={styles.actionMain}><Text style={[styles.actionTitle, en && styles.actionTitleEn]}>{title}</Text><Text style={styles.actionDescription}>{description}</Text></View>
    <Icon name="chevronRight" color={en ? english.muted : colors.brand} size={18} />
  </Pressable>;
}

const styles = chromeStyles(StyleSheet.create({
  title: { color: colors.ink, fontSize: 28, fontWeight: '800', letterSpacing: -0.7 }, titleZh: { color: overview.ink, fontSize: 30, fontWeight: '700', letterSpacing: -0.4 }, subtitle: { color: colors.inkMuted, fontSize: 13, marginTop: 5 },
  notice: { backgroundColor: colors.amberSoft, borderColor: '#E9CF9E' }, noticeTitle: { color: colors.amber, fontSize: 14, fontWeight: '800', marginBottom: spacing.sm }, noticeText: { color: colors.ink, fontSize: 13, lineHeight: 21 },
  nameInput: { minHeight: 44, color: colors.ink, fontSize: 16, fontWeight: '600', padding: 0 },
  aboutBody: { color: colors.inkMuted, fontSize: 13, lineHeight: 20, marginTop: spacing.sm },
  presetList: { gap: spacing.md }, preset: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, padding: spacing.lg, borderRadius: radii.md, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border },
  presetActive: { borderColor: colors.brand, backgroundColor: colors.brandSoft }, presetMain: { flex: 1, gap: 4 }, presetLabel: { color: colors.ink, fontSize: 16, fontWeight: '700' }, presetLabelActive: { color: colors.brandDark },
  presetDescription: { color: colors.inkMuted, fontSize: 12 }, presetValues: { alignItems: 'flex-end', gap: 4 }, presetEnergy: { color: colors.ink, fontSize: 13, fontWeight: '700' }, presetProtein: { color: colors.inkMuted, fontSize: 11 },
  unitRow: { flexDirection: 'row', gap: spacing.sm }, unitChip: { flex: 1, paddingVertical: 12, borderRadius: radii.sm, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, alignItems: 'center' },
  unitChipActive: { backgroundColor: colors.brand, borderColor: colors.brand }, unitChipText: { color: colors.inkMuted, fontSize: 14, fontWeight: '700' }, unitChipTextActive: { color: colors.white },
  principles: { gap: spacing.md }, principleRow: { flexDirection: 'row', gap: spacing.md, alignItems: 'flex-start' }, principleText: { flex: 1, color: colors.ink, fontSize: 13, lineHeight: 20 },
  actionList: { overflow: 'hidden', backgroundColor: colors.surface, borderRadius: radii.md, borderWidth: 1, borderColor: colors.border }, actionListZh: { borderRadius: 16, borderColor: overview.line }, actionRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingHorizontal: spacing.lg, paddingVertical: spacing.md, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border }, actionIcon: { width: 28, alignItems: 'center' }, actionMain: { flex: 1, gap: 3 }, actionTitle: { color: colors.ink, fontSize: 14, fontWeight: '700' }, actionDescription: { color: colors.inkMuted, fontSize: 12, lineHeight: 18 },
  dataCard: { flexDirection: 'row', alignItems: 'center', gap: spacing.md }, dataText: { flex: 1, gap: 3 }, dataTitle: { color: colors.ink, fontSize: 15, fontWeight: '700' }, dataDescription: { color: colors.inkMuted, fontSize: 12 },
  version: { color: colors.inkMuted, fontSize: 11, textAlign: 'center', marginTop: spacing.sm },
  listEn: { gap: 0, backgroundColor: 'transparent', borderWidth: 0, borderRadius: 0, borderTopWidth: StyleSheet.hairlineWidth, borderColor: english.line },
  presetEn: { borderWidth: 0, borderRadius: 0, backgroundColor: 'transparent', paddingHorizontal: 0, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: english.line },
  presetActiveEn: { backgroundColor: 'transparent' },
  actionRowEn: { paddingHorizontal: 0, paddingVertical: 14, borderBottomColor: english.line },
  actionTitleEn: { color: english.ink, fontSize: 16, fontWeight: '600' },
}));
