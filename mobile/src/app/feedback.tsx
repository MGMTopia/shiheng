import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { appAlert } from '@/components/app-alert';
import { Card, PrimaryButton, Screen, TextButton, Title } from '@/components/ui';
import { colors, radii, spacing } from '@/constants/theme';
import { useI18n } from '@/i18n/use-i18n';
import { incrementLocalMetric } from '@/services/local-metrics';
import { chromeStyles } from '@/components/chrome';

const FEEDBACK_KEY = '@shiheng/feedback/v1';

type FeedbackCategory = 'bug' | 'food' | 'idea' | 'other';
type FeedbackItem = { id: string; category: FeedbackCategory; message: string; contact: string; createdAt: string };

export default function FeedbackScreen() {
  const { t, language } = useI18n();
  const copy = language === 'en' ? {
    title: 'Send feedback',
    subtitle: 'Help us make everyday food logging in Australia better.',
    localTitle: 'Saved on this device',
    localBody: 'Feedback is stored here first and is not uploaded automatically. Please do not include medical records, ID numbers or other sensitive details.',
    type: 'Feedback type',
    bug: 'Something went wrong',
    food: 'Could not find a food',
    idea: 'Feature idea',
    other: 'Other',
    body: 'Details',
    placeholder: 'e.g. searching for a food returned nothing, or a logging step felt awkward…',
    contact: 'Contact (optional)',
    contactPlaceholder: 'Email or another easy way to reach you',
    saving: 'Saving…',
    save: 'Save feedback',
    needMore: 'Almost there',
    needBody: 'Write your question or suggestion first.',
    saved: 'Saved on this device. This version does not upload automatically.',
    saveFail: 'Could not save',
    saveFailBody: 'The feedback stayed on this device. Try again later.',
    clearTitle: 'Clear on-device feedback?',
    clearBody: 'This deletes {count} feedback items on this device and cannot be undone.',
    clear: 'Clear',
    cleared: 'On-device feedback cleared.',
    clearFail: 'Could not clear',
    tryLater: 'Try again later.',
    savedCount: '{count} feedback items saved on this device',
    clearSaved: 'Clear on-device feedback',
    footer: 'This version does not send feedback to a third party. You can clear it here, or uninstall the app to remove all on-device data.',
  } : {
    title: '给我们反馈',
    subtitle: '帮助我们把澳洲日常饮食记录做得更好。',
    localTitle: '本地保存提示',
    localBody: '反馈会先保存在本机，不会自动上传。请不要填写病历、身份证号或其他敏感信息。',
    type: '反馈类型',
    bug: '遇到问题',
    food: '找不到食物',
    idea: '功能建议',
    other: '其他',
    body: '具体内容',
    placeholder: '例如：搜索某种食物时没有结果，或记录流程哪里不顺手…',
    contact: '联系方式（可选）',
    contactPlaceholder: '邮箱或其他方便联系的方式',
    saving: '正在保存…',
    save: '保存反馈',
    needMore: '还差一点',
    needBody: '请先写下你的问题或建议。',
    saved: '已保存在本机，当前版本不会自动上传。',
    saveFail: '保存失败',
    saveFailBody: '反馈没有离开本机，请稍后再试。',
    clearTitle: '清除本机反馈？',
    clearBody: '将删除这台设备上的{count}条反馈，无法撤销。',
    clear: '清除',
    cleared: '本机反馈已清除。',
    clearFail: '清除失败',
    tryLater: '请稍后再试。',
    savedCount: '本机已保存 {count} 条反馈',
    clearSaved: '清除本机反馈',
    footer: '当前版本不会把反馈发送给第三方；你可以在这里清除反馈，或卸载应用移除全部本机数据。',
  };
  const fill = (template: string, params: Record<string, string | number>) => template.replace(/\{(\w+)\}/g, (_, name: string) => String(params[name] ?? `{${name}}`));
  const categories = [
    { id: 'bug' as const, label: copy.bug }, { id: 'food' as const, label: copy.food }, { id: 'idea' as const, label: copy.idea }, { id: 'other' as const, label: copy.other },
  ];
  const [category, setCategory] = useState<FeedbackCategory>('bug');
  const [message, setMessage] = useState('');
  const [contact, setContact] = useState('');
  const [saving, setSaving] = useState(false);
  const [savedCount, setSavedCount] = useState(0);
  const [success, setSuccess] = useState('');

  useEffect(() => {
    AsyncStorage.getItem(FEEDBACK_KEY).then((raw) => {
      if (!raw) return;
      const items = JSON.parse(raw) as unknown;
      if (Array.isArray(items)) setSavedCount(items.length);
    }).catch(() => undefined);
  }, []);

  const submit = async () => {
    const trimmed = message.trim();
    if (!trimmed) {
      appAlert(copy.needMore, copy.needBody);
      return;
    }
    setSaving(true);
    try {
      const raw = await AsyncStorage.getItem(FEEDBACK_KEY);
      const previous = raw ? JSON.parse(raw) as FeedbackItem[] : [];
      const item: FeedbackItem = { id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`, category, message: trimmed, contact: contact.trim(), createdAt: new Date().toISOString() };
      await AsyncStorage.setItem(FEEDBACK_KEY, JSON.stringify([...previous, item]));
      await incrementLocalMetric('feedback_saved');
      setMessage('');
      setContact('');
      setSavedCount(previous.length + 1);
      setSuccess(copy.saved);
    } catch {
      appAlert(copy.saveFail, copy.saveFailBody);
    } finally {
      setSaving(false);
    }
  };

  const clearSavedFeedback = () => appAlert(copy.clearTitle, fill(copy.clearBody, { count: savedCount }), [
    { text: t('cancel'), style: 'cancel' },
    { text: copy.clear, style: 'destructive', onPress: () => AsyncStorage.removeItem(FEEDBACK_KEY).then(() => { setSavedCount(0); setSuccess(copy.cleared); }).catch(() => appAlert(copy.clearFail, copy.tryLater)) },
  ]);

  return <Screen>
    <View style={styles.header}><Title style={styles.title}>{copy.title}</Title><Text style={styles.subtitle}>{copy.subtitle}</Text></View>
    <Card style={styles.localNotice}><Text style={styles.localTitle}>{copy.localTitle}</Text><Text style={styles.localBody}>{copy.localBody}</Text></Card>

    <View style={styles.field}><Text style={styles.label}>{copy.type}</Text><View style={styles.categoryList}>{categories.map((item) => <Pressable key={item.id} onPress={() => setCategory(item.id)} style={[styles.category, category === item.id && styles.categoryActive]}><Text style={[styles.categoryText, category === item.id && styles.categoryTextActive]}>{item.label}</Text></Pressable>)}</View></View>
    <View style={styles.field}><Text style={styles.label}>{copy.body}</Text><TextInput value={message} onChangeText={(value) => { setMessage(value); setSuccess(''); }} multiline numberOfLines={6} textAlignVertical="top" placeholder={copy.placeholder} placeholderTextColor={colors.inkMuted} style={[styles.input, styles.messageInput]} maxLength={1000} /><Text style={styles.counter}>{message.length}/1000</Text></View>
    <View style={styles.field}><Text style={styles.label}>{copy.contact}</Text><TextInput value={contact} onChangeText={setContact} placeholder={copy.contactPlaceholder} placeholderTextColor={colors.inkMuted} style={styles.input} autoCapitalize="none" maxLength={120} /></View>
    <PrimaryButton label={saving ? copy.saving : copy.save} onPress={submit} disabled={saving} />
    {success ? <Card style={styles.successCard}><Text style={styles.successText}>{success}</Text></Card> : null}
    <View style={styles.savedRow}><Text style={styles.savedText}>{fill(copy.savedCount, { count: savedCount })}</Text>{savedCount > 0 ? <TextButton label={copy.clearSaved} tone="danger" onPress={clearSavedFeedback} /> : null}</View>
    <Text style={styles.footer}>{copy.footer}</Text>
  </Screen>;
}

const styles = chromeStyles(StyleSheet.create({
  header: { gap: 5 }, title: { color: colors.ink, fontSize: 28, fontWeight: '800', letterSpacing: -0.7 }, subtitle: { color: colors.inkMuted, fontSize: 13 },
  localNotice: { backgroundColor: colors.amberSoft, borderColor: '#E9CF9E' }, localTitle: { color: colors.amber, fontSize: 14, fontWeight: '800', marginBottom: spacing.sm }, localBody: { color: colors.ink, fontSize: 13, lineHeight: 21 },
  field: { gap: spacing.sm }, label: { color: colors.ink, fontSize: 14, fontWeight: '700' }, categoryList: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }, category: { paddingHorizontal: spacing.md, paddingVertical: 10, borderRadius: radii.pill, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border }, categoryActive: { backgroundColor: colors.brand, borderColor: colors.brand }, categoryText: { color: colors.inkMuted, fontSize: 13, fontWeight: '600' }, categoryTextActive: { color: colors.white },
  input: { minHeight: 50, paddingHorizontal: spacing.md, paddingVertical: spacing.md, color: colors.ink, fontSize: 14, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: radii.md }, messageInput: { minHeight: 140 }, counter: { color: colors.inkMuted, fontSize: 11, textAlign: 'right', marginTop: -4 }, successCard: { backgroundColor: colors.brandSoft, borderColor: '#C1DBC8' }, successText: { color: colors.brandDark, fontSize: 13, fontWeight: '700' }, savedRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: spacing.md }, savedText: { color: colors.inkMuted, fontSize: 12 }, footer: { color: colors.inkMuted, fontSize: 11, lineHeight: 18, textAlign: 'center', marginBottom: spacing.lg },
}));
