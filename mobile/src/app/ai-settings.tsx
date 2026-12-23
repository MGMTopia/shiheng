import * as Linking from 'expo-linking';
import { useState } from 'react';
import { Platform, Pressable, StyleSheet, Switch, Text, TextInput, View } from 'react-native';
import { Card, Chip, Notice, PrimaryButton, Screen, SecondaryButton, Title } from '@/components/ui';
import { colors, radii, spacing } from '@/constants/theme';
import { useI18n } from '@/i18n/use-i18n';
import { testAiConnection } from '@/services/ai-client';
import { AI_PROVIDERS, AiSettingsSaveError, aiConfigured, saveAiSettings, useAiSettings, type AiSettings } from '@/services/ai-settings';
import { chromeStyles } from '@/components/chrome';

export default function AiSettingsScreen() {
  const stored = useAiSettings();
  const { t, language } = useI18n();
  const copy = language === 'en' ? {
    subtitle: Platform.OS === 'web'
      ? 'Logging a meal from text can work without a model. Photos and nutrition panels use a free small model or local Ollama. The key stays in this browser.'
      : 'Logging a meal from text can work without a model. Photos and nutrition panels use a free small model or local Ollama. The key stays in this device’s secure storage.',
    canDo: 'After setup you can',
    features: '· Say “curry chicken rice and a 30% sugar milk tea” and split it into items\n· Photograph a plate and estimate the meal\n· After a barcode miss, photograph the nutrition panel to create the food\n· Suggest tonight’s cooking from the fridge and today’s gaps\n· Paste a web recipe and tidy it into your own',
    estimateHint: 'AI results are marked “AI estimate”. You confirm before anything is logged.',
    provider: 'Provider',
    getKey: 'Get a free key →',
    apiKey: 'API Key',
    pasteKey: 'Paste key',
    hide: 'Hide',
    show: 'Show',
    model: 'Model',
    modelPlaceholder: 'Model name',
    baseUrl: 'API address (ends with /v1)',
    modelHint: 'Free models change over time. If a model is missing, copy a current name from the provider site.',
    online: 'Look up products online when scanning',
    onlineHint: 'If the on-device library misses, Open Food Facts is queried. Only the barcode digits are sent. Hits are stored on this device for later offline scans.',
    saved: 'Saved.',
    savedNeedKey: 'Saved. AI features appear after you add a key.',
    connected: 'Connected: {reply}',
    connectFail: 'Connection failed.',
    testing: 'Testing…',
    test: 'Save and test connection',
  } : {
    subtitle: '文字记一餐可以不接模型。拍照和读营养表再用免费小模型或本机 Ollama。Key 只保存在这台手机。',
    canDo: '开通后可以',
    features: '· 说一句「午饭食堂咖喱鸡饭加一杯三分糖奶茶」就拆成条目记下\n· 拍一张饭菜照片估算这一餐\n· 扫码查不到时，拍营养成分表自动建档\n· 按冰箱里的东西和今天缺的营养推荐今晚做什么\n· 粘贴小红书菜谱，整理成自己的菜谱',
    estimateHint: 'AI 结果都会标「AI 估算」，记入前都要你确认。',
    provider: '服务商',
    getKey: '去获取免费 Key →',
    apiKey: 'API Key',
    pasteKey: '粘贴 Key',
    hide: '隐藏',
    show: '显示',
    model: '模型',
    modelPlaceholder: '模型名',
    baseUrl: '接口地址（以 /v1 结尾）',
    modelHint: '免费模型会更新换代；如果提示找不到模型，到服务商网站复制一个当前可用的模型名填进来。',
    online: '扫码时联网查商品',
    onlineHint: '本机库找不到时，去 Open Food Facts 公共商品库查。只发送条码数字，查到后存在本机，下次离线也能扫到。',
    saved: '已保存。',
    savedNeedKey: '已保存。填入 Key 后 AI 功能才会出现。',
    connected: '连接成功：{reply}',
    connectFail: '连接失败。',
    testing: '正在测试…',
    test: '保存并测试连接',
  };
  const fill = (template: string, params: Record<string, string | number>) => template.replace(/\{(\w+)\}/g, (_, name: string) => String(params[name] ?? `{${name}}`));
  const [form, setForm] = useState<AiSettings>(stored);
  const [showKey, setShowKey] = useState(false);
  const [status, setStatus] = useState<{ tone: 'info' | 'error'; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [seen, setSeen] = useState(stored);
  if (seen !== stored) {
    setSeen(stored);
    setForm(stored);
  }
  const preset = AI_PROVIDERS.find((item) => item.id === form.provider) ?? AI_PROVIDERS[0];
  const providerName = (item: typeof AI_PROVIDERS[number]) => language === 'en' ? item.nameEn : item.name;
  const providerNote = language === 'en' ? preset.noteEn : preset.note;
  const localizeAiError = (message: string) => {
    if (language !== 'en') return message;
    const exact: Record<string, string> = {
      'AI 响应超时，请稍后再试或换个模型。': t('aiTimeout'),
      '连不上 AI 服务，请检查网络。': t('aiOffline'),
      '还没有设置 AI。到「我的 → AI 助手」填入免费 Key 即可使用。': t('aiMissingKey'),
      '免费档被拒绝了。Gemini 常会这样，请改用 Groq 免费小模型，或本机 Ollama。': 'The free tier refused the request. Gemini often does this. Switch to the Groq free small model or local Ollama.',
      'AI Key 无效或没有权限。': 'The AI key is invalid or has no permission.',
      '免费额度暂时用完了，过一会儿再试。': 'The free quota is used up for now. Try again later.',
      '当前模型不支持看图，请在 AI 设置里换成能看图的模型。': 'This model cannot read images. Switch to a vision model in AI settings.',
      'AI 的回答格式不对，请再试一次。': 'The AI reply was not in the expected format. Try again.',
    };
    if (exact[message]) return exact[message];
    const missing = message.match(/^找不到模型「(.+)」，请在 AI 设置里换一个。$/);
    if (missing) return `Model “${missing[1]}” was not found. Choose another in AI settings.`;
    const statusMatch = message.match(/^AI 服务返回错误 (\d+)。(.*)$/);
    if (statusMatch) return `The AI service returned error ${statusMatch[1]}.${statusMatch[2]}`;
    return message;
  };

  const choose = (id: AiSettings['provider']) => {
    const next = AI_PROVIDERS.find((item) => item.id === id) ?? AI_PROVIDERS[0];
    setForm((current) => ({
      ...current,
      provider: id,
      baseUrl: id === 'custom' ? current.baseUrl : next.baseUrl,
      model: id === 'custom' ? current.model : next.model,
      apiKey: id === current.provider ? current.apiKey : '',
    }));
    setStatus(null);
  };

  const save = async () => {
    try {
      await saveAiSettings(form);
      setStatus({ tone: 'info', text: aiConfigured(form) ? copy.saved : copy.savedNeedKey });
    } catch (error) {
      setStatus({ tone: 'error', text: error instanceof AiSettingsSaveError ? t('aiKeySaveFail') : (error instanceof Error ? error.message : copy.connectFail) });
    }
  };

  const test = async () => {
    setBusy(true);
    setStatus(null);
    try {
      await saveAiSettings(form);
      const reply = await testAiConnection(language);
      setStatus({ tone: 'info', text: fill(copy.connected, { reply }) });
    } catch (error) {
      setStatus({ tone: 'error', text: error instanceof AiSettingsSaveError ? t('aiKeySaveFail') : (error instanceof Error ? localizeAiError(error.message) : copy.connectFail) });
    } finally {
      setBusy(false);
    }
  };

  return <Screen>
    <View>
      <Title style={styles.title}>{t('stackAi')}</Title>
      <Text style={styles.subtitle}>{copy.subtitle}</Text>
    </View>

    <Card style={styles.gap}>
      <Text style={styles.label}>{copy.canDo}</Text>
      <Text style={styles.body}>{copy.features}</Text>
      <Text style={styles.hint}>{copy.estimateHint}</Text>
    </Card>

    <View style={styles.gap}>
      <Text style={styles.label}>{copy.provider}</Text>
      <View style={styles.chips}>{AI_PROVIDERS.map((item) => <Chip key={item.id} label={providerName(item)} active={form.provider === item.id} onPress={() => choose(item.id)} />)}</View>
      <Text style={styles.hint}>{providerNote}</Text>
      {preset.keyUrl ? <Pressable onPress={() => { void Linking.openURL(preset.keyUrl); }}><Text style={styles.link}>{copy.getKey}</Text></Pressable> : null}
    </View>

    <Card style={styles.gap}>
      <Text style={styles.label}>{copy.apiKey}</Text>
      <View style={styles.keyRow}>
        <TextInput
          value={form.apiKey}
          onChangeText={(value) => setForm((current) => ({ ...current, apiKey: value }))}
          placeholder={copy.pasteKey}
          placeholderTextColor={colors.inkMuted}
          secureTextEntry={!showKey}
          autoCapitalize="none"
          autoCorrect={false}
          style={[styles.input, styles.flex]}
        />
        <Pressable onPress={() => setShowKey((value) => !value)} style={styles.eye}><Text style={styles.link}>{showKey ? copy.hide : copy.show}</Text></Pressable>
      </View>
      <Text style={styles.hint}>{Platform.OS === 'web' ? t('aiKeyWeb') : t('aiKeyNative')}</Text>
      <Text style={styles.label}>{copy.model}</Text>
      <TextInput value={form.model} onChangeText={(value) => setForm((current) => ({ ...current, model: value }))} autoCapitalize="none" autoCorrect={false} style={styles.input} placeholder={copy.modelPlaceholder} placeholderTextColor={colors.inkMuted} />
      {form.provider === 'custom' || form.provider === 'ollama' ? <>
        <Text style={styles.label}>{copy.baseUrl}</Text>
        <TextInput value={form.baseUrl} onChangeText={(value) => setForm((current) => ({ ...current, baseUrl: value }))} autoCapitalize="none" autoCorrect={false} style={styles.input} placeholder="https://…/v1" placeholderTextColor={colors.inkMuted} />
      </> : null}
      <Text style={styles.hint}>{copy.modelHint}</Text>
    </Card>

    <Card style={styles.switchCard}>
      <View style={styles.flex}>
        <Text style={styles.label}>{copy.online}</Text>
        <Text style={styles.hint}>{copy.onlineHint}</Text>
        <Text style={styles.hint}>{t('onlineLookupDefaultHint')}</Text>
      </View>
      <Switch value={form.onlineBarcodeLookup} onValueChange={(value) => setForm((current) => ({ ...current, onlineBarcodeLookup: value }))} trackColor={{ true: colors.brand, false: colors.border }} />
    </Card>

    {status ? <Notice tone={status.tone}>{status.text}</Notice> : null}
    <PrimaryButton label={t('save')} onPress={() => { void save(); }} />
    <SecondaryButton label={busy ? copy.testing : copy.test} onPress={() => { void test(); }} disabled={busy} />
  </Screen>;
}

const styles = chromeStyles(StyleSheet.create({
  title: { color: colors.ink, fontSize: 28, fontWeight: '800', letterSpacing: -0.7 },
  subtitle: { color: colors.inkMuted, fontSize: 13, marginTop: 5, lineHeight: 19 },
  gap: { gap: spacing.sm },
  label: { color: colors.ink, fontSize: 14, fontWeight: '700' },
  body: { color: colors.ink, fontSize: 14, lineHeight: 23 },
  hint: { color: colors.inkMuted, fontSize: 12, lineHeight: 18 },
  link: { color: colors.brand, fontSize: 14, fontWeight: '800' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  input: { minHeight: 46, borderWidth: 1, borderColor: colors.border, borderRadius: radii.sm, paddingHorizontal: spacing.md, color: colors.ink, backgroundColor: colors.surfaceMuted, fontSize: 14 },
  keyRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  eye: { paddingHorizontal: spacing.sm, paddingVertical: spacing.sm },
  flex: { flex: 1 },
  switchCard: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
}));
