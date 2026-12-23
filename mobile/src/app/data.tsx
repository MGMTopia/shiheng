import { StyleSheet, Text, View } from 'react-native';
import { useState } from 'react';
import { appAlert } from '@/components/app-alert';
import { Card, LoadingScreen, PrimaryButton, Screen, SectionTitle, TextButton, Title } from '@/components/ui';
import { colors, spacing } from '@/constants/theme';
import { useFoodRepository } from '@/data/food-repository-context';
import { diaryToCsv, inspectBackup, serializeBackupFile, type BackupPreview } from '@/domain/backup';
import { weekSummaryCsv } from '@/domain/trends';
import { localDateKey } from '@/domain/nutrition';
import { pickTextFile, shareTextFile } from '@/services/backup-files';
import { useI18n } from '@/i18n/use-i18n';
import { usePersonalFoods, useSession } from '@/store/nutrition-store';
import { chromeStyles } from '@/components/chrome';

export default function DataScreen() {
  const { hydrated, currentSnapshot, replaceSnapshot, markBackupSaved, lastBackupAt } = useSession();
  const { customFoods } = usePersonalFoods();
  const foods = useFoodRepository();
  const { t, language, locale } = useI18n();
  const copy = language === 'en' ? {
    subtitle: 'Records stay on this device. You keep and restore backup files yourself.',
    lastBackup: 'Last backup',
    never: 'Not backed up yet',
    contents: 'What a backup contains',
    jsonBody: 'A JSON backup includes diary entries, profile, favourites, custom foods and household recipes. Restore runs version migration.',
    csvBody: 'CSV exports the diary only, for your own spreadsheets. It cannot restore everything. You can also export a 7-day daily summary.',
    exportJson: 'Export JSON backup',
    exportCsv: 'Export CSV diary',
    exportWeek: 'Export last 7 days CSV',
    restore: 'Restore from JSON backup',
    busy: 'Working…',
    exportTitle: 'Export JSON backup',
    exportBody: '{summary}\n\nThe file is saved only where you choose. It is not uploaded.',
    fallbackSummary: 'The current on-device records will be exported.',
    exported: 'Backup handed to the system share sheet.',
    csvShared: 'CSV handed to the system share sheet.',
    weekShared: 'Last 7 days summary handed to the system share sheet.',
    exportFail: 'Export failed.',
    restoreTitle: 'Confirm before restore',
    restoreBody: '{summary}{warnings}\n\nRestore replaces the current on-device records. You can cancel and export the current data first.',
    restored: 'Restored from backup.',
    restoreFail: 'Could not read the backup file.',
    restoreAction: 'Restore',
    previewEntries: 'Diary entries {count} ({range})',
    previewFoods: 'Custom foods {count}',
    previewRecipes: 'Household recipes {count}',
    previewFav: 'Favourites {fav}, checked on this device {verified}',
    noDates: 'No diary dates yet',
    rangeTo: '{start} to {end}',
    emptyFile: 'The backup file is empty.',
    badJson: 'The backup file is not valid JSON.',
    badFormat: 'The backup file format is not valid.',
    damaged: 'The backup file is damaged.',
    notShiheng: 'The backup file is not a Shiheng record format.',
    warnKind: 'The file is not a standard Shiheng backup. It was read as on-device records.',
    warnDropped: 'Some rows failed checks and will be skipped on restore.',
    warnEmpty: 'This backup is almost empty.',
    shareUnsupported: 'This device cannot share files yet.',
  } : {
    subtitle: '记录只留在本机。备份文件由你自己保存和恢复。',
    lastBackup: '最近一次备份',
    never: '尚未备份',
    contents: '备份内容',
    jsonBody: 'JSON 备份包含饮食记录、个人资料、收藏、自定义食品和家庭菜谱，恢复时会执行版本迁移。',
    csvBody: 'CSV 只导出饮食日志，方便自己做表分析，不能用于完整恢复。也可以导出近 7 天按日汇总。',
    exportJson: '导出 JSON 备份',
    exportCsv: '导出 CSV 饮食日志',
    exportWeek: '导出近 7 天汇总 CSV',
    restore: '从 JSON 备份恢复',
    busy: '处理中…',
    exportTitle: '导出 JSON 备份',
    exportBody: '{summary}\n\n文件只保存在你选择的位置，不会上传。',
    fallbackSummary: '将导出当前本机记录。',
    exported: '备份已交给系统分享。',
    csvShared: 'CSV 已交给系统分享。',
    weekShared: '近 7 天汇总已交给系统分享。',
    exportFail: '导出失败。',
    restoreTitle: '恢复前确认',
    restoreBody: '{summary}{warnings}\n\n恢复会替换当前本机记录，可先取消并导出当前数据。',
    restored: '已从备份恢复。',
    restoreFail: '无法读取备份文件。',
    restoreAction: '恢复',
    previewEntries: '饮食记录 {count} 条（{range}）',
    previewFoods: '自定义食品 {count} 条',
    previewRecipes: '家庭菜谱 {count} 条',
    previewFav: '收藏 {fav} 条，本机核对 {verified} 条',
    noDates: '暂无饮食记录日期',
    rangeTo: '{start} 至 {end}',
    emptyFile: '备份文件是空的。',
    badJson: '备份文件不是有效的 JSON。',
    badFormat: '备份文件格式不正确。',
    damaged: '备份文件已损坏。',
    notShiheng: '备份文件不是食衡记录格式。',
    warnKind: '文件不是标准食衡备份，已按本机记录格式尝试读取。',
    warnDropped: '部分条目无法通过校验，恢复时会被跳过。',
    warnEmpty: '这个备份几乎是空的。',
    shareUnsupported: '这台设备暂不支持分享文件。',
  };
  const fill = (template: string, params: Record<string, string | number>) => template.replace(/\{(\w+)\}/g, (_, name: string) => String(params[name] ?? `{${name}}`));
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  if (!hydrated) return <LoadingScreen />;

  const previewText = (preview: BackupPreview) => {
    const range = preview.dateStart && preview.dateEnd
      ? preview.dateStart === preview.dateEnd ? preview.dateStart : fill(copy.rangeTo, { start: preview.dateStart, end: preview.dateEnd })
      : copy.noDates;
    return [
      fill(copy.previewEntries, { count: preview.entries, range }),
      fill(copy.previewFoods, { count: preview.customFoods }),
      fill(copy.previewRecipes, { count: preview.recipes }),
      fill(copy.previewFav, { fav: preview.favouriteFoodIds, verified: preview.verifiedFoodIds }),
    ].join('\n');
  };
  const localizeError = (error: string) => {
    const map: Record<string, string> = {
      '备份文件是空的。': copy.emptyFile,
      '备份文件不是有效的 JSON。': copy.badJson,
      '备份文件格式不正确。': copy.badFormat,
      '备份文件已损坏。': copy.damaged,
      '备份文件不是食衡记录格式。': copy.notShiheng,
      '这台设备暂不支持分享文件。': t('shareUnsupported'),
    };
    return map[error] ?? error;
  };
  const localizeWarning = (warning: string) => {
    const map: Record<string, string> = {
      '文件不是标准食衡备份，已按本机记录格式尝试读取。': copy.warnKind,
      '部分条目无法通过校验，恢复时会被跳过。': copy.warnDropped,
      '这个备份几乎是空的。': copy.warnEmpty,
    };
    return map[warning] ?? warning;
  };

  const exportJson = async () => {
    setBusy(true);
    setMessage('');
    try {
      const snapshot = currentSnapshot();
      const exportedAt = new Date().toISOString();
      const preview = inspectBackup(serializeBackupFile(snapshot, exportedAt), language);
      const summary = preview.ok ? previewText(preview.preview) : copy.fallbackSummary;
      appAlert(copy.exportTitle, fill(copy.exportBody, { summary }), [
        { text: t('cancel'), style: 'cancel' },
        { text: t('export'), onPress: () => { void (async () => {
          try {
            await shareTextFile(`shiheng-backup-${exportedAt.slice(0, 10)}.json`, serializeBackupFile(snapshot, exportedAt), 'application/json');
            markBackupSaved(exportedAt);
            setMessage(copy.exported);
          } catch (error) {
            setMessage(error instanceof Error ? localizeError(error.message) : copy.exportFail);
          } finally {
            setBusy(false);
          }
        })(); } },
      ]);
    } finally {
      setBusy(false);
    }
  };

  const exportCsv = async () => {
    setBusy(true);
    setMessage('');
    try {
      const snapshot = currentSnapshot();
      const foodIndex = foods.getByIds(snapshot.entries.map((entry) => entry.foodId), customFoods);
      const csv = diaryToCsv(snapshot.entries, foodIndex, language);
      await shareTextFile(`shiheng-diary-${new Date().toISOString().slice(0, 10)}.csv`, csv, 'text/csv');
      setMessage(copy.csvShared);
    } catch (error) {
      setMessage(error instanceof Error ? localizeError(error.message) : copy.exportFail);
    } finally {
      setBusy(false);
    }
  };

  const exportWeek = async () => {
    setBusy(true);
    setMessage('');
    try {
      const snapshot = currentSnapshot();
      const foodIndex = foods.getByIds(snapshot.entries.map((entry) => entry.foodId), customFoods);
      const csv = weekSummaryCsv(snapshot.entries, foodIndex, 7, localDateKey());
      await shareTextFile(`shiheng-week-${new Date().toISOString().slice(0, 10)}.csv`, csv, 'text/csv');
      setMessage(copy.weekShared);
    } catch (error) {
      setMessage(error instanceof Error ? localizeError(error.message) : copy.exportFail);
    } finally {
      setBusy(false);
    }
  };

  const restore = async () => {
    setBusy(true);
    setMessage('');
    try {
      const picked = await pickTextFile();
      if (!picked) return;
      const inspected = inspectBackup(picked.contents, language);
      if (!inspected.ok) {
        setMessage(localizeError(inspected.error));
        return;
      }
      const { preview, snapshot } = inspected;
      appAlert(
        copy.restoreTitle,
        fill(copy.restoreBody, { summary: previewText(preview), warnings: preview.warnings.length ? `\n\n${preview.warnings.map(localizeWarning).join('\n')}` : '' }),
        [
          { text: t('cancel'), style: 'cancel' },
          { text: copy.restoreAction, style: 'destructive', onPress: () => {
            replaceSnapshot(snapshot);
            setMessage(copy.restored);
          } },
        ],
      );
    } catch (error) {
      setMessage(error instanceof Error ? localizeError(error.message) : copy.restoreFail);
    } finally {
      setBusy(false);
    }
  };

  return <Screen>
    <View><Title style={styles.title}>{t('stackData')}</Title><Text style={styles.subtitle}>{copy.subtitle}</Text></View>
    <Card>
      <Text style={styles.label}>{copy.lastBackup}</Text>
      <Text style={styles.body}>{lastBackupAt ? new Date(lastBackupAt).toLocaleString(locale) : copy.never}</Text>
    </Card>
    <SectionTitle>{copy.contents}</SectionTitle>
    <Card>
      <Text style={styles.body}>{copy.jsonBody}</Text>
      <Text style={styles.body}>{copy.csvBody}</Text>
    </Card>
    <PrimaryButton label={busy ? copy.busy : copy.exportJson} onPress={() => { void exportJson(); }} disabled={busy} />
    <TextButton label={copy.exportCsv} onPress={() => { void exportCsv(); }} />
    <TextButton label={copy.exportWeek} onPress={() => { void exportWeek(); }} />
    <TextButton label={copy.restore} onPress={() => { void restore(); }} />
    {message ? <Text style={styles.message}>{message}</Text> : null}
  </Screen>;
}

const styles = chromeStyles(StyleSheet.create({
  title: { color: colors.ink, fontSize: 28, fontWeight: '800', letterSpacing: -0.7 },
  subtitle: { color: colors.inkMuted, fontSize: 13, marginTop: 5, lineHeight: 19 },
  label: { color: colors.ink, fontSize: 15, fontWeight: '700', marginBottom: spacing.sm },
  body: { color: colors.inkMuted, fontSize: 13, lineHeight: 20, marginBottom: spacing.sm },
  message: { color: colors.brandDark, fontSize: 13, lineHeight: 20 },
}));
