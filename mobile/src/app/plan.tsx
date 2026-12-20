import * as Linking from 'expo-linking';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, Share, StyleSheet, Text, TextInput, View } from 'react-native';
import { FoodThumb } from '@/components/food-thumb';
import { Icon } from '@/components/icons';
import { Card, Screen } from '@/components/ui';
import { Pill } from '@/components/viz';
import { colors, radii, sourceColors, spacing } from '@/constants/theme';
import { useFoodRepository } from '@/data/food-repository-context';
import { mergedRecipes } from '@/data/recipes';
import { googleMapsSearchUrl, shoppingListShareText, supermarketSearchLinks } from '@/domain/external-links';
import { displayFoodName, formatEnergy, mealLabels, nutrientsForServing, recipeEnergyPerServe } from '@/domain/nutrition';
import { AISLE_LABELS, PLAN_AVOID_LABELS, autofillWeek, buildShoppingList, dishAvoidTags } from '@/domain/shopping';
import { useKitchen, usePersonalFoods, useProfile, useRecipes } from '@/store/nutrition-store';
import type { Food, MealType, PlanAvoid, Weekday } from '@/types/nutrition';

const DAYS: { id: Weekday; zh: string }[] = [
  { id: 1, zh: '一' }, { id: 2, zh: '二' }, { id: 3, zh: '三' }, { id: 4, zh: '四' }, { id: 5, zh: '五' }, { id: 6, zh: '六' }, { id: 0, zh: '日' },
];
const MEALS: MealType[] = ['breakfast', 'lunch', 'dinner'];
const AVOIDS = Object.keys(PLAN_AVOID_LABELS) as PlanAvoid[];
type PickTab = 'dish' | 'set' | 'mine';

export default function PlanScreen() {
  const { weekPlan, setPlanSlot, clearPlanSlot, setPlanPrefs, replacePlanSlots } = useKitchen();
  const { recipes } = useRecipes();
  const { customFoods } = usePersonalFoods();
  const unit = useProfile().profile.energyUnit;
  const foods = useFoodRepository();
  const allRecipes = useMemo(() => mergedRecipes(recipes), [recipes]);
  const dishes = useMemo(() => foods.listCompositeDishes(customFoods), [customFoods, foods]);
  const [cell, setCell] = useState<{ weekday: Weekday; meal: MealType } | null>(null);
  const [tab, setTab] = useState<PickTab>('dish');
  const [filter, setFilter] = useState('');
  const avoid = weekPlan.avoid ?? [];
  const people = weekPlan.people ?? 1;

  const foodIndex = useMemo(() => foods.getByIds([
    ...allRecipes.flatMap((recipe) => recipe.items.map((item) => item.foodId)),
    ...weekPlan.slots.flatMap((slot) => slot.foodId ? [slot.foodId] : []),
    ...dishes.flatMap((dish) => dish.composition?.ingredients.map((item) => item.foodId) ?? []),
  ], customFoods), [allRecipes, customFoods, dishes, foods, weekPlan.slots]);
  const shopping = buildShoppingList(weekPlan, allRecipes, { ...foodIndex, ...Object.fromEntries(dishes.map((dish) => [dish.id, dish])) }, (id) => foodIndex[id] ?? foods.getById(id, customFoods));
  const grouped = shopping.reduce<Record<string, typeof shopping>>((map, item) => {
    (map[item.aisle] ??= []).push(item);
    return map;
  }, {});
  const slotAt = (weekday: Weekday, meal: MealType) => weekPlan.slots.find((slot) => slot.weekday === weekday && slot.meal === meal);
  const filled = weekPlan.slots.length;

  const visibleDishes = dishes.filter((dish) => !dishAvoidTags(dish).some((tag) => avoid.includes(tag)) && (!filter || dish.nameZh.includes(filter)));
  const mine = allRecipes.filter((recipe) => recipe.id.startsWith('household-'));
  const sets = allRecipes.filter((recipe) => !recipe.id.startsWith('household-'));

  const choose = (slot: { recipeId?: string; foodId?: string; label: string }) => {
    if (!cell) return;
    setPlanSlot({ ...cell, ...slot });
    setCell(null);
  };
  const toggleAvoid = (tag: PlanAvoid) => setPlanPrefs({ avoid: avoid.includes(tag) ? avoid.filter((item) => item !== tag) : [...avoid, tag] });

  return <Screen>
    <View style={styles.head}>
      <Text style={styles.title}>本周菜单</Text>
      <Text style={styles.meta}>已排 {filled} / 21 餐 · 点格子换菜</Text>
    </View>

    <Card style={styles.prefs}>
      <View style={styles.between}>
        <Text style={styles.label}>几个人吃</Text>
        <View style={styles.stepper}>
          <Pressable onPress={() => setPlanPrefs({ people: Math.max(1, people - 1) })} style={styles.step}><Icon name="minus" color={colors.brand} size={16} /></Pressable>
          <Text style={styles.stepValue}>{people}</Text>
          <Pressable onPress={() => setPlanPrefs({ people: Math.min(12, people + 1) })} style={styles.step}><Icon name="plus" color={colors.brand} size={16} /></Pressable>
        </View>
      </View>
      <View style={styles.wrap}>{AVOIDS.map((tag) => <Pill key={tag} label={PLAN_AVOID_LABELS[tag]} active={avoid.includes(tag)} onPress={() => toggleAvoid(tag)} />)}</View>
      <View style={styles.wrap}>
        <Pill icon="shuffle" label={filled ? '补满空着的午晚餐' : '一键排好午晚餐'} tone={sourceColors.official} onPress={() => replacePlanSlots(autofillWeek(weekPlan, dishes, Date.now()))} />
        {filled ? <Pill icon="close" label="清空重排" onPress={() => replacePlanSlots([])} /> : null}
      </View>
    </Card>

    <View style={styles.grid}>
      <View style={styles.gridRow}>
        <View style={styles.dayCell} />
        {MEALS.map((meal) => <Text key={meal} style={styles.mealHead}>{mealLabels[meal]}</Text>)}
      </View>
      {DAYS.map((day) => <View key={day.id} style={styles.gridRow}>
        <Text style={styles.dayCell}>周{day.zh}</Text>
        {MEALS.map((meal) => {
          const slot = slotAt(day.id, meal);
          const active = cell?.weekday === day.id && cell.meal === meal;
          const food = slot?.foodId ? foodIndex[slot.foodId] ?? dishes.find((dish) => dish.id === slot.foodId) : undefined;
          return <Pressable key={meal} onPress={() => setCell(active ? null : { weekday: day.id, meal })} onLongPress={() => slot && clearPlanSlot(day.id, meal)} style={[styles.slot, slot && styles.slotFilled, active && styles.slotActive]}>
            {slot ? <>
              {food ? <FoodThumb food={food} size={22} /> : <Icon name="book" color={colors.brand} size={16} />}
              <Text style={styles.slotText} numberOfLines={2}>{slot.label}</Text>
            </> : <Icon name="plus" color={colors.inkMuted} size={16} />}
          </Pressable>;
        })}
      </View>)}
      <Text style={styles.hint}>长按格子清除</Text>
    </View>

    {cell ? <Card style={styles.picker}>
      <View style={styles.between}>
        <Text style={styles.label}>周{DAYS.find((day) => day.id === cell.weekday)?.zh}{mealLabels[cell.meal]}吃什么</Text>
        {slotAt(cell.weekday, cell.meal) ? <Pressable onPress={() => { clearPlanSlot(cell.weekday, cell.meal); setCell(null); }}><Text style={styles.link}>清除</Text></Pressable> : null}
      </View>
      <View style={styles.tabs}>{([['dish', '单道菜'], ['set', '套餐'], ['mine', '我的菜谱']] as const).map(([id, label]) => (
        <Pressable key={id} onPress={() => setTab(id)} style={[styles.tab, tab === id && styles.tabActive]}><Text style={[styles.tabText, tab === id && styles.tabTextActive]}>{label}</Text></Pressable>
      ))}</View>
      {tab === 'dish' ? <>
        <TextInput value={filter} onChangeText={setFilter} placeholder="筛选菜名" placeholderTextColor={colors.inkMuted} style={styles.input} />
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
          {visibleDishes.slice(0, 40).map((dish) => <DishChip key={dish.id} dish={dish} unit={unit} onPress={() => choose({ foodId: dish.id, label: dish.nameZh })} />)}
        </ScrollView>
      </> : null}
      {tab !== 'dish' ? (tab === 'set' ? sets : mine).map((recipe) => (
        <Pressable key={recipe.id} onPress={() => choose({ recipeId: recipe.id, label: recipe.nameZh })} style={styles.recipeRow}>
          <Text style={styles.recipeName}>{recipe.nameZh}</Text>
          <Text style={styles.meta}>{formatEnergy(recipeEnergyPerServe(recipe, foodIndex), unit)}</Text>
        </Pressable>
      )) : null}
      {tab === 'mine' && !mine.length ? <Text style={styles.meta}>在「菜谱」里新建或从日志存一餐，就会出现在这里。</Text> : null}
    </Card> : null}

    <View style={styles.between}>
      <Text style={styles.section}>购物清单{people > 1 ? ` · ${people} 人份` : ''}</Text>
      {shopping.length ? <Pressable onPress={() => { void Share.share({ message: shoppingListShareText(shopping) }); }}><Text style={styles.link}>分享</Text></Pressable> : null}
    </View>
    {shopping.length === 0 ? <Card><Text style={styles.meta}>排好几餐，需要买的食材会按超市分区出现在这里。</Text></Card> : Object.entries(grouped).map(([aisle, items]) => (
      <Card key={aisle} style={styles.aisle}>
        <Text style={styles.aisleTitle}>{AISLE_LABELS[aisle as keyof typeof AISLE_LABELS].zh}</Text>
        {items.map((item) => <View key={item.key} style={styles.shopRow}>
          <Text style={styles.item}>{item.nameZh}</Text>
          <Text style={styles.grams}>{item.grams >= 1000 ? `${(item.grams / 1000).toFixed(1)} kg` : `${item.grams} g`}</Text>
        </View>)}
        <View style={styles.wrap}>{supermarketSearchLinks(items[0]?.nameEn || items[0]?.nameZh || '').map((store) => (
          <Pill key={store.id} icon="cart" label={store.label} onPress={() => { void Linking.openURL(store.url); }} />
        ))}</View>
      </Card>
    ))}
    {shopping.length ? <Pill icon="search" label="地图找附近超市" onPress={() => { void Linking.openURL(googleMapsSearchUrl('supermarket')); }} /> : null}
  </Screen>;
}

function DishChip({ dish, unit, onPress }: { dish: Food; unit: 'kj' | 'kcal'; onPress: () => void }) {
  return <Pressable onPress={onPress} style={({ pressed }) => [styles.dish, pressed && styles.pressed]}>
    <FoodThumb food={dish} size={52} />
    <Text style={styles.dishName} numberOfLines={1}>{displayFoodName(dish)}</Text>
    <Text style={styles.meta}>{formatEnergy(nutrientsForServing(dish).energyKcal, unit)}</Text>
  </Pressable>;
}

const styles = StyleSheet.create({
  head: { gap: 4 },
  title: { color: colors.ink, fontSize: 26, fontWeight: '800', letterSpacing: -0.6 },
  meta: { color: colors.inkMuted, fontSize: 12 },
  hint: { color: colors.inkMuted, fontSize: 11, textAlign: 'right' },
  between: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm },
  label: { color: colors.ink, fontSize: 15, fontWeight: '800' },
  section: { color: colors.ink, fontSize: 17, fontWeight: '800' },
  link: { color: colors.brand, fontSize: 13, fontWeight: '800' },
  prefs: { gap: spacing.md },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  step: { width: 34, height: 34, borderRadius: 17, backgroundColor: colors.brandSoft, alignItems: 'center', justifyContent: 'center' },
  stepValue: { color: colors.ink, fontSize: 17, fontWeight: '800', minWidth: 20, textAlign: 'center' },
  grid: { gap: 6 },
  gridRow: { flexDirection: 'row', gap: 6, alignItems: 'stretch' },
  dayCell: { width: 34, color: colors.inkMuted, fontSize: 12, fontWeight: '800', alignSelf: 'center' },
  mealHead: { flex: 1, textAlign: 'center', color: colors.inkMuted, fontSize: 12, fontWeight: '800' },
  slot: { flex: 1, minHeight: 52, borderRadius: radii.sm, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderStyle: 'dashed', alignItems: 'center', justifyContent: 'center', padding: 4, gap: 2 },
  slotFilled: { borderStyle: 'solid', borderColor: colors.surface },
  slotActive: { borderColor: colors.brand, borderWidth: 2, borderStyle: 'solid' },
  slotText: { color: colors.ink, fontSize: 11, fontWeight: '700', textAlign: 'center' },
  picker: { gap: spacing.md },
  tabs: { flexDirection: 'row', backgroundColor: colors.surfaceMuted, borderRadius: radii.pill, padding: 3 },
  tab: { flex: 1, paddingVertical: 8, borderRadius: radii.pill, alignItems: 'center' },
  tabActive: { backgroundColor: colors.surface },
  tabText: { color: colors.inkMuted, fontSize: 13, fontWeight: '700' },
  tabTextActive: { color: colors.ink },
  input: { minHeight: 40, borderRadius: radii.pill, backgroundColor: colors.surfaceMuted, paddingHorizontal: spacing.lg, color: colors.ink },
  row: { gap: spacing.sm, paddingRight: spacing.lg },
  dish: { width: 88, alignItems: 'center', gap: 4 },
  dishName: { color: colors.ink, fontSize: 12, fontWeight: '800', alignSelf: 'stretch', textAlign: 'center' },
  pressed: { opacity: 0.7 },
  recipeRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: spacing.sm, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
  recipeName: { color: colors.ink, fontSize: 15, fontWeight: '700' },
  aisle: { gap: 8 },
  aisleTitle: { color: colors.brandDark, fontSize: 14, fontWeight: '800' },
  shopRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  item: { color: colors.ink, fontSize: 14, flex: 1 },
  grams: { color: colors.inkMuted, fontSize: 13, fontWeight: '700' },
});
