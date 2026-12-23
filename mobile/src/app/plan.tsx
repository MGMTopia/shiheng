import * as Linking from 'expo-linking';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, Share, StyleSheet, Text, TextInput, View } from 'react-native';
import { FoodThumb } from '@/components/food-thumb';
import { Icon } from '@/components/icons';
import { Card, Screen, Title } from '@/components/ui';
import { Pill } from '@/components/viz';
import { colors, radii, sourceColors, spacing } from '@/constants/theme';
import { useFoodRepository } from '@/data/food-repository-context';
import { mergedRecipes } from '@/data/recipes';
import { googleMapsSearchUrl, supermarketSearchLinks } from '@/domain/external-links';
import { displayFoodName, formatEnergy, nutrientsForServing, recipeEnergyPerServe } from '@/domain/nutrition';
import { AISLE_LABELS, autofillWeek, buildShoppingList, dishAvoidTags } from '@/domain/shopping';
import { useI18n } from '@/i18n/use-i18n';
import { useKitchen, usePersonalFoods, useProfile, useRecipes } from '@/store/nutrition-store';
import type { Food, MealType, PlanAvoid, Recipe, Weekday } from '@/types/nutrition';
import { chromeStyles } from '@/components/chrome';

const DAYS: { id: Weekday; zh: string; en: string }[] = [
  { id: 1, zh: '一', en: 'Mon' }, { id: 2, zh: '二', en: 'Tue' }, { id: 3, zh: '三', en: 'Wed' }, { id: 4, zh: '四', en: 'Thu' },
  { id: 5, zh: '五', en: 'Fri' }, { id: 6, zh: '六', en: 'Sat' }, { id: 0, zh: '日', en: 'Sun' },
];
const MEALS: MealType[] = ['breakfast', 'lunch', 'dinner'];
const AVOIDS: PlanAvoid[] = ['beef', 'pork', 'chicken', 'lamb', 'seafood', 'spicy'];
type PickTab = 'dish' | 'set' | 'mine';

export default function PlanScreen() {
  const { weekPlan, setPlanSlot, clearPlanSlot, setPlanPrefs, replacePlanSlots } = useKitchen();
  const { recipes } = useRecipes();
  const { customFoods } = usePersonalFoods();
  const unit = useProfile().profile.energyUnit;
  const foods = useFoodRepository();
  const { t, language } = useI18n();
  const copy = language === 'en' ? {
    filled: '{filled} / 21 meals planned · tap a cell to change',
    people: 'How many people',
    fillLunchDinner: 'Fill empty lunches and dinners',
    planLunchDinner: 'Plan lunches and dinners',
    clearPlan: 'Clear and start again',
    longPress: 'Long-press a cell to clear',
    pickTitle: '{day} {meal}',
    clear: 'Clear',
    dishTab: 'Dishes',
    setTab: 'Meal sets',
    mineTab: 'My recipes',
    filter: 'Filter dish names',
    mineEmpty: 'Create a recipe or save a meal from the diary, and it will show up here.',
    shopping: 'Shopping list',
    peopleServes: ' · {people} people',
    share: 'Share',
    shoppingEmpty: 'Plan a few meals and the ingredients appear here, grouped by supermarket aisle.',
    findShop: 'Find a nearby supermarket on the map',
    avoidBeef: 'No beef', avoidPork: 'No pork', avoidChicken: 'No chicken', avoidLamb: 'No lamb', avoidSeafood: 'No seafood', avoidSpicy: 'No spicy food',
    shareTitle: 'Shiheng shopping list',
  } : {
    filled: '已排 {filled} / 21 餐 · 点格子换菜',
    people: '几个人吃',
    fillLunchDinner: '补满空着的午晚餐',
    planLunchDinner: '一键排好午晚餐',
    clearPlan: '清空重排',
    longPress: '长按格子清除',
    pickTitle: '周{day}{meal}吃什么',
    clear: '清除',
    dishTab: '单道菜',
    setTab: '套餐',
    mineTab: '我的菜谱',
    filter: '筛选菜名',
    mineEmpty: '在「菜谱」里新建或从日志存一餐，就会出现在这里。',
    shopping: '购物清单',
    peopleServes: ' · {people} 人份',
    share: '分享',
    shoppingEmpty: '排好几餐，需要买的食材会按超市分区出现在这里。',
    findShop: '地图找附近超市',
    avoidBeef: '不吃牛', avoidPork: '不吃猪', avoidChicken: '不吃鸡', avoidLamb: '不吃羊', avoidSeafood: '不吃海鲜', avoidSpicy: '不吃辣',
    shareTitle: '食衡购物清单',
  };
  const fill = (template: string, params: Record<string, string | number>) => template.replace(/\{(\w+)\}/g, (_, name: string) => String(params[name] ?? `{${name}}`));
  const mealLabel = (meal: MealType) => t(meal);
  const dayLabel = (day: typeof DAYS[number]) => language === 'en' ? day.en : `周${day.zh}`;
  const recipeName = (recipe: Recipe) => language === 'en' ? (recipe.nameEn || recipe.nameZh) : recipe.nameZh;
  const avoidLabel: Record<PlanAvoid, string> = {
    beef: copy.avoidBeef, pork: copy.avoidPork, chicken: copy.avoidChicken, lamb: copy.avoidLamb, seafood: copy.avoidSeafood, spicy: copy.avoidSpicy,
  };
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
  const needle = filter.trim().toLowerCase();

  const visibleDishes = dishes.filter((dish) => !dishAvoidTags(dish).some((tag) => avoid.includes(tag)) && (!needle || `${dish.nameZh} ${dish.nameEn} ${displayFoodName(dish, language)}`.toLowerCase().includes(needle)));
  const mine = allRecipes.filter((recipe) => recipe.id.startsWith('household-'));
  const sets = allRecipes.filter((recipe) => !recipe.id.startsWith('household-'));
  const slotName = (slot: { recipeId?: string; foodId?: string; label: string }) => {
    if (slot.foodId) {
      const food = foodIndex[slot.foodId] ?? dishes.find((dish) => dish.id === slot.foodId);
      if (food) return displayFoodName(food, language);
    }
    if (slot.recipeId) {
      const recipe = allRecipes.find((item) => item.id === slot.recipeId);
      if (recipe) return recipeName(recipe);
    }
    return slot.label;
  };
  const shoppingName = (item: { nameZh: string; nameEn: string }) => language === 'en' ? (item.nameEn || item.nameZh) : item.nameZh;
  const shareShopping = () => {
    const message = [
      copy.shareTitle,
      ...shopping.map((item) => {
        const name = item.nameEn || item.nameZh;
        return `- ${shoppingName(item)} ${Math.round(item.grams)}g\n  Woolworths: ${supermarketSearchLinks(name)[0].url}\n  Coles: ${supermarketSearchLinks(name)[1].url}\n  Aldi: ${supermarketSearchLinks(name)[2].url}`;
      }),
    ].join('\n');
    void Share.share({ message });
  };

  const choose = (slot: { recipeId?: string; foodId?: string; label: string }) => {
    if (!cell) return;
    setPlanSlot({ ...cell, ...slot });
    setCell(null);
  };
  const toggleAvoid = (tag: PlanAvoid) => setPlanPrefs({ avoid: avoid.includes(tag) ? avoid.filter((item) => item !== tag) : [...avoid, tag] });

  return <Screen>
    <View style={styles.head}>
      <Title style={styles.title}>{t('stackPlan')}</Title>
      <Text style={styles.meta}>{fill(copy.filled, { filled })}</Text>
    </View>

    <Card style={styles.prefs}>
      <View style={styles.between}>
        <Text style={styles.label}>{copy.people}</Text>
        <View style={styles.stepper}>
          <Pressable onPress={() => setPlanPrefs({ people: Math.max(1, people - 1) })} style={styles.step}><Icon name="minus" color={colors.brand} size={16} /></Pressable>
          <Text style={styles.stepValue}>{people}</Text>
          <Pressable onPress={() => setPlanPrefs({ people: Math.min(12, people + 1) })} style={styles.step}><Icon name="plus" color={colors.brand} size={16} /></Pressable>
        </View>
      </View>
      <View style={styles.wrap}>{AVOIDS.map((tag) => <Pill key={tag} label={avoidLabel[tag]} active={avoid.includes(tag)} onPress={() => toggleAvoid(tag)} />)}</View>
      <View style={styles.wrap}>
        <Pill icon="shuffle" label={filled ? copy.fillLunchDinner : copy.planLunchDinner} tone={sourceColors.official} onPress={() => replacePlanSlots(autofillWeek(weekPlan, dishes, Date.now()))} />
        {filled ? <Pill icon="close" label={copy.clearPlan} onPress={() => replacePlanSlots([])} /> : null}
      </View>
    </Card>

    <View style={styles.grid}>
      <View style={styles.gridRow}>
        <View style={styles.dayCell} />
        {MEALS.map((meal) => <Text key={meal} style={styles.mealHead}>{mealLabel(meal)}</Text>)}
      </View>
      {DAYS.map((day) => <View key={day.id} style={styles.gridRow}>
        <Text style={styles.dayCell}>{dayLabel(day)}</Text>
        {MEALS.map((meal) => {
          const slot = slotAt(day.id, meal);
          const active = cell?.weekday === day.id && cell.meal === meal;
          const food = slot?.foodId ? foodIndex[slot.foodId] ?? dishes.find((dish) => dish.id === slot.foodId) : undefined;
          return <Pressable key={meal} onPress={() => setCell(active ? null : { weekday: day.id, meal })} onLongPress={() => slot && clearPlanSlot(day.id, meal)} style={[styles.slot, slot && styles.slotFilled, active && styles.slotActive]}>
            {slot ? <>
              {food ? <FoodThumb food={food} size={22} /> : <Icon name="book" color={colors.brand} size={16} />}
              <Text style={styles.slotText} numberOfLines={2}>{slotName(slot)}</Text>
            </> : <Icon name="plus" color={colors.inkMuted} size={16} />}
          </Pressable>;
        })}
      </View>)}
      <Text style={styles.hint}>{copy.longPress}</Text>
    </View>

    {cell ? <Card style={styles.picker}>
      <View style={styles.between}>
        <Text style={styles.label}>{fill(copy.pickTitle, { day: language === 'en' ? (DAYS.find((day) => day.id === cell.weekday)?.en ?? '') : (DAYS.find((day) => day.id === cell.weekday)?.zh ?? ''), meal: mealLabel(cell.meal) })}</Text>
        {slotAt(cell.weekday, cell.meal) ? <Pressable onPress={() => { clearPlanSlot(cell.weekday, cell.meal); setCell(null); }}><Text style={styles.link}>{copy.clear}</Text></Pressable> : null}
      </View>
      <View style={styles.tabs}>{([['dish', copy.dishTab], ['set', copy.setTab], ['mine', copy.mineTab]] as const).map(([id, label]) => (
        <Pressable key={id} onPress={() => setTab(id)} style={[styles.tab, tab === id && styles.tabActive]}><Text style={[styles.tabText, tab === id && styles.tabTextActive]}>{label}</Text></Pressable>
      ))}</View>
      {tab === 'dish' ? <>
        <TextInput value={filter} onChangeText={setFilter} placeholder={copy.filter} placeholderTextColor={colors.inkMuted} style={styles.input} />
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
          {visibleDishes.slice(0, 40).map((dish) => <DishChip key={dish.id} dish={dish} unit={unit} language={language} onPress={() => choose({ foodId: dish.id, label: dish.nameZh })} />)}
        </ScrollView>
      </> : null}
      {tab !== 'dish' ? (tab === 'set' ? sets : mine).map((recipe) => (
        <Pressable key={recipe.id} onPress={() => choose({ recipeId: recipe.id, label: recipe.nameZh })} style={styles.recipeRow}>
          <Text style={styles.recipeName}>{recipeName(recipe)}</Text>
          <Text style={styles.meta}>{formatEnergy(recipeEnergyPerServe(recipe, foodIndex), unit, 0, language)}</Text>
        </Pressable>
      )) : null}
      {tab === 'mine' && !mine.length ? <Text style={styles.meta}>{copy.mineEmpty}</Text> : null}
    </Card> : null}

    <View style={styles.between}>
      <Text style={styles.section}>{copy.shopping}{people > 1 ? fill(copy.peopleServes, { people }) : ''}</Text>
      {shopping.length ? <Pressable onPress={shareShopping}><Text style={styles.link}>{copy.share}</Text></Pressable> : null}
    </View>
    {shopping.length === 0 ? <Card><Text style={styles.meta}>{copy.shoppingEmpty}</Text></Card> : Object.entries(grouped).map(([aisle, items]) => (
      <Card key={aisle} style={styles.aisle}>
        <Text style={styles.aisleTitle}>{AISLE_LABELS[aisle as keyof typeof AISLE_LABELS][language]}</Text>
        {items.map((item) => <View key={item.key} style={styles.shopRow}>
          <Text style={styles.item}>{shoppingName(item)}</Text>
          <Text style={styles.grams}>{item.grams >= 1000 ? `${(item.grams / 1000).toFixed(1)} kg` : `${item.grams} g`}</Text>
        </View>)}
        <View style={styles.wrap}>{supermarketSearchLinks(items[0]?.nameEn || items[0]?.nameZh || '').map((store) => (
          <Pill key={store.id} icon="cart" label={store.label} onPress={() => { void Linking.openURL(store.url); }} />
        ))}</View>
      </Card>
    ))}
    {shopping.length ? <Pill icon="search" label={copy.findShop} onPress={() => { void Linking.openURL(googleMapsSearchUrl('supermarket')); }} /> : null}
  </Screen>;
}

function DishChip({ dish, unit, language, onPress }: { dish: Food; unit: 'kj' | 'kcal'; language: 'zh' | 'en'; onPress: () => void }) {
  return <Pressable onPress={onPress} style={({ pressed }) => [styles.dish, pressed && styles.pressed]}>
    <FoodThumb food={dish} size={52} />
    <Text style={styles.dishName} numberOfLines={1}>{displayFoodName(dish, language)}</Text>
    <Text style={styles.meta}>{formatEnergy(nutrientsForServing(dish).energyKcal, unit, 0, language)}</Text>
  </Pressable>;
}

const styles = chromeStyles(StyleSheet.create({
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
}));
