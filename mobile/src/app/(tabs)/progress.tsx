import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Card, Screen, Title } from '@/components/ui';
import { colors, fonts, overview, spacing } from '@/constants/theme';
import { useI18n } from '@/i18n/use-i18n';
import { chromeStyles } from '@/components/chrome';

export default function ProgressScreen() {
  const { t } = useI18n();
  const rows = [
    { label: t('progressTrends'), href: '/trends' as const },
    { label: t('progressWeekly'), href: '/weekly' as const },
    { label: t('progressDiary'), href: '/(tabs)/log' as const },
    { label: t('progressMe'), href: '/(tabs)/profile' as const },
    { label: t('stackKitchen'), href: '/kitchen' as const },
    { label: t('todayEatOut'), href: '/restaurant' as const },
    { label: t('todayMilkTea'), href: '/drink' as const },
    { label: t('plan'), href: '/plan' as const },
  ];
  return <Screen>
    <View>
      <Title style={styles.title}>{t('progressTitle')}</Title>
      <Text style={styles.body}>{t('progressBody')}</Text>
    </View>
    <Card style={styles.list}>
      {rows.map((row) => (
        <Pressable key={row.href} onPress={() => router.push(row.href)} style={styles.row}>
          <Text style={styles.label}>{row.label}</Text>
        </Pressable>
      ))}
    </Card>
  </Screen>;
}

const styles = chromeStyles(StyleSheet.create({
  title: { color: overview.ink, fontSize: 34, fontWeight: '600', fontFamily: fonts.serif },
  body: { color: colors.inkMuted, fontSize: 14, lineHeight: 21, marginTop: 6 },
  list: { gap: spacing.sm },
  row: { minHeight: 48, justifyContent: 'center' },
  label: { color: colors.ink, fontSize: 16, fontWeight: '700' },
}));
