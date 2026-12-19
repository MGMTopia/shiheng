import * as Linking from 'expo-linking';
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, Share, StyleSheet, Text, View } from 'react-native';
import { googleMapsSearchUrl, shoppingListShareText, supermarketSearchLinks } from '@/domain/external-links';
import { Card, Chip, Screen, SecondaryButton, SectionTitle } from '@/components/ui';
import { colors, spacing } from '@/constants/theme';
import { useFoodRepository } from '@/data/food-repository-context';
import { mergedRecipes } from '@/data/recipes';
import { AISLE_LABELS, buildShoppingList } from '@/domain/shopping';
import { mealLabels } from '@/domain/nutrition';
import { useKitchen, usePersonalFoods, useProfile, useRecipes } from '@/store/nutrition-store';
import type { MealType, Weekday } from '@/types/nutrition';

const DAYS: { id: Weekday; zh: string; en: string }[] = [
  { id: 1, zh: '一', en: 'Mon' }, { id: 2, zh: '二', en: 'Tue' }, { id: 3, zh: '三', en: 'Wed' },
  { id: 4, zh: '四', en: 'Thu' }, { id: 5, zh: '五', en: 'Fri' }, { id: 6, zh: '六', en: 'Sat' }, { id: 0, zh: '日', en: 'Sun' },
];
const MEALS: MealType[] = ['breakfast', 'lunch', 'dinner'];

export default function PlanScreen() {
  const { weekPlan, setPlanSlot, clearPlanSlot } = useKitchen();
  const { recipes } = useRecipes();
  const { customFoods } = usePersonalFoods();
  const profileLanguage = useProfile().profile.language;
  const foods = useFoodRepository();
  const allRecipes = mergedRecipes(recipes);
  const [weekday, setWeekday] = useState<Weekday>(1);
  const [meal, setMeal] = useState<MealType>('dinner');
  const foodIndex = useMemo(() => foods.getByIds([
    ...allRecipes.flatMap((recipe) => recipe.items.map((item) => item.foodId)),
    ...weekPlan.slots.flatMap((slot) => slot.foodId ? [slot.foodId] : []),
  ], customFoods), [allRecipes, customFoods, foods, weekPlan.slots]);
  const shopping = buildShoppingList(weekPlan, allRecipes, foodIndex, (id) => foodIndex[id] ?? foods.getById(id, customFoods));
  const grouped = shopping.reduce<Record<string, typeof shopping>>((map, item) => {
    (map[item.aisle] ??= []).push(item);
    return map;
  }, {});
  const current = weekPlan.slots.find((slot) => slot.weekday === weekday && slot.meal === meal);
  const lang = profileLanguage;

  return <Screen>
    <View>
      <Text style={styles.title}>{lang === 'en' ? 'Week plan' : '本周菜单'}</Text>
      <Text style={styles.subtitle}>{lang === 'en' ? 'Pick a recipe for each meal. The shopping list groups ingredients by supermarket aisle.' : '给每餐选一个菜谱，购物清单会按超市分区汇总食材。'}</Text>
    </View>
    <View style={styles.chips}>{DAYS.map((day) => <Chip key={day.id} label={lang === 'en' ? day.en : `周${day.zh}`} active={weekday === day.id} onPress={() => setWeekday(day.id)} />)}</View>
    <View style={styles.chips}>{MEALS.map((item) => <Chip key={item} label={mealLabels[item]} active={meal === item} onPress={() => setMeal(item)} />)}</View>
    {current ? <Card><Text style={styles.current}>{current.label}</Text><Pressable onPress={() => clearPlanSlot(weekday, meal)}><Text style={styles.link}>{lang === 'en' ? 'Clear this meal' : '清除这一餐'}</Text></Pressable></Card> : null}
    <SectionTitle>{lang === 'en' ? 'Choose a recipe' : '选择菜谱'}</SectionTitle>
    {allRecipes.map((recipe) => (
      <Pressable key={recipe.id} onPress={() => setPlanSlot({ weekday, meal, recipeId: recipe.id, label: recipe.nameZh })} style={styles.recipe}>
        <Text style={styles.recipeName}>{lang === 'en' ? recipe.nameEn : recipe.nameZh}</Text>
      </Pressable>
    ))}
    <SectionTitle>{lang === 'en' ? 'Shopping list' : '购物清单'}</SectionTitle>
    {shopping.length === 0 ? <Card><Text style={styles.subtitle}>{lang === 'en' ? 'Add meals to build a list.' : '先排几餐，清单会自动出现。'}</Text></Card> : Object.entries(grouped).map(([aisle, items]) => (
      <Card key={aisle} style={styles.gap}>
        <Text style={styles.aisle}>{lang === 'en' ? AISLE_LABELS[aisle as keyof typeof AISLE_LABELS].en : AISLE_LABELS[aisle as keyof typeof AISLE_LABELS].zh}</Text>
        {items.map((item) => <View key={item.key} style={styles.shopRow}>
          <Text style={styles.item}>{lang === 'en' ? item.nameEn : item.nameZh} · {Math.round(item.grams)} g</Text>
          {supermarketSearchLinks(item.nameEn || item.nameZh).map((store) => (
            <Pressable key={store.id} onPress={() => { void Linking.openURL(store.url); }}><Text style={styles.link}>{store.label}</Text></Pressable>
          ))}
        </View>)}
      </Card>
    ))}
    {shopping.length ? <>
      <SecondaryButton label={lang === 'en' ? 'Share shopping list' : '分享购物清单'} onPress={() => { void Share.share({ message: shoppingListShareText(shopping) }); }} />
      <SecondaryButton label={lang === 'en' ? 'Find a nearby supermarket' : '用地图找附近超市'} onPress={() => { void Linking.openURL(googleMapsSearchUrl('supermarket')); }} />
      <SecondaryButton label={lang === 'en' ? 'Open nearby shops' : '打开附近页'} onPress={() => router.push('/nearby')} />
    </> : null}
  </Screen>;
}

const styles = StyleSheet.create({
  title: { color: colors.ink, fontSize: 28, fontWeight: '800' },
  subtitle: { color: colors.inkMuted, fontSize: 13, marginTop: 5, lineHeight: 19 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  current: { color: colors.ink, fontSize: 16, fontWeight: '800' },
  link: { color: colors.brand, fontSize: 13, fontWeight: '700', marginTop: 8 },
  recipe: { backgroundColor: colors.surface, borderRadius: 16, padding: spacing.lg },
  recipeName: { color: colors.ink, fontSize: 16, fontWeight: '700' },
  gap: { gap: 6 },
  aisle: { color: colors.brandDark, fontSize: 14, fontWeight: '800' },
  item: { color: colors.ink, fontSize: 14, flex: 1 },
  shopRow: { flexDirection: 'row', alignItems: 'center', gap: 10, flexWrap: 'wrap' },
});
