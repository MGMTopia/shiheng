import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { FoodThumb } from '@/components/food-thumb';
import { LoadingScreen, Screen, Segmented, Title } from '@/components/ui';
import { MacroBar, Pill, Tile, useLargeText } from '@/components/viz';
import { colors, overview, radii, sourceColors, spacing } from '@/constants/theme';
import { useFoodRepository } from '@/data/food-repository-context';
import { hiddenPresetCount, isPresetRecipe, mergedRecipes } from '@/data/recipes';
import { compositionEstimate, displayFoodName, formatEnergy, nutrientsForServing, recipeEnergyPerServe, totalForEntries } from '@/domain/nutrition';
import { dishAvoidTags } from '@/domain/shopping';
import { useI18n } from '@/i18n/use-i18n';
import type { MessageKey } from '@/i18n/messages';
import { usePersonalFoods, useProfile, useRecipes, useSession } from '@/store/nutrition-store';
import type { AppLanguage, Food, Recipe } from '@/types/nutrition';
import { chromeStyles } from '@/components/chrome';

type Segment = 'dish' | 'mine';
type DishFilter = 'all' | 'protein' | 'veg' | 'light' | 'soup' | 'staple' | 'spicy';
const FILTERS: { id: DishFilter; labelKey: MessageKey }[] = [
  { id: 'all', labelKey: 'recipesAll' }, { id: 'protein', labelKey: 'recipesFilterProtein' }, { id: 'veg', labelKey: 'recipesFilterVeg' }, { id: 'light', labelKey: 'oilLight' },
  { id: 'soup', labelKey: 'recipesFilterSoup' }, { id: 'staple', labelKey: 'recipesFilterStaple' }, { id: 'spicy', labelKey: 'recipesFilterSpicy' },
];

function matchesFilter(food: Food, filter: DishFilter, oilGrams: number): boolean {
  const serving = nutrientsForServing(food);
  const tags = dishAvoidTags(food);
  switch (filter) {
    case 'protein': return (serving.proteinG ?? 0) >= 20;
    case 'veg': return !tags.some((tag) => tag !== 'spicy');
    case 'light': return oilGrams <= 8;
    case 'soup': return /汤|粥/.test(food.nameZh);
    case 'staple': return /饭|面|粉|饺|包|馒头|河|肠粉|吐司|三明治/.test(food.nameZh);
    case 'spicy': return tags.includes('spicy');
    default: return true;
  }
}

function displayRecipeName(recipe: Recipe, language: AppLanguage): string {
  return language === 'en' ? (recipe.nameEn || recipe.nameZh) : recipe.nameZh;
}

function ingredientPreview(food: Food, foodIndex: Record<string, Food>, language: AppLanguage): string {
  return food.composition?.ingredients.filter((item) => item.foodId !== 'cooking-oil').slice(0, 3).map((item) => {
    const ingredient = foodIndex[item.foodId];
    // Survey names read "Tomato, common, raw"; the part before the first comma is the plain name.
    if (language === 'en') return ingredient ? displayFoodName(ingredient, language).split(',')[0].trim() : (item.label ?? item.foodId);
    return item.label ?? (ingredient ? displayFoodName(ingredient, language) : '');
  }).filter(Boolean).join(' · ') ?? '';
}

export default function RecipesScreen() {
  const { recipes, restoreHiddenPresets } = useRecipes();
  const { customFoods } = usePersonalFoods();
  const { hydrated } = useSession();
  const { profile } = useProfile();
  const unit = profile.energyUnit;
  const { t, tn, language } = useI18n();
  const largeText = useLargeText();
  const zh = language === 'zh';
  const foods = useFoodRepository();
  const [segment, setSegment] = useState<Segment>('dish');
  const [filter, setFilter] = useState<DishFilter>('all');
  const meals = useMemo(() => mergedRecipes(recipes), [recipes]);
  const dishes = useMemo(() => foods.listCompositeDishes(customFoods), [customFoods, foods]);
  const foodIndex = useMemo(() => foods.getByIds([
    ...meals.flatMap((recipe) => recipe.items.map((item) => item.foodId)),
    ...dishes.flatMap((food) => food.composition?.ingredients.map((item) => item.foodId) ?? []),
  ], customFoods), [customFoods, dishes, foods, meals]);
  if (!hydrated) return <LoadingScreen />;

  const hiddenPresets = hiddenPresetCount(recipes);
  const shownDishes = dishes.filter((food) => matchesFilter(food, filter, compositionEstimate(food, foodIndex)?.oilGrams ?? 0));

  return <Screen>
    <View style={styles.head}>
      <Title style={[styles.title, zh && styles.titleZh]}>{t('recipes')}</Title>
      <Pill icon="plus" label={t('recipesNew')} onPress={() => router.push('/recipe-edit')} />
    </View>

    <View style={[styles.tools, largeText && styles.wrap]}>
      <Tile icon="calendar" label={t('plan')} hint={t('recipesPlanHint')} tint={sourceColors.official} onPress={() => router.push('/plan')} />
      <Tile icon="pot" label={t('prep')} hint={t('recipesPrepHint')} tint={sourceColors.estimate} onPress={() => router.push('/prep')} />
      <Tile icon="sparkle" label={t('stackKitchen')} hint={t('recipesKitchenHint')} tint={sourceColors.mine} onPress={() => router.push('/kitchen')} />
    </View>

    {zh ? <View style={[styles.tabs, styles.tabsZh]}>{([['dish', t('recipesTabDish', { count: dishes.length })], ['mine', t('recipesTabMine', { count: meals.length })]] as const).map(([id, label]) => (
      <Pressable key={id} onPress={() => setSegment(id)} style={[styles.tab, segment === id && styles.tabActive, segment === id && styles.tabActiveZh]}><Text style={[styles.tabText, segment === id && styles.tabTextActive]}>{label}</Text></Pressable>
    ))}</View> : <Segmented<Segment> options={[{ value: 'dish', label: t('recipesTabDish', { count: dishes.length }) }, { value: 'mine', label: t('recipesTabMine', { count: meals.length }) }]} value={segment} onChange={setSegment} />}

    {segment === 'dish' ? <>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filters}>
        {FILTERS.map((item) => <Pill key={item.id} label={t(item.labelKey)} active={filter === item.id} onPress={() => setFilter(item.id)} />)}
      </ScrollView>
      <View style={zh ? styles.grid : styles.listEn}>
        {shownDishes.map((food) => {
          const serving = nutrientsForServing(food);
          const oil = compositionEstimate(food, foodIndex)?.oilGrams ?? 0;
          if (!zh) return <Pressable key={food.id} onPress={() => router.push({ pathname: '/food/[id]', params: { id: food.id } })} style={({ pressed }) => [styles.rowEn, pressed && styles.pressed]}>
            <FoodThumb food={food} size={56} radius={8} />
            <View style={styles.flex}>
              <Text style={styles.rowNameEn} numberOfLines={2}>{displayFoodName(food, language)}</Text>
              <Text style={styles.meta} numberOfLines={1}>{ingredientPreview(food, foodIndex, language)}{oil ? ` · ${t('recipesOil', { grams: oil })}` : ''}</Text>
              <MacroBar nutrients={serving} height={3} style={styles.rowBarEn} />
            </View>
            <Text style={styles.rowEnergyEn}>{formatEnergy(serving.energyKcal, unit, 0, language)}</Text>
          </Pressable>;
          return <Pressable key={food.id} onPress={() => router.push({ pathname: '/food/[id]', params: { id: food.id } })} style={({ pressed }) => [styles.card, zh && styles.cardZh, pressed && styles.pressed]}>
            <FoodThumb food={food} size={64} />
            <Text style={styles.name} numberOfLines={1}>{displayFoodName(food, language)}</Text>
            <Text style={styles.energy}>{formatEnergy(serving.energyKcal, unit, 0, language)}</Text>
            <MacroBar nutrients={serving} height={4} />
            <Text style={styles.meta} numberOfLines={1}>{ingredientPreview(food, foodIndex, language)}{oil ? ` · ${t('recipesOil', { grams: oil })}` : ''}</Text>
          </Pressable>;
        })}
      </View>
    </> : null}

    {segment === 'mine' ? <>
      {meals.map((recipe) => <RecipeCard key={recipe.id} recipe={recipe} foodIndex={foodIndex} unit={unit} language={language} tn={tn} presetLabel={isPresetRecipe(recipe.id) ? t('recipesPreset') : null} />)}
      <View style={styles.empty}>
        <Pill icon="plus" label={t('recipesNewMine')} tone={zh ? sourceColors.mine : undefined} onPress={() => router.push('/recipe-edit')} />
        <Text style={styles.hint}>{t('recipesMineHint')}</Text>
        {hiddenPresets ? <Pill icon="shuffle" label={t('recipesRestorePresets', { count: hiddenPresets })} onPress={restoreHiddenPresets} /> : null}
      </View>
    </> : null}
  </Screen>;
}

function RecipeCard({ recipe, foodIndex, unit, language, tn, presetLabel }: { recipe: Recipe; foodIndex: Record<string, Food>; unit: 'kj' | 'kcal'; language: AppLanguage; tn: (one: MessageKey, other: MessageKey, count: number) => string; presetLabel: string | null }) {
  const items = recipe.items.map((item) => foodIndex[item.foodId]).filter(Boolean) as Food[];
  const total = totalForEntries(recipe.items.map((item, index) => ({ id: `${index}`, foodId: item.foodId, servings: item.servings, meal: 'dinner', recordedAt: '', oilLevel: item.oilLevel })), foodIndex);
  return <Pressable onPress={() => router.push({ pathname: '/recipe/[id]', params: { id: recipe.id } })} style={({ pressed }) => [styles.setCard, language === 'zh' ? styles.cardZh : styles.setRowEn, pressed && styles.pressed]}>
    <View style={[styles.thumbs, language === 'en' && styles.thumbsEn]}>{items.slice(0, 3).map((food, index) => <View key={`${food.id}-${index}`} style={[styles.thumbWrap, { marginLeft: index ? (language === 'en' ? -20 : -14) : 0 }]}><FoodThumb food={food} size={language === 'en' ? 36 : 44} /></View>)}</View>
    <View style={styles.flex}>
      <View style={styles.nameRow}><Text style={[styles.name, styles.flexName]} numberOfLines={language === 'en' ? 2 : 1}>{displayRecipeName(recipe, language)}</Text>{presetLabel ? <Text style={styles.badge}>{presetLabel}</Text> : null}</View>
      <Text style={styles.meta} numberOfLines={1}>{items.map((food) => displayFoodName(food, language)).join(' + ')}</Text>
      <MacroBar nutrients={total} height={4} style={styles.setBar} />
    </View>
    <View style={styles.setRight}>
      <Text style={styles.energy}>{formatEnergy(recipeEnergyPerServe(recipe, foodIndex), unit, 0, language)}</Text>
      <Text style={styles.meta}>{recipe.prepMinutes ? tn('recipesMinutesOne', 'recipesMinutesOther', recipe.prepMinutes) : recipe.loggedCount ? tn('recipesLoggedOne', 'recipesLoggedOther', recipe.loggedCount) : ''}</Text>
    </View>
  </Pressable>;
}

const styles = chromeStyles(StyleSheet.create({
  flex: { flex: 1, minWidth: 0, gap: 4 },
  head: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  title: { color: colors.ink, fontSize: 26, fontWeight: '800', letterSpacing: -0.6 },
  titleZh: { color: overview.ink, fontSize: 30, fontWeight: '700', letterSpacing: -0.4 },
  tools: { flexDirection: 'row', gap: spacing.sm },
  wrap: { flexWrap: 'wrap' },
  tabs: { flexDirection: 'row', backgroundColor: colors.surface, borderRadius: radii.pill, padding: 4 },
  tabsZh: { borderRadius: 16, borderWidth: 1, borderColor: overview.line },
  tab: { flex: 1, paddingVertical: 9, borderRadius: radii.pill, alignItems: 'center' },
  tabActive: { backgroundColor: colors.brand },
  tabActiveZh: { backgroundColor: overview.brand },
  tabText: { color: colors.inkMuted, fontSize: 13, fontWeight: '700' },
  tabTextActive: { color: colors.white },
  filters: { gap: spacing.sm, paddingRight: spacing.lg },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  card: { width: '48.5%', flexGrow: 1, backgroundColor: colors.surface, borderRadius: radii.md, padding: spacing.md, gap: 5 },
  cardZh: { borderRadius: 16, borderWidth: 1, borderColor: overview.line },
  pressed: { opacity: 0.75, transform: [{ scale: 0.98 }] },
  name: { color: colors.ink, fontSize: 15, fontWeight: '800', marginTop: 2 },
  energy: { color: colors.brandDark, fontSize: 13, fontWeight: '800' },
  meta: { color: colors.inkMuted, fontSize: 11 },
  setCard: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, backgroundColor: colors.surface, borderRadius: radii.md, padding: spacing.md },
  setRowEn: { backgroundColor: 'transparent', borderRadius: 0, paddingHorizontal: 0, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: overview.line },
  thumbs: { flexDirection: 'row', width: 104, flexShrink: 0 },
  thumbsEn: { width: 72 },
  thumbWrap: { borderRadius: 12, borderWidth: 2, borderColor: colors.surface },
  setBar: { width: 80 },
  setRight: { alignItems: 'flex-end', gap: 2 },
  empty: { alignItems: 'center', gap: spacing.sm, paddingVertical: spacing.lg },
  listEn: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: overview.line },
  rowEn: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: 12, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: overview.line },
  rowNameEn: { color: overview.ink, fontSize: 16, fontWeight: '600' },
  rowEnergyEn: { color: overview.ink, fontSize: 15, fontWeight: '600' },
  rowBarEn: { width: 96, marginTop: 4 },
  hint: { color: colors.inkMuted, fontSize: 12, lineHeight: 18, textAlign: 'center' },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  flexName: { flexShrink: 1 },
  badge: { color: colors.inkMuted, fontSize: 11, fontWeight: '700', borderWidth: StyleSheet.hairlineWidth, borderColor: colors.border, borderRadius: 4, paddingHorizontal: 5, paddingVertical: 1, marginTop: 2 },
}));
