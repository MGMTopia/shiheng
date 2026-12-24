import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { Icon } from '@/components/icons';
import { Card, Chip, Notice, PrimaryButton, Screen, SecondaryButton, Title } from '@/components/ui';
import { colors, radii, spacing } from '@/constants/theme';
import { useFoodRepository } from '@/data/food-repository-context';
import { aiSource, draftFromDish } from '@/domain/ai-match';
import { dishesPrompt, dishesSystem, normalizeDishes, recipeFromTextPrompt, type AiDish } from '@/domain/ai-schema';
import { entriesForDate, foodGroupServes, formatEnergy, formatNumber, nutrientNumber, totalForEntries, withSnapshotFoods } from '@/domain/nutrition';
import { useI18n } from '@/i18n/use-i18n';
import { askAiJson } from '@/services/ai-client';
import { aiConfigured, useAiSettings } from '@/services/ai-settings';
import { useDiary, usePersonalFoods, useProfile, useRecipes } from '@/store/nutrition-store';
import { chromeStyles } from '@/components/chrome';

const PANTRY = [
  { zh: '鸡蛋', en: 'Eggs' }, { zh: '番茄', en: 'Tomato' }, { zh: '豆腐', en: 'Tofu' }, { zh: '鸡腿肉', en: 'Chicken thigh' },
  { zh: '鸡胸肉', en: 'Chicken breast' }, { zh: '牛肉末', en: 'Beef mince' }, { zh: '虾', en: 'Prawns' }, { zh: '三文鱼', en: 'Salmon' },
  { zh: '西兰花', en: 'Broccoli' }, { zh: '菜心', en: 'Choy sum' }, { zh: '大白菜', en: 'Wombok' }, { zh: '土豆', en: 'Potato' },
  { zh: '洋葱', en: 'Onion' }, { zh: '蘑菇', en: 'Mushroom' }, { zh: '米饭', en: 'Rice' }, { zh: '面条', en: 'Noodles' }, { zh: '剩饭', en: 'Leftover rice' },
];
const PREFS = [
  { zh: '快手', en: 'Quick' }, { zh: '少盐', en: 'Less salt' }, { zh: '高蛋白', en: 'High protein' }, { zh: '带饭', en: 'Lunchbox' },
  { zh: '清淡', en: 'Light' }, { zh: '下饭', en: 'Goes with rice' }, { zh: '多蔬菜', en: 'More veg' },
];

export default function KitchenScreen() {
  const params = useLocalSearchParams<{ mode?: string }>();
  const settings = useAiSettings();
  const ready = aiConfigured(settings);
  const foods = useFoodRepository();
  const { entries } = useDiary();
  const { profile } = useProfile();
  const { customFoods, createCustomFood } = usePersonalFoods();
  const { addRecipe } = useRecipes();
  const { t, language } = useI18n();
  const copy = language === 'en' ? {
    titleFridge: 'What to cook',
    titleRecipe: 'Tidy a recipe',
    subtitleFridge: 'Use what is already at home to fill today’s nutrition gaps.',
    subtitleRecipe: 'A dish name, or a pasted recipe, becomes a meal you can log.',
    needAi: 'Tell me what is in the fridge. I will suggest 3 home dishes from today’s gaps, or tidy a web recipe into yours. Add a free AI key first.',
    setupAi: 'Set up the AI helper',
    fridgeTab: 'What’s in the fridge',
    recipeTab: 'Tidy a recipe',
    pantryPlaceholder: 'e.g. two eggs, half a wombok, a pack of tofu, leftover rice',
    people: 'How many people',
    gapsHint: 'Will use: {gaps}',
    noLogHint: 'Nothing logged today, so suggestions stay balanced.',
    recipePlaceholder: 'e.g. cola chicken wings\nor paste a full recipe',
    needRecipe: 'Name a dish first, or paste a recipe.',
    noDishes: 'Nothing came back this time. Try different wording.',
    failed: 'Could not generate dishes.',
    thinking: 'Thinking…',
    threeIdeas: 'Give me 3 ideas',
    tidyRecipe: 'Turn into a recipe',
    minutes: '{n} min',
    perPerson: 'About {energy} each · protein {protein}g · {serves} serves',
    ingredients: 'Ingredients (whole dish)',
    method: 'Method',
    toTaste: 'to taste',
    estimateHint: 'Nutrition is an AI estimate. Oil and sauce change the result.',
    saved: 'Saved as a recipe',
    saveRecipe: 'Save as a recipe',
    eatThis: 'Eat this',
    gapEnergy: 'Eaten {eaten} kcal today, target {target}',
    gapProtein: 'About {grams}g protein still to go',
    gapVeg: 'Vegetables so far: {serves} serves',
    gapSodium: 'Sodium is already high today, so dinner should stay light',
    gapFibre: 'Fibre is on the low side',
  } : {
    titleFridge: '今晚做什么',
    titleRecipe: '整理一份菜谱',
    subtitleFridge: '用家里现有的东西，补上今天缺的营养。',
    subtitleRecipe: '一句菜名，或粘贴小红书/网页菜谱，整理成能直接记的菜谱。',
    needAi: '告诉我冰箱里有什么，结合你今天缺的营养，推荐 3 道家常菜；也能把小红书、网页上的菜谱整理成你的菜谱。需要先设置免费 AI Key。',
    setupAi: '去设置 AI 助手',
    fridgeTab: '冰箱里有啥',
    recipeTab: '整理菜谱',
    pantryPlaceholder: '例如：两个鸡蛋、半棵白菜、一盒豆腐、剩米饭',
    people: '几个人吃',
    gapsHint: '会参考：{gaps}',
    noLogHint: '今天还没记录，会按均衡搭配推荐。',
    recipePlaceholder: '例如：可乐鸡翅\n或粘贴一整段菜谱',
    needRecipe: '先说一道菜名，或粘贴一段菜谱。',
    noDishes: '这次没生成出来，换个说法再试。',
    failed: '生成失败。',
    thinking: '正在想…',
    threeIdeas: '给我 3 个方案',
    tidyRecipe: '整理成菜谱',
    minutes: '{n} 分钟',
    perPerson: '每人约 {energy} · 蛋白质 {protein}g · {serves} 人份',
    ingredients: '食材（整道菜）',
    method: '做法',
    toTaste: '适量',
    estimateHint: '营养为 AI 估算，实际用油和酱料会影响结果。',
    saved: '已存为菜谱',
    saveRecipe: '存成菜谱',
    eatThis: '就吃这个',
    gapEnergy: '今天已吃 {eaten} kcal，目标 {target}',
    gapProtein: '蛋白质还差约 {grams}g',
    gapVeg: '蔬菜只吃了 {serves} 份',
    gapSodium: '今天钠已经偏高，晚饭要清淡',
    gapFibre: '膳食纤维偏少',
  };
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
  const index = withSnapshotFoods(foods.getByIds(today.map((entry) => entry.foodId), customFoods), today);
  const total = totalForEntries(today, index);
  const groups = foodGroupServes(today, index);
  const fill = (template: string, params: Record<string, string | number>) => template.replace(/\{(\w+)\}/g, (_, name: string) => String(params[name] ?? `{${name}}`));
  const gaps = today.length ? [
    fill(copy.gapEnergy, { eaten: Math.round(total.energyKcal), target: profile.targets.energyKcal }),
    fill(copy.gapProtein, { grams: Math.max(0, Math.round(profile.targets.proteinG - nutrientNumber(total.proteinG))) }),
    groups.vegetableServes < profile.targets.vegetableServes * 0.6 ? fill(copy.gapVeg, { serves: formatNumber(groups.vegetableServes, 1, language) }) : '',
    nutrientNumber(total.sodiumMg) > profile.targets.sodiumMg * 0.7 ? copy.gapSodium : '',
    nutrientNumber(total.fibreG) < profile.targets.fibreG * 0.5 ? copy.gapFibre : '',
  ].filter(Boolean) : [];
  const join = language === 'en' ? ', ' : '、';
  const pantryLabel = (item: typeof PANTRY[number]) => language === 'en' ? item.en : item.zh;
  const prefLabel = (item: typeof PREFS[number]) => language === 'en' ? item.en : item.zh;
  const dishName = (dish: AiDish) => language === 'en' ? (dish.nameEn || dish.nameZh) : dish.nameZh;

  const addPantry = (item: typeof PANTRY[number]) => {
    const label = pantryLabel(item);
    setPantry((current) => current.includes(label) || current.includes(item.zh) || current.includes(item.en)
      ? current
      : (current.trim() ? `${current.trim()}${join}${label}` : label));
  };
  const togglePref = (item: typeof PREFS[number]) => setPrefs((current) => current.includes(item.zh) ? current.filter((value) => value !== item.zh) : [...current, item.zh]);

  const run = async () => {
    setBusy(true);
    setError('');
    setDishes([]);
    setSaved({});
    try {
      const user = mode === 'fridge'
        ? dishesPrompt({ pantry, gaps, people, preference: prefs.map((id) => prefLabel(PREFS.find((item) => item.zh === id) ?? { zh: id, en: id })).join(join), count: 3 }, language)
        : recipeFromTextPrompt(recipeText, language);
      if (mode === 'recipe' && !recipeText.trim()) {
        setError(copy.needRecipe);
        return;
      }
      const result = normalizeDishes(await askAiJson({ system: dishesSystem(language), user, temperature: mode === 'fridge' ? 0.7 : 0.2, timeoutMs: 90000, language }));
      if (!result.dishes.length) setError(copy.noDishes);
      setDishes(result.dishes);
      setOpen(0);
    } catch (problem) {
      setError(problem instanceof Error ? localizeAiError(problem.message, language, t, copy.failed) : copy.failed);
    } finally {
      setBusy(false);
    }
  };

  const saveDish = (dish: AiDish, i: number) => {
    const food = createCustomFood(draftFromDish(dish), aiSource(language === 'en' ? 'AI home-recipe estimate' : 'AI 生成的家常菜谱估算'));
    if (saved[i]) return food;
    const recipe = addRecipe({
      nameZh: dish.nameZh,
      nameEn: dish.nameEn,
      items: [{ foodId: food.id, servings: 1 }],
      prepMinutes: dish.minutes,
      source: aiSource(language === 'en' ? 'AI home-recipe estimate' : 'AI 生成的家常菜谱估算'),
      steps: dish.steps,
      ingredientLines: dish.ingredients.map((item) => `${item.name} ${item.grams ? `${item.grams}g` : (language === 'en' ? 'to taste' : '适量')}`),
      serves: dish.servings,
      tags: dish.tags,
    });
    setSaved((current) => ({ ...current, [i]: recipe.id }));
    return food;
  };

  if (!ready) {
    return <Screen>
      <Title style={styles.title}>{t('stackKitchen')}</Title>
      <Card style={styles.gap}>
        <Text style={styles.body}>{copy.needAi}</Text>
        <PrimaryButton label={copy.setupAi} onPress={() => router.push('/ai-settings')} />
      </Card>
    </Screen>;
  }

  return <Screen>
    <View>
      <Title style={styles.title}>{mode === 'fridge' ? copy.titleFridge : copy.titleRecipe}</Title>
      <Text style={styles.subtitle}>{mode === 'fridge' ? copy.subtitleFridge : copy.subtitleRecipe}</Text>
    </View>
    <View style={styles.row}>
      <Chip label={copy.fridgeTab} active={mode === 'fridge'} onPress={() => { setMode('fridge'); setDishes([]); }} />
      <Chip label={copy.recipeTab} active={mode === 'recipe'} onPress={() => { setMode('recipe'); setDishes([]); }} />
    </View>

    {mode === 'fridge' ? <Card style={styles.gap}>
      <TextInput value={pantry} onChangeText={setPantry} placeholder={copy.pantryPlaceholder} placeholderTextColor={colors.inkMuted} multiline style={styles.input} />
      <View style={styles.row}>{PANTRY.map((item) => <Chip key={item.zh} label={pantryLabel(item)} active={pantry.includes(item.zh) || pantry.includes(item.en)} onPress={() => addPantry(item)} />)}</View>
      <View style={styles.peopleRow}>
        <Text style={styles.label}>{copy.people}</Text>
        <Pressable onPress={() => setPeople((value) => Math.max(1, value - 1))} style={styles.step}><Icon name="minus" color={colors.brand} size={16} /></Pressable>
        <Text style={styles.people}>{people}</Text>
        <Pressable onPress={() => setPeople((value) => Math.min(10, value + 1))} style={styles.step}><Icon name="plus" color={colors.brand} size={16} /></Pressable>
      </View>
      <View style={styles.row}>{PREFS.map((item) => <Chip key={item.zh} label={prefLabel(item)} active={prefs.includes(item.zh)} onPress={() => togglePref(item)} tone="amber" />)}</View>
      {gaps.length ? <Text style={styles.hint}>{fill(copy.gapsHint, { gaps: gaps.join(language === 'en' ? '; ' : '；') })}</Text> : <Text style={styles.hint}>{copy.noLogHint}</Text>}
    </Card> : <Card style={styles.gap}>
      <TextInput value={recipeText} onChangeText={setRecipeText} placeholder={copy.recipePlaceholder} placeholderTextColor={colors.inkMuted} multiline style={[styles.input, styles.tall]} />
    </Card>}

    <Pressable onPress={() => { void run(); }} disabled={busy} style={[styles.go, busy && styles.disabled]}>
      {busy ? <ActivityIndicator color={colors.white} /> : <Icon name="sparkle" color={colors.white} size={18} />}
      <Text style={styles.goText}>{busy ? copy.thinking : mode === 'fridge' ? copy.threeIdeas : copy.tidyRecipe}</Text>
    </Pressable>
    {error ? <Notice tone="error">{error}</Notice> : null}

    {dishes.map((dish, i) => {
      const perServeKcal = dish.per100g.energyKcal * dish.perServingGrams / 100;
      const perServeProtein = (dish.per100g.proteinG ?? 0) * dish.perServingGrams / 100;
      const expanded = open === i;
      return <Card key={`${dish.nameZh}-${i}`} style={styles.dish}>
        <Pressable onPress={() => setOpen(expanded ? null : i)} style={styles.gapSm}>
          <View style={styles.dishHead}>
            <Text style={styles.dishName}>{dishName(dish)}</Text>
            <Text style={styles.minutes}>{fill(copy.minutes, { n: dish.minutes })}</Text>
          </View>
          <Text style={styles.dishMeta}>{fill(copy.perPerson, { energy: formatEnergy(perServeKcal, profile.energyUnit, 0, language), protein: formatNumber(perServeProtein, 0, language), serves: dish.servings })}</Text>
          {dish.tags.length ? <View style={styles.row}>{dish.tags.map((tag) => <Text key={tag} style={styles.tag}>{language === 'en' ? (PREFS.find((item) => item.zh === tag)?.en ?? tag) : tag}</Text>)}</View> : null}
          {dish.why ? <Text style={styles.why}>{dish.why}</Text> : null}
        </Pressable>
        {expanded ? <View style={styles.gapSm}>
          <Text style={styles.label}>{copy.ingredients}</Text>
          <Text style={styles.body}>{dish.ingredients.map((item) => `${item.name} ${item.grams ? `${item.grams}g` : copy.toTaste}`).join(language === 'en' ? '  ' : '　')}</Text>
          <Text style={styles.label}>{copy.method}</Text>
          {dish.steps.map((step, n) => <Text key={n} style={styles.body}>{n + 1}. {step}</Text>)}
          <Text style={styles.hint}>{copy.estimateHint}</Text>
        </View> : null}
        <View style={styles.row}>
          <SecondaryButton label={saved[i] ? copy.saved : copy.saveRecipe} disabled={Boolean(saved[i])} onPress={() => { saveDish(dish, i); }} />
          <SecondaryButton label={copy.eatThis} onPress={() => {
            const food = saveDish(dish, i);
            router.push({ pathname: '/food/[id]', params: { id: food.id } });
          }} />
        </View>
      </Card>;
    })}
  </Screen>;
}

function localizeAiError(message: string, language: 'zh' | 'en', t: (key: 'aiTimeout' | 'aiOffline' | 'aiMissingKey') => string, fallback: string) {
  if (language !== 'en') return message || fallback;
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
  return message || fallback;
}

const styles = chromeStyles(StyleSheet.create({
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
}));
