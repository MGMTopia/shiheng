import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { router } from 'expo-router';
import { appAlert } from '@/components/app-alert';
import { AndroidUpdateCard } from '@/components/android-update-card';
import { Icon, type IconName } from '@/components/icons';
import { StorageRecoveryBanner } from '@/components/storage-recovery-banner';
import { Card, LoadingScreen, Screen, SectionTitle, TextButton } from '@/components/ui';
import { colors, overview, radii, spacing } from '@/constants/theme';
import Constants from 'expo-constants';
import { catalogMeta, loggedFoodIds } from '@/data/catalog-constants';
import { formatEnergy } from '@/domain/nutrition';
import { localeTag } from '@/i18n/locale';
import { useI18n } from '@/i18n/use-i18n';
import { saveEnglishNav, useEnglishNav } from '@/services/english-nav';
import { useDiary, usePersonalFoods, useProfile, useSession } from '@/store/nutrition-store';
import type { EnergyUnit, NutritionTargets } from '@/types/nutrition';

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
    <View><Text style={[styles.title, zh && styles.titleZh]}>{t('profileTitle')}</Text><Text style={styles.subtitle}>{t('profileSubtitle')}</Text></View>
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
      <View style={styles.unitRow}>
        {(['three', 'five'] as const).map((item) => {
          const active = englishNav === item;
          return <Pressable key={item} onPress={() => { void saveEnglishNav(item); }} style={[styles.unitChip, active && styles.unitChipActive]}>
            <Text style={[styles.unitChipText, active && styles.unitChipTextActive]}>{item === 'three' ? t('englishNavThree') : t('englishNavFive')}</Text>
          </Pressable>;
        })}
      </View>
    </> : null}

    <SectionTitle>{t('language')}</SectionTitle>
    <View style={styles.unitRow}>
      {(['zh', 'en'] as const).map((item) => {
        const active = profile.language === item;
        return <Pressable key={item} onPress={() => updateProfile({ ...profile, language: item })} style={[styles.unitChip, active && styles.unitChipActive]}>
          <Text style={[styles.unitChipText, active && styles.unitChipTextActive]}>{item === 'zh' ? t('chinese') : t('english')}</Text>
        </Pressable>;
      })}
    </View>

    <SectionTitle>{t('profileUnit')}</SectionTitle>
    <View style={styles.unitRow}>
      {(['kj', 'kcal'] as EnergyUnit[]).map((unit) => {
        const active = profile.energyUnit === unit;
        return <Pressable key={unit} onPress={() => updateProfile({ ...profile, energyUnit: unit })} style={[styles.unitChip, active && styles.unitChipActive]}>
          <Text style={[styles.unitChipText, active && styles.unitChipTextActive]}>{unit === 'kj' ? 'kJ' : 'kcal'}</Text>
        </Pressable>;
      })}
    </View>

    <SectionTitle>{t('profilePresets')}</SectionTitle>
    <View style={styles.presetList}>{presets.map((preset) => {
      const active = activeId === preset.id;
      const [label, description] = presetCopy[preset.id];
      return <Pressable key={preset.id} onPress={() => updateProfile({ ...profile, targets: preset.targets })} style={[styles.preset, active && styles.presetActive]}>
        <View style={styles.presetMain}><Text style={[styles.presetLabel, active && styles.presetLabelActive]}>{label}</Text><Text style={styles.presetDescription}>{description}</Text></View>
        <View style={styles.presetValues}><Text style={styles.presetEnergy}>{formatEnergy(preset.targets.energyKcal, profile.energyUnit, 0, language)}</Text><Text style={styles.presetProtein}>{t('presetProtein', { grams: preset.targets.proteinG })}</Text></View>
      </Pressable>;
    })}</View>

    <SectionTitle>{t('profileSettings')}</SectionTitle>
    <View style={[styles.actionList, zh && styles.actionListZh]}>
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
  return <Pressable onPress={onPress} style={styles.actionRow}>
    <View style={styles.actionIcon}><Icon name={icon} color={colors.brand} size={20} /></View>
    <View style={styles.actionMain}><Text style={styles.actionTitle}>{title}</Text><Text style={styles.actionDescription}>{description}</Text></View>
    <Icon name="chevronRight" color={colors.brand} size={18} />
  </Pressable>;
}

const styles = StyleSheet.create({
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
});
