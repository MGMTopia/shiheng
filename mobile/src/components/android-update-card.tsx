import { useState } from 'react';
import { Platform, StyleSheet, Text, View } from 'react-native';
import * as Updates from 'expo-updates';
import { Card, PrimaryButton, SectionTitle } from '@/components/ui';
import { colors, spacing } from '@/constants/theme';
import { useI18n } from '@/i18n/use-i18n';
import { androidUpdatesEnabled, checkFetchAndReloadAndroidUpdate } from '@/services/android-updates';
import { chromeStyles } from '@/components/chrome';

export function AndroidUpdateCard() {
  const { currentlyRunning, isUpdateAvailable, isDownloading } = Updates.useUpdates();
  const { t } = useI18n();
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  if (Platform.OS !== 'android') return null;

  const enabled = androidUpdatesEnabled();
  const status = !enabled
    ? t('androidUpdateDisabled')
    : currentlyRunning.isEmbeddedLaunch
      ? t('androidUpdateEmbedded')
      : t('androidUpdateDownloaded');

  const check = async () => {
    setBusy(true);
    setNotice(null);
    const result = await checkFetchAndReloadAndroidUpdate();
    setBusy(false);
    if (result.status === 'disabled') setNotice(t('androidUpdateNoticeDisabled'));
    if (result.status === 'up-to-date') setNotice(t('androidUpdateLatest'));
    if (result.status === 'error') setNotice(t('androidUpdateError'));
  };

  return <>
    <SectionTitle>{t('androidUpdateTitle')}</SectionTitle>
    <Card style={styles.card}>
      <Text style={styles.status}>{status}</Text>
      {enabled && currentlyRunning.runtimeVersion ? <Text style={styles.meta}>{t('androidUpdateRuntime', { version: currentlyRunning.runtimeVersion })}{currentlyRunning.channel ? ` · ${currentlyRunning.channel}` : ''}</Text> : null}
      {isUpdateAvailable ? <Text style={styles.meta}>{t('androidUpdatePreparing')}</Text> : null}
      {notice ? <Text style={styles.notice}>{notice}</Text> : null}
      <View style={styles.action}>
        <PrimaryButton label={busy || isDownloading ? t('androidUpdateChecking') : t('androidUpdateCheck')} onPress={check} disabled={busy || isDownloading || !enabled} />
      </View>
    </Card>
  </>;
}

const styles = chromeStyles(StyleSheet.create({
  card: { gap: spacing.sm },
  status: { color: colors.ink, fontSize: 13, lineHeight: 21 },
  meta: { color: colors.inkMuted, fontSize: 12, lineHeight: 18 },
  notice: { color: colors.brandDark, fontSize: 12, lineHeight: 18 },
  action: { marginTop: spacing.xs },
}));
