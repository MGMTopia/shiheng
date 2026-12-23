import { Pressable, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { colors, radii, spacing } from '@/constants/theme';
import { useI18n } from '@/i18n/use-i18n';
import { useSession } from '@/store/nutrition-store';
import { chromeStyles } from '@/components/chrome';

export function StorageRecoveryBanner() {
  const { loadState, loadError, startFreshAfterFailure, retryLoad, writeError, retryPersist } = useSession();
  const { t } = useI18n();

  if (loadState === 'failed') {
    const reason = loadError === 'invalid-json'
      ? t('storageCorrupt')
      : loadError === 'not-object'
        ? t('storageInvalid')
        : t('storageReadFail');

    return <View style={styles.banner}>
      <Text style={styles.title}>{reason}</Text>
      <Text style={styles.body}>{t('storageReadBody')}</Text>
      <View style={styles.actions}>
        <Pressable onPress={retryLoad} style={styles.button}><Text style={styles.buttonText}>{t('storageRetryRead')}</Text></Pressable>
        <Pressable onPress={() => { void startFreshAfterFailure(); }} style={styles.ghost}>
          <Text style={styles.ghostText}>{t('storageStartFresh')}</Text>
        </Pressable>
      </View>
    </View>;
  }

  if (!writeError) return null;

  return <View style={styles.banner}>
    <Text style={styles.title}>{t('storageWriteFail')}</Text>
    <Text style={styles.body}>{t('storageWriteBody')}</Text>
    <View style={styles.actions}>
      <Pressable onPress={retryPersist} style={styles.button}><Text style={styles.buttonText}>{t('storageRetryWrite')}</Text></Pressable>
      <Pressable onPress={() => router.push('/data')} style={styles.ghost}>
        <Text style={styles.ghostText}>{t('storageExport')}</Text>
      </Pressable>
    </View>
  </View>;
}

const styles = chromeStyles(StyleSheet.create({
  banner: { backgroundColor: colors.amberSoft, borderRadius: radii.md, padding: spacing.lg, gap: spacing.sm, borderWidth: 1, borderColor: '#E9CF9E' },
  title: { color: colors.amber, fontSize: 14, fontWeight: '800' },
  body: { color: colors.ink, fontSize: 13, lineHeight: 20 },
  actions: { flexDirection: 'row', gap: spacing.md, marginTop: spacing.sm, flexWrap: 'wrap' },
  button: { backgroundColor: colors.brand, borderRadius: radii.pill, paddingHorizontal: 14, paddingVertical: 8 },
  buttonText: { color: colors.white, fontSize: 13, fontWeight: '700' },
  ghost: { paddingHorizontal: 10, paddingVertical: 8 },
  ghostText: { color: colors.amber, fontSize: 13, fontWeight: '700' },
}));
