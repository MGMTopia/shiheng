import * as Linking from 'expo-linking';
import { useState } from 'react';
import { Pressable, StyleSheet, Switch, Text, TextInput, View } from 'react-native';
import { Card, Chip, Notice, PrimaryButton, Screen, SecondaryButton } from '@/components/ui';
import { colors, radii, spacing } from '@/constants/theme';
import { testAiConnection } from '@/services/ai-client';
import { AI_PROVIDERS, aiConfigured, saveAiSettings, useAiSettings, type AiSettings } from '@/services/ai-settings';

export default function AiSettingsScreen() {
  const stored = useAiSettings();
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
    await saveAiSettings(form);
    setStatus({ tone: 'info', text: aiConfigured(form) ? '已保存。' : '已保存。填入 Key 后 AI 功能才会出现。' });
  };

  const test = async () => {
    setBusy(true);
    setStatus(null);
    try {
      await saveAiSettings(form);
      const reply = await testAiConnection();
      setStatus({ tone: 'info', text: `连接成功：${reply}` });
    } catch (error) {
      setStatus({ tone: 'error', text: error instanceof Error ? error.message : '连接失败。' });
    } finally {
      setBusy(false);
    }
  };

  return <Screen>
    <View>
      <Text style={styles.title}>AI 助手</Text>
      <Text style={styles.subtitle}>文字记一餐可以不接模型。拍照和读营养表再用免费小模型或本机 Ollama。Key 只保存在这台手机。</Text>
    </View>

    <Card style={styles.gap}>
      <Text style={styles.label}>开通后可以</Text>
      <Text style={styles.body}>· 说一句「午饭食堂咖喱鸡饭加一杯三分糖奶茶」就拆成条目记下{'\n'}· 拍一张饭菜照片估算这一餐{'\n'}· 扫码查不到时，拍营养成分表自动建档{'\n'}· 按冰箱里的东西和今天缺的营养推荐今晚做什么{'\n'}· 粘贴小红书菜谱，整理成自己的菜谱</Text>
      <Text style={styles.hint}>AI 结果都会标「AI 估算」，记入前都要你确认。</Text>
    </Card>

    <View style={styles.gap}>
      <Text style={styles.label}>服务商</Text>
      <View style={styles.chips}>{AI_PROVIDERS.map((item) => <Chip key={item.id} label={item.name} active={form.provider === item.id} onPress={() => choose(item.id)} />)}</View>
      <Text style={styles.hint}>{preset.note}</Text>
      {preset.keyUrl ? <Pressable onPress={() => { void Linking.openURL(preset.keyUrl); }}><Text style={styles.link}>去获取免费 Key →</Text></Pressable> : null}
    </View>

    <Card style={styles.gap}>
      <Text style={styles.label}>API Key</Text>
      <View style={styles.keyRow}>
        <TextInput
          value={form.apiKey}
          onChangeText={(value) => setForm((current) => ({ ...current, apiKey: value }))}
          placeholder="粘贴 Key"
          placeholderTextColor={colors.inkMuted}
          secureTextEntry={!showKey}
          autoCapitalize="none"
          autoCorrect={false}
          style={[styles.input, styles.flex]}
        />
        <Pressable onPress={() => setShowKey((value) => !value)} style={styles.eye}><Text style={styles.link}>{showKey ? '隐藏' : '显示'}</Text></Pressable>
      </View>
      <Text style={styles.label}>模型</Text>
      <TextInput value={form.model} onChangeText={(value) => setForm((current) => ({ ...current, model: value }))} autoCapitalize="none" autoCorrect={false} style={styles.input} placeholder="模型名" placeholderTextColor={colors.inkMuted} />
      {form.provider === 'custom' || form.provider === 'ollama' ? <>
        <Text style={styles.label}>接口地址（以 /v1 结尾）</Text>
        <TextInput value={form.baseUrl} onChangeText={(value) => setForm((current) => ({ ...current, baseUrl: value }))} autoCapitalize="none" autoCorrect={false} style={styles.input} placeholder="https://…/v1" placeholderTextColor={colors.inkMuted} />
      </> : null}
      <Text style={styles.hint}>免费模型会更新换代；如果提示找不到模型，到服务商网站复制一个当前可用的模型名填进来。</Text>
    </Card>

    <Card style={styles.switchCard}>
      <View style={styles.flex}>
        <Text style={styles.label}>扫码时联网查商品</Text>
        <Text style={styles.hint}>本机库找不到时，去 Open Food Facts 公共商品库查。只发送条码数字，查到后存在本机，下次离线也能扫到。</Text>
      </View>
      <Switch value={form.onlineBarcodeLookup} onValueChange={(value) => setForm((current) => ({ ...current, onlineBarcodeLookup: value }))} trackColor={{ true: colors.brand, false: colors.border }} />
    </Card>

    {status ? <Notice tone={status.tone}>{status.text}</Notice> : null}
    <PrimaryButton label="保存" onPress={() => { void save(); }} />
    <SecondaryButton label={busy ? '正在测试…' : '保存并测试连接'} onPress={() => { void test(); }} disabled={busy} />
  </Screen>;
}

const styles = StyleSheet.create({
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
});
