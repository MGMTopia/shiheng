import { router } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';
import { Card, Screen, SectionTitle, TextButton, Title } from '@/components/ui';
import { colors, spacing } from '@/constants/theme';
import { useI18n } from '@/i18n/use-i18n';
import { chromeStyles } from '@/components/chrome';

export default function PrivacyScreen() {
  const { t } = useI18n();
  const sections = [
    { title: t('privacyDataTitle'), body: t('privacyDataBody') },
    { title: t('privacyNetworkTitle'), body: t('privacyNetworkBody') },
    { title: t('privacyUpdatesTitle'), body: t('privacyUpdatesBody') },
    { title: t('privacyControlTitle'), body: t('privacyControlBody') },
    { title: t('privacyHealthTitle'), body: t('privacyHealthBody') },
  ];

  return <Screen>
    <View style={styles.header}><Title style={styles.title}>{t('privacyTitle')}</Title><Text style={styles.subtitle}>{t('privacySubtitle')}</Text></View>
    <Card style={styles.notice}><Text style={styles.noticeTitle}>{t('privacyLocalTitle')}</Text><Text style={styles.noticeBody}>{t('privacyLocalBody')}</Text></Card>
    {sections.map((section) => <View key={section.title} style={styles.section}><SectionTitle>{section.title}</SectionTitle><Text style={styles.body}>{section.body}</Text></View>)}
    <TextButton label={t('back')} onPress={() => router.back()} />
  </Screen>;
}

const styles = chromeStyles(StyleSheet.create({
  header: { gap: 5 }, title: { color: colors.ink, fontSize: 28, fontWeight: '800', letterSpacing: -0.7 }, subtitle: { color: colors.inkMuted, fontSize: 13 },
  notice: { backgroundColor: colors.brandSoft, borderColor: '#C1DBC8' }, noticeTitle: { color: colors.brandDark, fontSize: 14, fontWeight: '800', marginBottom: spacing.sm }, noticeBody: { color: colors.ink, fontSize: 13, lineHeight: 21 },
  section: { gap: spacing.sm }, body: { color: colors.inkMuted, fontSize: 13, lineHeight: 22 },
}));
