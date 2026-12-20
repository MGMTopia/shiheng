import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { FoodThumb } from '@/components/food-thumb';
import { LoadingScreen, Screen } from '@/components/ui';
import { MacroBar, Pill, Tile } from '@/components/viz';
import { colors, radii, sourceColors, spacing } from '@/constants/theme';
import { useFoodRepository } from '@/data/food-repository-context';
import { mergedRecipes } from '@/data/recipes';
import { compositionEstimate, displayFoodName, formatEnergy, nutrientsForServing, recipeEnergyPerServe, totalForEntries } from '@/domain/nutrition';
import { dishAvoidTags } from '@/domain/shopping';
import { usePersonalFoods, useProfile, useRecipes, useSession } from '@/store/nutrition-store';
import type { Food, Recipe } from '@/types/nutrition';

type Segment = 'dish' | 'set' | 'mine';
type DishFilter = 'all' | 'protein' | 'veg' | 'light' | 'soup' | 'staple' | 'spicy';
const FILTERS: { id: DishFilter; label: string }[] = [
  { id: 'all', label: '全部' }, { id: 'protein', label: '高蛋白' }, { id: 'veg', label: '素菜' }, { id: 'light', label: '少油' },
  { id: 'soup', label: '汤粥' }, { id: 'staple', label: '饭面' }, { id: 'spicy', label: '下饭辣' },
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

export default function RecipesScreen() {
  const { recipes } = useRecipes();
  const { customFoods } = usePersonalFoods();
  const { hydrated } = useSession();
  const unit = useProfile().profile.energyUnit;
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

  const mine = meals.filter((recipe) => recipe.id.startsWith('household-'));
  const sets = meals.filter((recipe) => !recipe.id.startsWith('household-'));
  const shownDishes = dishes.filter((food) => matchesFilter(food, filter, compositionEstimate(food, foodIndex)?.oilGrams ?? 0));

  return <Screen>
    <View style={styles.head}>
      <Text style={styles.title}>菜谱</Text>
      <Pill icon="plus" label="新建" onPress={() => router.push('/recipe-edit')} />
    </View>

    <View style={styles.tools}>
      <Tile icon="calendar" label="本周菜单" hint="排餐 + 购物单" tint={sourceColors.official} onPress={() => router.push('/plan')} />
      <Tile icon="pot" label="备餐分盒" hint="一锅分几盒" tint={sourceColors.estimate} onPress={() => router.push('/prep')} />
      <Tile icon="sparkle" label="今晚做什么" hint="按冰箱出主意" tint={sourceColors.mine} onPress={() => router.push('/kitchen')} />
    </View>

    <View style={styles.tabs}>{([['dish', `单道菜 ${dishes.length}`], ['set', `套餐 ${sets.length}`], ['mine', `我的 ${mine.length}`]] as const).map(([id, label]) => (
      <Pressable key={id} onPress={() => setSegment(id)} style={[styles.tab, segment === id && styles.tabActive]}><Text style={[styles.tabText, segment === id && styles.tabTextActive]}>{label}</Text></Pressable>
    ))}</View>

    {segment === 'dish' ? <>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filters}>
        {FILTERS.map((item) => <Pill key={item.id} label={item.label} active={filter === item.id} onPress={() => setFilter(item.id)} />)}
      </ScrollView>
      <View style={styles.grid}>
        {shownDishes.map((food) => {
          const serving = nutrientsForServing(food);
          const oil = compositionEstimate(food, foodIndex)?.oilGrams ?? 0;
          return <Pressable key={food.id} onPress={() => router.push({ pathname: '/food/[id]', params: { id: food.id } })} style={({ pressed }) => [styles.card, pressed && styles.pressed]}>
            <FoodThumb food={food} size={64} />
            <Text style={styles.name} numberOfLines={1}>{displayFoodName(food)}</Text>
            <Text style={styles.energy}>{formatEnergy(serving.energyKcal, unit)}</Text>
            <MacroBar nutrients={serving} height={4} />
            <Text style={styles.meta} numberOfLines={1}>{food.composition?.ingredients.filter((item) => item.foodId !== 'cooking-oil').slice(0, 3).map((item) => item.label).join(' · ')}{oil ? ` · 油 ${oil}g` : ''}</Text>
          </Pressable>;
        })}
      </View>
    </> : null}

    {segment !== 'dish' ? <>
      {(segment === 'set' ? sets : mine).map((recipe) => <RecipeCard key={recipe.id} recipe={recipe} foodIndex={foodIndex} unit={unit} />)}
      {segment === 'mine' ? <Pressable onPress={() => router.push('/recipe-edit')} style={styles.empty}>
        <Pill icon="plus" label="新建我的菜谱" tone={sourceColors.mine} onPress={() => router.push('/recipe-edit')} />
        <Text style={styles.meta}>也可以在日志里把一顿饭「存成菜谱」，或打开任一套餐「复制改成我的」。</Text>
      </Pressable> : null}
    </> : null}
  </Screen>;
}

function RecipeCard({ recipe, foodIndex, unit }: { recipe: Recipe; foodIndex: Record<string, Food>; unit: 'kj' | 'kcal' }) {
  const items = recipe.items.map((item) => foodIndex[item.foodId]).filter(Boolean) as Food[];
  const total = totalForEntries(recipe.items.map((item, index) => ({ id: `${index}`, foodId: item.foodId, servings: item.servings, meal: 'dinner', recordedAt: '', oilLevel: item.oilLevel })), foodIndex);
  return <Pressable onPress={() => router.push({ pathname: '/recipe/[id]', params: { id: recipe.id } })} style={({ pressed }) => [styles.setCard, pressed && styles.pressed]}>
    <View style={styles.thumbs}>{items.slice(0, 3).map((food, index) => <View key={`${food.id}-${index}`} style={[styles.thumbWrap, { marginLeft: index ? -14 : 0 }]}><FoodThumb food={food} size={44} /></View>)}</View>
    <View style={styles.flex}>
      <Text style={styles.name} numberOfLines={1}>{recipe.nameZh}</Text>
      <Text style={styles.meta} numberOfLines={1}>{items.map((food) => displayFoodName(food)).join(' + ')}</Text>
      <MacroBar nutrients={total} height={4} style={styles.setBar} />
    </View>
    <View style={styles.setRight}>
      <Text style={styles.energy}>{formatEnergy(recipeEnergyPerServe(recipe, foodIndex), unit)}</Text>
      <Text style={styles.meta}>{recipe.prepMinutes ? `${recipe.prepMinutes} 分钟` : recipe.loggedCount ? `记过 ${recipe.loggedCount} 次` : ''}</Text>
    </View>
  </Pressable>;
}

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0, gap: 4 },
  head: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  title: { color: colors.ink, fontSize: 26, fontWeight: '800', letterSpacing: -0.6 },
  tools: { flexDirection: 'row', gap: spacing.sm },
  tabs: { flexDirection: 'row', backgroundColor: colors.surface, borderRadius: radii.pill, padding: 4 },
  tab: { flex: 1, paddingVertical: 9, borderRadius: radii.pill, alignItems: 'center' },
  tabActive: { backgroundColor: colors.brand },
  tabText: { color: colors.inkMuted, fontSize: 13, fontWeight: '700' },
  tabTextActive: { color: colors.white },
  filters: { gap: spacing.sm, paddingRight: spacing.lg },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  card: { width: '48.5%', flexGrow: 1, backgroundColor: colors.surface, borderRadius: radii.md, padding: spacing.md, gap: 5 },
  pressed: { opacity: 0.75, transform: [{ scale: 0.98 }] },
  name: { color: colors.ink, fontSize: 15, fontWeight: '800', marginTop: 2 },
  energy: { color: colors.brandDark, fontSize: 13, fontWeight: '800' },
  meta: { color: colors.inkMuted, fontSize: 11 },
  setCard: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, backgroundColor: colors.surface, borderRadius: radii.md, padding: spacing.md },
  thumbs: { flexDirection: 'row', width: 104, flexShrink: 0 },
  thumbWrap: { borderRadius: 12, borderWidth: 2, borderColor: colors.surface },
  setBar: { width: 80 },
  setRight: { alignItems: 'flex-end', gap: 2 },
  empty: { alignItems: 'center', gap: spacing.sm, paddingVertical: spacing.lg },
});
