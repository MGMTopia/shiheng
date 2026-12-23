import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Card, LoadingScreen, Screen, SecondaryButton, SectionTitle, Title } from '@/components/ui';
import { colors, spacing } from '@/constants/theme';
import { useI18n } from '@/i18n/use-i18n';
import { setDebugFlag } from '@/services/device-storage';
import { readLocalMetrics } from '@/services/local-metrics';
import type { LocalMetricName, LocalMetrics } from '@/services/local-metrics';
import { chromeStyles } from '@/components/chrome';

export default function MetricsScreen() {
  const { t, language, locale } = useI18n();
  const copy = language === 'en' ? {
    subtitle: 'Used in the closed trial to see whether logging feels smooth.',
    noticeTitle: 'No upload, no content tracking',
    noticeBody: 'This only counts actions. Search words, food names, feedback text and contact details are not stored. Uninstalling the app removes these counts.',
    totals: 'Action totals',
    empty: 'No test actions yet. Search or log once, then come back.',
    updated: 'Last updated: {when}',
    none: 'None yet',
    app_opened: 'App opened', search_used: 'Search completed', search_empty: 'Search with no results', food_opened: 'Food opened', entry_added: 'Entry added',
    entry_updated: 'Entry edited', entry_deleted: 'Entry deleted', entry_copied: 'Entry copied', meal_copied: 'Meal copied', recipe_saved: 'Household recipe saved', recipe_logged: 'Meal set logged', custom_food_created: 'Custom food created', favourite_toggled: 'Favourite toggled',
    onboarding_completed: 'Onboarding finished', feedback_saved: 'Feedback saved', storage_recovery: 'Storage recovery', storage_write_failed: 'Storage write failed', food_verified: 'Food checked on this device',
  } : {
    subtitle: '用于封闭测试判断记录流程是否顺畅。',
    noticeTitle: '不上传、不追踪内容',
    noticeBody: '这里只统计动作次数，不保存搜索词、食物名称、反馈正文或联系方式。卸载应用会移除这些计数。',
    totals: '累计动作',
    empty: '还没有测试动作。完成一次搜索或记录后再回来查看。',
    updated: '最近更新：{when}',
    none: '暂无',
    app_opened: '应用打开', search_used: '完成搜索', search_empty: '搜索无结果', food_opened: '查看食物', entry_added: '添加记录',
    entry_updated: '修改记录', entry_deleted: '删除记录', entry_copied: '复制记录', meal_copied: '复制整餐', recipe_saved: '保存家庭菜谱', recipe_logged: '记录套餐', custom_food_created: '创建自定义食品', favourite_toggled: '切换收藏',
    onboarding_completed: '完成首次引导', feedback_saved: '保存反馈', storage_recovery: '存储恢复', storage_write_failed: '存储写入失败', food_verified: '本机核对食物',
  };
  const fill = (template: string, params: Record<string, string | number>) => template.replace(/\{(\w+)\}/g, (_, name: string) => String(params[name] ?? `{${name}}`));
  const labels: Record<LocalMetricName, string> = {
    app_opened: copy.app_opened, search_used: copy.search_used, search_empty: copy.search_empty, food_opened: copy.food_opened, entry_added: copy.entry_added,
    entry_updated: copy.entry_updated, entry_deleted: copy.entry_deleted, entry_copied: copy.entry_copied, meal_copied: copy.meal_copied, recipe_saved: copy.recipe_saved, recipe_logged: copy.recipe_logged, custom_food_created: copy.custom_food_created, favourite_toggled: copy.favourite_toggled,
    onboarding_completed: copy.onboarding_completed, feedback_saved: copy.feedback_saved, storage_recovery: copy.storage_recovery, storage_write_failed: copy.storage_write_failed, food_verified: copy.food_verified,
  };
  const [metrics, setMetrics] = useState<LocalMetrics | null>(null);

  useEffect(() => {
    readLocalMetrics().then(setMetrics).catch(() => setMetrics({ schemaVersion: 1, counters: {}, lastUpdatedAt: null }));
  }, []);

  if (!metrics) return <LoadingScreen />;
  const rows = (Object.entries(labels) as [LocalMetricName, string][]).filter(([name]) => (metrics.counters[name] ?? 0) > 0);

  return <Screen>
    <View style={styles.header}><Title style={styles.title}>{t('stackMetrics')}</Title><Text style={styles.subtitle}>{copy.subtitle}</Text></View>
    <Card style={styles.notice}><Text style={styles.noticeTitle}>{copy.noticeTitle}</Text><Text style={styles.noticeBody}>{copy.noticeBody}</Text></Card>
    <SectionTitle>{copy.totals}</SectionTitle>
    <Card style={styles.table}>
      {rows.length ? rows.map(([name, label], index) => <View key={name} style={[styles.row, index < rows.length - 1 && styles.border]}><Text style={styles.label}>{label}</Text><Text style={styles.value}>{metrics.counters[name] ?? 0}</Text></View>) : <Text style={styles.empty}>{copy.empty}</Text>}
    </Card>
    <Text style={styles.updated}>{fill(copy.updated, { when: metrics.lastUpdatedAt ? new Date(metrics.lastUpdatedAt).toLocaleString(locale) : copy.none })}</Text>
    {typeof __DEV__ !== 'undefined' && __DEV__ ? <Card style={styles.notice}>
      <Text style={styles.noticeTitle}>{language === 'en' ? 'Debug storage faults' : '调试存储故障'}</Text>
      <Text style={styles.noticeBody}>{language === 'en' ? 'These switches exist only in development builds.' : '这些开关只出现在开发构建里。'}</Text>
      <SecondaryButton label={language === 'en' ? 'Fail diary writes' : '让日记分区写入失败'} onPress={() => { void setDebugFlag('failSlice', 'diary'); }} />
      <SecondaryButton label={language === 'en' ? 'Fail secure key writes' : '让安全存储写 Key 失败'} onPress={() => { void setDebugFlag('failSecureStore', '1'); }} />
      <SecondaryButton label={language === 'en' ? 'Clear simulated faults' : '清除模拟故障'} onPress={() => { void setDebugFlag('failSlice', null); void setDebugFlag('failSecureStore', null); }} />
    </Card> : null}
  </Screen>;
}

const styles = chromeStyles(StyleSheet.create({
  header: { gap: 5 }, title: { color: colors.ink, fontSize: 28, fontWeight: '800', letterSpacing: -0.7 }, subtitle: { color: colors.inkMuted, fontSize: 13 },
  notice: { backgroundColor: colors.brandSoft, borderColor: '#C1DBC8' }, noticeTitle: { color: colors.brandDark, fontSize: 14, fontWeight: '800', marginBottom: spacing.sm }, noticeBody: { color: colors.ink, fontSize: 13, lineHeight: 21 },
  table: { paddingVertical: 4 }, row: { minHeight: 48, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }, border: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
  label: { color: colors.ink, fontSize: 14, fontWeight: '600' }, value: { color: colors.brand, fontSize: 18, fontWeight: '800' }, empty: { color: colors.inkMuted, fontSize: 13, lineHeight: 20, paddingVertical: spacing.lg, textAlign: 'center' }, updated: { color: colors.inkMuted, fontSize: 11, textAlign: 'center' },
}));
