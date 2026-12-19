import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { Icon } from '@/components/icons';
import { Card, Chip, Notice, PrimaryButton, Screen, SecondaryButton } from '@/components/ui';
import { colors, radii, spacing } from '@/constants/theme';
import { useFoodRepository } from '@/data/food-repository-context';
import { aiSource, draftFromDish } from '@/domain/ai-match';
import { DISHES_SYSTEM, dishesPrompt, normalizeDishes, recipeFromTextPrompt, type AiDish } from '@/domain/ai-schema';
import { entriesForDate, foodGroupServes, formatEnergy, formatNumber, nutrientNumber, totalForEntries } from '@/domain/nutrition';
import { askAiJson } from '@/services/ai-client';
import { aiConfigured, useAiSettings } from '@/services/ai-settings';
import { useDiary, usePersonalFoods, useProfile, useRecipes } from '@/store/nutrition-store';

const PANTRY = ['鸡蛋', '番茄', '豆腐', '鸡腿肉', '鸡胸肉', '牛肉末', '虾', '三文鱼', '西兰花', '菜心', '大白菜', '土豆', '洋葱', '蘑菇', '米饭', '面条', '剩饭'];
const PREFS = ['快手', '少盐', '高蛋白', '带饭', '清淡', '下饭', '多蔬菜'];

export default function KitchenScreen() {
  const params = useLocalSearchParams<{ mode?: string }>();
  const settings = useAiSettings();
  const ready = aiConfigured(settings);
  const foods = useFoodRepository();
  const { entries } = useDiary();
  const { profile } = useProfile();
  const { customFoods, createCustomFood } = usePersonalFoods();
  const { addRecipe } = useRecipes();
  const [mode, setMode] = useState<'fridge' | 'recipe'>(params.mode === 'recipe' ? 'recipe' : 'fridge');
  const [pantry, setPantry] = useState('');
  const [prefs, setPrefs] = useState<string[]>([]);
  const [people, setPeople] = useState(2);
  const [recipeText, setRecipeText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [dishes, setDishes] = useState<AiDish[]>([]);
  const [open, setOpen] = useState<number | null>(0);
  const [saved, setSaved] = useState<Record<number, string>>({});

  const today = entriesForDate(entries);
  const index = foods.getByIds(today.map((entry) => entry.foodId), customFoods);
  const total = totalForEntries(today, index);
  const groups = foodGroupServes(today, index);
  const gaps = today.length ? [
    `今天已吃 ${Math.round(total.energyKcal)} kcal，目标 ${profile.targets.energyKcal}`,
    `蛋白质还差约 ${Math.max(0, Math.round(profile.targets.proteinG - nutrientNumber(total.proteinG)))}g`,
    groups.vegetableServes < profile.targets.vegetableServes * 0.6 ? `蔬菜只吃了 ${formatNumber(groups.vegetableServes, 1)} 份` : '',
    nutrientNumber(total.sodiumMg) > profile.targets.sodiumMg * 0.7 ? '今天钠已经偏高，晚饭要清淡' : '',
    nutrientNumber(total.fibreG) < profile.targets.fibreG * 0.5 ? '膳食纤维偏少' : '',
  ].filter(Boolean) : [];

  const addPantry = (item: string) => setPantry((current) => current.includes(item) ? current : (current.trim() ? `${current.trim()}、${item}` : item));
  const togglePref = (item: string) => setPrefs((current) => current.includes(item) ? current.filter((value) => value !== item) : [...current, item]);

  const run = async () => {
    setBusy(true);
    setError('');
    setDishes([]);
    setSaved({});
    try {
      const user = mode === 'fridge'
        ? dishesPrompt({ pantry, gaps, people, preference: prefs.join('、'), count: 3 })
        : recipeFromTextPrompt(recipeText);
      if (mode === 'recipe' && !recipeText.trim()) {
        setError('先说一道菜名，或粘贴一段菜谱。');
        return;
      }
      const result = normalizeDishes(await askAiJson({ system: DISHES_SYSTEM, user, temperature: mode === 'fridge' ? 0.7 : 0.2, timeoutMs: 90000 }));
      if (!result.dishes.length) setError('这次没生成出来，换个说法再试。');
      setDishes(result.dishes);
      setOpen(0);
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : '生成失败。');
    } finally {
      setBusy(false);
    }
  };

  const saveDish = (dish: AiDish, i: number) => {
    const food = createCustomFood(draftFromDish(dish), aiSource('AI 生成的家常菜谱估算'));
    if (saved[i]) return food;
    const recipe = addRecipe({
      nameZh: dish.nameZh,
      nameEn: dish.nameEn,
      items: [{ foodId: food.id, servings: 1 }],
      prepMinutes: dish.minutes,
      source: aiSource('AI 生成的家常菜谱估算'),
      steps: dish.steps,
      ingredientLines: dish.ingredients.map((item) => `${item.name} ${item.grams ? `${item.grams}g` : '适量'}`),
      serves: dish.servings,
      tags: dish.tags,
    });
    setSaved((current) => ({ ...current, [i]: recipe.id }));
    return food;
  };

  if (!ready) {
    return <Screen>
      <Text style={styles.title}>今晚做什么</Text>
      <Card style={styles.gap}>
        <Text style={styles.body}>告诉我冰箱里有什么，结合你今天缺的营养，推荐 3 道家常菜；也能把小红书、网页上的菜谱整理成你的菜谱。需要先设置免费 AI Key。</Text>
        <PrimaryButton label="去设置 AI 助手" onPress={() => router.push('/ai-settings')} />
      </Card>
    </Screen>;
  }

  return <Screen>
    <View>
      <Text style={styles.title}>{mode === 'fridge' ? '今晚做什么' : '整理一份菜谱'}</Text>
      <Text style={styles.subtitle}>{mode === 'fridge' ? '用家里现有的东西，补上今天缺的营养。' : '一句菜名，或粘贴小红书/网页菜谱，整理成能直接记的菜谱。'}</Text>
    </View>
    <View style={styles.row}>
      <Chip label="冰箱里有啥" active={mode === 'fridge'} onPress={() => { setMode('fridge'); setDishes([]); }} />
      <Chip label="整理菜谱" active={mode === 'recipe'} onPress={() => { setMode('recipe'); setDishes([]); }} />
    </View>

    {mode === 'fridge' ? <Card style={styles.gap}>
      <TextInput value={pantry} onChangeText={setPantry} placeholder="例如：两个鸡蛋、半棵白菜、一盒豆腐、剩米饭" placeholderTextColor={colors.inkMuted} multiline style={styles.input} />
      <View style={styles.row}>{PANTRY.map((item) => <Chip key={item} label={item} active={pantry.includes(item)} onPress={() => addPantry(item)} />)}</View>
      <View style={styles.peopleRow}>
        <Text style={styles.label}>几个人吃</Text>
        <Pressable onPress={() => setPeople((value) => Math.max(1, value - 1))} style={styles.step}><Icon name="minus" color={colors.brand} size={16} /></Pressable>
        <Text style={styles.people}>{people}</Text>
        <Pressable onPress={() => setPeople((value) => Math.min(10, value + 1))} style={styles.step}><Icon name="plus" color={colors.brand} size={16} /></Pressable>
      </View>
      <View style={styles.row}>{PREFS.map((item) => <Chip key={item} label={item} active={prefs.includes(item)} onPress={() => togglePref(item)} tone="amber" />)}</View>
      {gaps.length ? <Text style={styles.hint}>会参考：{gaps.join('；')}</Text> : <Text style={styles.hint}>今天还没记录，会按均衡搭配推荐。</Text>}
    </Card> : <Card style={styles.gap}>
      <TextInput value={recipeText} onChangeText={setRecipeText} placeholder={'例如：可乐鸡翅\n或粘贴一整段菜谱'} placeholderTextColor={colors.inkMuted} multiline style={[styles.input, styles.tall]} />
    </Card>}

    <Pressable onPress={() => { void run(); }} disabled={busy} style={[styles.go, busy && styles.disabled]}>
      {busy ? <ActivityIndicator color={colors.white} /> : <Icon name="sparkle" color={colors.white} size={18} />}
      <Text style={styles.goText}>{busy ? '正在想…' : mode === 'fridge' ? '给我 3 个方案' : '整理成菜谱'}</Text>
    </Pressable>
    {error ? <Notice tone="error">{error}</Notice> : null}

    {dishes.map((dish, i) => {
      const perServeKcal = dish.per100g.energyKcal * dish.perServingGrams / 100;
      const perServeProtein = (dish.per100g.proteinG ?? 0) * dish.perServingGrams / 100;
      const expanded = open === i;
      return <Card key={`${dish.nameZh}-${i}`} style={styles.dish}>
        <Pressable onPress={() => setOpen(expanded ? null : i)} style={styles.gapSm}>
          <View style={styles.dishHead}>
            <Text style={styles.dishName}>{dish.nameZh}</Text>
            <Text style={styles.minutes}>{dish.minutes} 分钟</Text>
          </View>
          <Text style={styles.dishMeta}>每人约 {formatEnergy(perServeKcal, profile.energyUnit)} · 蛋白质 {formatNumber(perServeProtein, 0)}g · {dish.servings} 人份</Text>
          {dish.tags.length ? <View style={styles.row}>{dish.tags.map((tag) => <Text key={tag} style={styles.tag}>{tag}</Text>)}</View> : null}
          {dish.why ? <Text style={styles.why}>{dish.why}</Text> : null}
        </Pressable>
        {expanded ? <View style={styles.gapSm}>
          <Text style={styles.label}>食材（整道菜）</Text>
          <Text style={styles.body}>{dish.ingredients.map((item) => `${item.name} ${item.grams ? `${item.grams}g` : '适量'}`).join('　')}</Text>
          <Text style={styles.label}>做法</Text>
          {dish.steps.map((step, n) => <Text key={n} style={styles.body}>{n + 1}. {step}</Text>)}
          <Text style={styles.hint}>营养为 AI 估算，实际用油和酱料会影响结果。</Text>
        </View> : null}
        <View style={styles.row}>
          <SecondaryButton label={saved[i] ? '已存为菜谱' : '存成菜谱'} disabled={Boolean(saved[i])} onPress={() => { saveDish(dish, i); }} />
          <SecondaryButton label="就吃这个" onPress={() => {
            const food = saveDish(dish, i);
            router.push({ pathname: '/food/[id]', params: { id: food.id } });
          }} />
        </View>
      </Card>;
    })}
  </Screen>;
}

const styles = StyleSheet.create({
  title: { color: colors.ink, fontSize: 28, fontWeight: '800', letterSpacing: -0.7 },
  subtitle: { color: colors.inkMuted, fontSize: 13, marginTop: 5, lineHeight: 19 },
  body: { color: colors.ink, fontSize: 14, lineHeight: 22 },
  label: { color: colors.ink, fontSize: 14, fontWeight: '800' },
  hint: { color: colors.inkMuted, fontSize: 12, lineHeight: 18 },
  gap: { gap: spacing.md },
  gapSm: { gap: spacing.sm },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  input: { minHeight: 72, textAlignVertical: 'top', color: colors.ink, fontSize: 15, lineHeight: 22, backgroundColor: colors.surfaceMuted, borderRadius: radii.sm, padding: spacing.md },
  tall: { minHeight: 160 },
  peopleRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  step: { width: 34, height: 34, borderRadius: radii.pill, backgroundColor: colors.brandSoft, alignItems: 'center', justifyContent: 'center' },
  people: { color: colors.ink, fontSize: 17, fontWeight: '800', minWidth: 20, textAlign: 'center' },
  go: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, minHeight: 54, borderRadius: radii.pill, backgroundColor: colors.brand },
  goText: { color: colors.white, fontSize: 16, fontWeight: '800' },
  disabled: { opacity: 0.6 },
  dish: { gap: spacing.md },
  dishHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' },
  dishName: { color: colors.ink, fontSize: 20, fontWeight: '800', flex: 1 },
  minutes: { color: colors.amber, fontSize: 13, fontWeight: '800' },
  dishMeta: { color: colors.brandDark, fontSize: 13, fontWeight: '700' },
  tag: { color: colors.brandDark, backgroundColor: colors.brandSoft, fontSize: 11, fontWeight: '700', paddingHorizontal: 8, paddingVertical: 3, borderRadius: radii.pill, overflow: 'hidden' },
  why: { color: colors.ink, fontSize: 13, lineHeight: 20, backgroundColor: colors.amberSoft, padding: spacing.sm, borderRadius: radii.sm, overflow: 'hidden' },
});
