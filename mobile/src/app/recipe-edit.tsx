import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { FoodRow } from '@/components/food-row';
import { FoodThumb } from '@/components/food-thumb';
import { Icon } from '@/components/icons';
import { Card, PrimaryButton, Screen, Title } from '@/components/ui';
import { Donut, MacroBar, Pill } from '@/components/viz';
import { colors, radii, spacing } from '@/constants/theme';
import { useFoodRepository } from '@/data/food-repository-context';
import { findRecipe } from '@/data/recipes';
import { describeServing } from '@/domain/units';
import { displayFoodName, formatEnergy, totalForEntries } from '@/domain/nutrition';
import { useI18n } from '@/i18n/use-i18n';
import { usePersonalFoods, useProfile, useRecipes } from '@/store/nutrition-store';
import type { Recipe, RecipeItem } from '@/types/nutrition';
import { chromeStyles } from '@/components/chrome';

const MINUTES = [10, 20, 30, 45, 60];

/** Create a recipe, or edit one in place (`id`, presets included). `from` still copies one as a new recipe. */
export default function RecipeEditScreen() {
  const { from, id } = useLocalSearchParams<{ from?: string; id?: string }>();
  const { recipes, addRecipe, updateRecipe } = useRecipes();
  const { customFoods } = usePersonalFoods();
  const { profile } = useProfile();
  const { tn, language } = useI18n();
  const foods = useFoodRepository();
  const copy = language === 'en' ? {
    save: 'Save recipe',
    editTitle: 'Make it my recipe',
    changeTitle: 'Edit recipe',
    saveChanges: 'Save changes',
    newTitle: 'New recipe',
    namePlaceholder: 'Recipe name, e.g. Wednesday training dinner',
    whatsInside: 'What’s in it',
    searchPlaceholder: 'Add a dish or food',
    howLong: 'About how long',
    minutes: (value: number) => `${value} min`,
    method: 'Method (optional, one step per line)',
    stepsPlaceholder: 'Chop the tomatoes\nScramble the eggs and set aside\nCook the tomatoes, then return the eggs',
    sourceLabel: 'A recipe I put together. Nutrition is the sum of the chosen foods.',
    myPrefix: (name: string) => `My ${name}`,
  } : {
    save: '保存菜谱',
    editTitle: '改成我的菜谱',
    changeTitle: '编辑菜谱',
    saveChanges: '保存修改',
    newTitle: '新建菜谱',
    namePlaceholder: '菜谱名，例如：周三健身晚餐',
    whatsInside: '里面有什么',
    searchPlaceholder: '加一样：搜菜名或食物',
    howLong: '大概要多久',
    minutes: (value: number) => `${value} 分钟`,
    method: '做法（选填，一行一步）',
    stepsPlaceholder: '番茄切块\n鸡蛋炒散盛出\n番茄炒软再回锅',
    sourceLabel: '我自己搭的菜谱，营养按所选食物加总',
    myPrefix: (name: string) => `我的${name}`,
  };
  const editId = Array.isArray(id) ? id[0] : id;
  const editing = useMemo(() => (editId ? findRecipe(editId, recipes) : undefined), [editId, recipes]);
  const base = useMemo(() => editing ?? (from ? findRecipe(Array.isArray(from) ? from[0] : from, recipes) : undefined), [editing, from, recipes]);
  const [name, setName] = useState(editing ? displayRecipeName(editing, language) : base ? copy.myPrefix(displayRecipeName(base, language)) : '');
  const [items, setItems] = useState<RecipeItem[]>(base?.items ?? []);
  const [minutes, setMinutes] = useState<number | undefined>(base?.prepMinutes);
  const [steps, setSteps] = useState((base?.steps ?? []).join('\n'));
  const [query, setQuery] = useState('');
  const index = useMemo(() => foods.getByIds(items.map((item) => item.foodId), customFoods), [customFoods, foods, items]);
  const hits = useMemo(() => (query.trim() ? foods.search({ query, customFoods, limit: 6 }) : []), [customFoods, foods, query]);
  const total = totalForEntries(items.map((item, i) => ({ id: `${i}`, foodId: item.foodId, servings: item.servings, meal: 'dinner', recordedAt: '', oilLevel: item.oilLevel })), index);

  const change = (i: number, servings: number) => setItems((current) => current.map((item, n) => (n === i ? { ...item, servings: Math.max(0.25, Math.min(6, servings)) } : item)));
  const save = () => {
    if (editing) {
      const trimmed = name.trim();
      updateRecipe({
        ...editing,
        nameZh: language === 'zh' ? trimmed : editing.nameZh,
        nameEn: language === 'en' ? trimmed : editing.nameEn,
        items, prepMinutes: minutes,
        steps: steps.split('\n').map((line) => line.trim()).filter(Boolean),
      });
      router.back();
      return;
    }
    const recipe = addRecipe({
      nameZh: name.trim(), nameEn: language === 'en' ? name.trim() : (base?.nameEn ?? name.trim()), items, prepMinutes: minutes,
      steps: steps.split('\n').map((line) => line.trim()).filter(Boolean),
      source: { type: 'recipe', label: copy.sourceLabel, region: 'AU/CN', confidence: 'estimate', updatedAt: new Date().toISOString().slice(0, 10), dataset: 'recipe-estimate' },
    });
    router.replace({ pathname: '/recipe/[id]', params: { id: recipe.id } });
  };

  return <Screen footer={<PrimaryButton label={editing ? copy.saveChanges : copy.save} disabled={!name.trim() || !items.length} onPress={save} />}>
    <Title style={styles.title}>{editing ? copy.changeTitle : base ? copy.editTitle : copy.newTitle}</Title>
    <TextInput value={name} onChangeText={setName} placeholder={copy.namePlaceholder} placeholderTextColor={colors.inkMuted} style={styles.nameInput} />

    <Card style={styles.summary}>
      <Donut value={total.energyKcal} target={profile.targets.energyKcal} size={72} stroke={8}>
        <Text style={styles.donutText}>{Math.round((total.energyKcal / Math.max(1, profile.targets.energyKcal)) * 100)}%</Text>
      </Donut>
      <View style={styles.flex}>
        <Text style={styles.energy}>{formatEnergy(total.energyKcal, profile.energyUnit, 0, language)}</Text>
        <MacroBar nutrients={total} height={8} labelled />
      </View>
    </Card>

    <View style={styles.block}>
      <Text style={styles.section}>{copy.whatsInside}</Text>
      {items.map((item, i) => {
        const food = index[item.foodId];
        if (!food) return null;
        return <View key={`${item.foodId}-${i}`} style={styles.itemRow}>
          <FoodThumb food={food} size={40} />
          <View style={styles.flex}>
            <Text style={styles.itemName} numberOfLines={1}>{displayFoodName(food, language)}</Text>
            <Text style={styles.meta}>{describeServing(food, item.servings, language).full}</Text>
          </View>
          <Pressable onPress={() => change(i, item.servings - 0.5)} style={styles.step}><Icon name="minus" color={colors.brand} size={14} /></Pressable>
          <Text style={styles.stepValue}>{item.servings}</Text>
          <Pressable onPress={() => change(i, item.servings + 0.5)} style={styles.step}><Icon name="plus" color={colors.brand} size={14} /></Pressable>
          <Pressable onPress={() => setItems((current) => current.filter((_, n) => n !== i))} hitSlop={8}><Icon name="close" color={colors.inkMuted} size={18} /></Pressable>
        </View>;
      })}
      <View style={styles.search}>
        <Icon name="search" color={colors.brand} size={18} />
        <TextInput value={query} onChangeText={setQuery} placeholder={copy.searchPlaceholder} placeholderTextColor={colors.inkMuted} style={styles.flexInput} />
      </View>
      {hits.length ? <Card style={styles.hits}>{hits.map((food) => <FoodRow key={food.id} food={food} dense onPress={() => { setItems((current) => [...current, { foodId: food.id, servings: 1 }]); setQuery(''); }} />)}</Card> : null}
    </View>

    <View style={styles.block}>
      <Text style={styles.section}>{copy.howLong}</Text>
      <View style={styles.wrap}>{MINUTES.map((value) => <Pill key={value} label={tn('recipesMinutesOne', 'recipesMinutesOther', value)} active={minutes === value} onPress={() => setMinutes(minutes === value ? undefined : value)} />)}</View>
    </View>

    <View style={styles.block}>
      <Text style={styles.section}>{copy.method}</Text>
      <TextInput value={steps} onChangeText={setSteps} multiline placeholder={copy.stepsPlaceholder} placeholderTextColor={colors.inkMuted} style={styles.steps} />
    </View>
  </Screen>;
}

function displayRecipeName(recipe: Recipe, language: 'zh' | 'en'): string {
  return displayFoodName(recipe, language);
}

const styles = chromeStyles(StyleSheet.create({
  title: { color: colors.ink, fontSize: 26, fontWeight: '800', letterSpacing: -0.6 },
  nameInput: { minHeight: 50, borderRadius: radii.md, backgroundColor: colors.surface, paddingHorizontal: spacing.lg, color: colors.ink, fontSize: 17, fontWeight: '700' },
  summary: { flexDirection: 'row', alignItems: 'center', gap: spacing.lg },
  donutText: { color: colors.ink, fontSize: 15, fontWeight: '900' },
  flex: { flex: 1, minWidth: 0, gap: 6 },
  energy: { color: colors.ink, fontSize: 24, fontWeight: '900' },
  block: { gap: spacing.sm },
  section: { color: colors.ink, fontSize: 17, fontWeight: '800' },
  itemRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, backgroundColor: colors.surface, borderRadius: radii.md, padding: spacing.sm },
  itemName: { color: colors.ink, fontSize: 14, fontWeight: '800' },
  meta: { color: colors.inkMuted, fontSize: 11 },
  step: { width: 30, height: 30, borderRadius: 15, backgroundColor: colors.brandSoft, alignItems: 'center', justifyContent: 'center' },
  stepValue: { color: colors.ink, fontSize: 14, fontWeight: '800', minWidth: 26, textAlign: 'center' },
  search: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, minHeight: 46, borderRadius: radii.pill, backgroundColor: colors.surface, paddingHorizontal: spacing.lg, borderWidth: 1, borderColor: colors.border, borderStyle: 'dashed' },
  flexInput: { flex: 1, color: colors.ink, fontSize: 15 },
  hits: { paddingVertical: 0 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  steps: { minHeight: 110, borderRadius: radii.md, backgroundColor: colors.surface, padding: spacing.lg, color: colors.ink, fontSize: 15, textAlignVertical: 'top' },
}));
