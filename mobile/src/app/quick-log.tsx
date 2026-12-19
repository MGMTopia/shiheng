import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Image, Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { Icon } from '@/components/icons';
import { Card, Chip, Notice, PrimaryButton, Screen, SecondaryButton, SourceBadge } from '@/components/ui';
import { colors, radii, spacing } from '@/constants/theme';
import { useFoodRepository } from '@/data/food-repository-context';
import { aiSource, draftFromAiItem, matchCatalog, servingsForGrams } from '@/domain/ai-match';
import { MEAL_PARSE_SYSTEM, mealParsePrompt, normalizeMealResult, type AiMealItem } from '@/domain/ai-schema';
import { displayFoodName, formatEnergy, formatNumber, mealLabels, suggestedMealSlot } from '@/domain/nutrition';
import { AiError, askAiJson } from '@/services/ai-client';
import { aiConfigured, useAiSettings } from '@/services/ai-settings';
import { pickPhoto, type PickedPhoto } from '@/services/photo';
import { useDiary, usePersonalFoods, useProfile } from '@/store/nutrition-store';
import type { Food, MealType } from '@/types/nutrition';

const EXAMPLES = [
  '早餐两片全麦吐司抹花生酱，一杯拿铁',
  '午饭食堂咖喱鸡饭，加一杯三分糖珍珠奶茶',
  '晚饭四个人吃番茄炒蛋、清蒸鱼、蒜蓉菜心，我吃了一碗米饭',
  '夜宵辛拉面一包加一个蛋',
];
const MEALS: MealType[] = ['breakfast', 'lunch', 'dinner', 'snack'];

function newGroupId(): string {
  return `ai-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
}

type Row = { key: string; item: AiMealItem; grams: number; choice: 'ai' | string; candidates: Food[]; included: boolean };

export default function QuickLogScreen() {
  const params = useLocalSearchParams<{ mode?: string; dateKey?: string; text?: string }>();
  const dateKey = typeof params.dateKey === 'string' ? params.dateKey : undefined;
  const settings = useAiSettings();
  const ready = aiConfigured(settings);
  const foods = useFoodRepository();
  const { customFoods, createCustomFood } = usePersonalFoods();
  const { addEntry } = useDiary();
  const { profile } = useProfile();
  const [text, setText] = useState(typeof params.text === 'string' ? params.text : '');
  const [photo, setPhoto] = useState<PickedPhoto | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [summary, setSummary] = useState('');
  const [rows, setRows] = useState<Row[]>([]);
  const [meal, setMeal] = useState<MealType>(suggestedMealSlot());
  const autoPhoto = useRef(params.mode === 'photo');

  const takePhoto = async (source: 'camera' | 'library') => {
    setError('');
    try {
      const picked = await pickPhoto(source);
      if (picked) setPhoto(picked);
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : '无法打开相机。');
    }
  };

  useEffect(() => {
    if (autoPhoto.current && ready && Platform.OS !== 'web') {
      autoPhoto.current = false;
      void takePhoto('camera');
    }
  }, [ready]);

  const searchCatalog = useMemo(() => (query: string) => foods.search({ customFoods, query, source: 'all', limit: 4 }), [customFoods, foods]);

  const analyse = async () => {
    if (!text.trim() && !photo) {
      setError('说一句吃了什么，或者拍一张照片。');
      return;
    }
    setBusy(true);
    setError('');
    setRows([]);
    try {
      const raw = await askAiJson({ system: MEAL_PARSE_SYSTEM, user: mealParsePrompt(text, Boolean(photo)), imageBase64: photo?.base64 });
      const result = normalizeMealResult(raw);
      if (!result.items.length) {
        setError('没有识别出食物，换个说法或拍清楚一点再试。');
        return;
      }
      if (result.meal) setMeal(result.meal);
      setSummary(result.summary ?? '');
      setRows(result.items.map((item, index) => {
        const match = matchCatalog(item, searchCatalog);
        return { key: `${index}-${item.nameZh}`, item, grams: item.grams, choice: match.best?.id ?? 'ai', candidates: match.candidates, included: true };
      }));
    } catch (problem) {
      setError(problem instanceof AiError || problem instanceof Error ? problem.message : '识别失败。');
    } finally {
      setBusy(false);
    }
  };

  const update = (key: string, patch: Partial<Row>) => setRows((current) => current.map((row) => row.key === key ? { ...row, ...patch } : row));
  const per100For = (row: Row) => row.choice === 'ai' ? row.item.per100g : row.candidates.find((food) => food.id === row.choice)?.nutrientsPer100g ?? row.item.per100g;
  const included = rows.filter((row) => row.included);
  const totalKcal = included.reduce((sum, row) => sum + per100For(row).energyKcal * row.grams / 100, 0);
  const totalProtein = included.reduce((sum, row) => sum + (per100For(row).proteinG ?? 0) * row.grams / 100, 0);

  const save = () => {
    const groupId = newGroupId();
    for (const row of included) {
      if (row.choice === 'ai') {
        const food = createCustomFood(draftFromAiItem(row.item, row.grams), aiSource());
        addEntry({ foodId: food.id, servings: 1, meal, mealGroupId: groupId, dateKey });
      } else {
        const food = row.candidates.find((item) => item.id === row.choice);
        if (!food) continue;
        addEntry({ foodId: food.id, servings: servingsForGrams(food, row.grams), meal, mealGroupId: groupId, dateKey });
      }
    }
    router.replace(dateKey ? '/(tabs)/log' : '/(tabs)');
  };

  if (!ready) {
    return <Screen>
      <Text style={styles.title}>AI 记一餐</Text>
      <Card style={styles.gap}>
        <Text style={styles.body}>说一句话或拍一张照片，AI 帮你拆成食物和克数，你确认后记入。需要先填一个免费的 AI Key（推荐 Google Gemini，约 1 分钟）。</Text>
        <PrimaryButton label="去设置 AI 助手" onPress={() => router.push('/ai-settings')} />
        <SecondaryButton label="先手动搜索" onPress={() => router.replace('/(tabs)/search')} />
      </Card>
    </Screen>;
  }

  return <Screen>
    <View>
      <Text style={styles.title}>AI 记一餐</Text>
      <Text style={styles.subtitle}>像发微信一样说吃了什么，或拍一张。结果是估算，记入前可以改。</Text>
    </View>

    <Card style={styles.gap}>
      <TextInput
        value={text}
        onChangeText={setText}
        placeholder="例如：午饭一份牛肉面，加了个卤蛋，喝了半瓶可乐"
        placeholderTextColor={colors.inkMuted}
        multiline
        style={styles.input}
      />
      {!text && !rows.length ? <View style={styles.examples}>{EXAMPLES.map((example) => <Chip key={example} label={example} onPress={() => setText(example)} />)}</View> : null}
      {photo ? <View style={styles.photoRow}>
        <Image source={{ uri: photo.uri }} style={styles.photo} resizeMode="cover" />
        <Pressable onPress={() => setPhoto(null)}><Text style={styles.link}>移除照片</Text></Pressable>
      </View> : null}
      <View style={styles.actions}>
        <Pressable onPress={() => { void takePhoto('camera'); }} style={styles.iconButton}><Icon name="camera" color={colors.brand} size={20} /><Text style={styles.iconText}>拍照</Text></Pressable>
        <Pressable onPress={() => { void takePhoto('library'); }} style={styles.iconButton}><Icon name="book" color={colors.brand} size={20} /><Text style={styles.iconText}>相册</Text></Pressable>
        <View style={styles.flex} />
        <Pressable onPress={() => { void analyse(); }} disabled={busy} style={[styles.go, busy && styles.disabled]}>
          {busy ? <ActivityIndicator color={colors.white} /> : <Icon name="sparkle" color={colors.white} size={18} />}
          <Text style={styles.goText}>{busy ? '识别中' : '识别'}</Text>
        </Pressable>
      </View>
      <Text style={styles.hint}>提示：手机键盘上的麦克风可以直接语音输入。</Text>
    </Card>

    {error ? <Notice tone="error">{error}</Notice> : null}

    {rows.length ? <>
      {summary ? <Text style={styles.summary}>{summary}</Text> : null}
      <View style={styles.examples}>{MEALS.map((item) => <Chip key={item} label={mealLabels[item]} active={meal === item} onPress={() => setMeal(item)} />)}</View>
      {rows.map((row) => {
        const per100 = per100For(row);
        const chosen = row.choice === 'ai' ? null : row.candidates.find((food) => food.id === row.choice) ?? null;
        const unit = row.item.liquid ? 'ml' : 'g';
        return <Card key={row.key} style={[styles.rowCard, !row.included && styles.excluded]}>
          <View style={styles.rowHead}>
            <View style={styles.flex}>
              <Text style={styles.rowTitle}>{row.item.nameZh}</Text>
              <Text style={styles.hint}>{chosen ? `用库里的：${displayFoodName(chosen)}` : 'AI 按常见做法估算'}</Text>
            </View>
            {chosen ? <SourceBadge confidence={chosen.source.confidence} dataset={chosen.source.dataset} /> : <SourceBadge confidence="estimate" dataset="ai-estimate" />}
            <Pressable onPress={() => update(row.key, { included: !row.included })} hitSlop={8}><Text style={[styles.link, !row.included && styles.muted]}>{row.included ? '不记' : '恢复'}</Text></Pressable>
          </View>
          <View style={styles.gramRow}>
            <Pressable onPress={() => update(row.key, { grams: Math.max(5, Math.round(row.grams * 0.8)) })} style={styles.step}><Icon name="minus" color={colors.brand} size={16} /></Pressable>
            <TextInput
              value={String(row.grams)}
              onChangeText={(value) => { const parsed = Number(value); if (Number.isFinite(parsed) && parsed > 0) update(row.key, { grams: Math.round(parsed) }); }}
              keyboardType="number-pad"
              style={styles.gramInput}
            />
            <Text style={styles.unit}>{unit}</Text>
            <Pressable onPress={() => update(row.key, { grams: Math.round(row.grams * 1.25) })} style={styles.step}><Icon name="plus" color={colors.brand} size={16} /></Pressable>
            <View style={styles.flex} />
            <Text style={styles.energy}>{formatEnergy(per100.energyKcal * row.grams / 100, profile.energyUnit)}</Text>
          </View>
          <Text style={styles.hint}>蛋白质 {formatNumber((per100.proteinG ?? 0) * row.grams / 100, 1)}g · 碳水 {formatNumber((per100.carbsG ?? 0) * row.grams / 100, 1)}g · 脂肪 {formatNumber((per100.fatG ?? 0) * row.grams / 100, 1)}g{row.item.note ? ` · ${row.item.note}` : ''}</Text>
          {row.candidates.length ? <View style={styles.examples}>
            <Chip label="AI 估算" active={row.choice === 'ai'} onPress={() => update(row.key, { choice: 'ai' })} tone="amber" />
            {row.candidates.map((food) => <Chip key={food.id} label={displayFoodName(food).slice(0, 14)} active={row.choice === food.id} onPress={() => update(row.key, { choice: food.id })} />)}
          </View> : null}
        </Card>;
      })}
      <Card style={styles.totalCard}>
        <Text style={styles.totalLabel}>这一餐合计</Text>
        <Text style={styles.total}>{formatEnergy(totalKcal, profile.energyUnit)} · 蛋白质 {formatNumber(totalProtein, 0)}g</Text>
      </Card>
      <PrimaryButton label={`记入${mealLabels[meal]}（${included.length} 项）`} onPress={save} disabled={!included.length} />
    </> : null}
  </Screen>;
}

const styles = StyleSheet.create({
  title: { color: colors.ink, fontSize: 28, fontWeight: '800', letterSpacing: -0.7 },
  subtitle: { color: colors.inkMuted, fontSize: 13, marginTop: 5, lineHeight: 19 },
  body: { color: colors.ink, fontSize: 14, lineHeight: 22 },
  gap: { gap: spacing.md },
  input: { minHeight: 96, textAlignVertical: 'top', color: colors.ink, fontSize: 16, lineHeight: 24, backgroundColor: colors.surfaceMuted, borderRadius: radii.sm, padding: spacing.md },
  examples: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  photoRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  photo: { width: 88, height: 88, borderRadius: radii.sm },
  actions: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  iconButton: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, paddingVertical: 10, borderRadius: radii.pill, backgroundColor: colors.brandSoft },
  iconText: { color: colors.brandDark, fontSize: 13, fontWeight: '700' },
  go: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 18, paddingVertical: 11, borderRadius: radii.pill, backgroundColor: colors.brand },
  goText: { color: colors.white, fontSize: 15, fontWeight: '800' },
  disabled: { opacity: 0.6 },
  flex: { flex: 1 },
  hint: { color: colors.inkMuted, fontSize: 12, lineHeight: 18 },
  link: { color: colors.brand, fontSize: 13, fontWeight: '800' },
  muted: { color: colors.inkMuted },
  summary: { color: colors.ink, fontSize: 15, fontWeight: '700' },
  rowCard: { gap: spacing.sm },
  excluded: { opacity: 0.45 },
  rowHead: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  rowTitle: { color: colors.ink, fontSize: 17, fontWeight: '800' },
  gramRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  step: { width: 34, height: 34, borderRadius: radii.pill, backgroundColor: colors.brandSoft, alignItems: 'center', justifyContent: 'center' },
  gramInput: { minWidth: 64, minHeight: 38, borderWidth: 1, borderColor: colors.border, borderRadius: radii.sm, textAlign: 'center', color: colors.ink, fontSize: 16, fontWeight: '800' },
  unit: { color: colors.inkMuted, fontSize: 13, fontWeight: '700' },
  energy: { color: colors.brandDark, fontSize: 15, fontWeight: '800' },
  totalCard: { backgroundColor: colors.brandDark, gap: 4 },
  totalLabel: { color: '#CFE3D6', fontSize: 12, fontWeight: '700' },
  total: { color: colors.white, fontSize: 20, fontWeight: '800' },
});
