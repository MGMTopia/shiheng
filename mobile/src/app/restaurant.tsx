import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { FoodRow } from '@/components/food-row';
import { FoodThumb } from '@/components/food-thumb';
import { Icon } from '@/components/icons';
import { Card, Screen } from '@/components/ui';
import { MacroBar, Pill, Reveal } from '@/components/viz';
import { colors, radii, sourceColors, spacing } from '@/constants/theme';
import { useFoodRepository } from '@/data/food-repository-context';
import { CUISINES, RESTAURANT_SIZES, restaurantServings } from '@/data/restaurant';
import { applyOilLevel, displayFoodName, foodSupportsOilLevel, formatEnergy, nutrientsForServing } from '@/domain/nutrition';
import { usePersonalFoods, useProfile } from '@/store/nutrition-store';
import type { Food } from '@/types/nutrition';

export default function RestaurantScreen() {
  const { q, dateKey } = useLocalSearchParams<{ q?: string; dateKey?: string }>();
  const query = (Array.isArray(q) ? q[0] : q) ?? '';
  const date = Array.isArray(dateKey) ? dateKey[0] : dateKey;
  const { customFoods } = usePersonalFoods();
  const unit = useProfile().profile.energyUnit;
  const foods = useFoodRepository();
  const [cuisineId, setCuisineId] = useState(CUISINES[0].id);
  const [size, setSize] = useState<(typeof RESTAURANT_SIZES)[number]['id']>('normal');
  const cuisine = CUISINES.find((item) => item.id === cuisineId) ?? CUISINES[0];
  const factor = RESTAURANT_SIZES.find((item) => item.id === size)?.factor ?? 1;
  const index = useMemo(() => foods.getByIds(CUISINES.flatMap((item) => item.dishes.map((dish) => dish.foodId)), customFoods), [customFoods, foods]);
  const mine = customFoods.filter((food) => food.tags.includes('restaurant'));
  const shops = [...new Set(mine.map((food) => food.brand || '其他'))];
  const searchHits = useMemo(() => (query ? foods.search({ query, customFoods, source: 'all', limit: 6 }) : []), [customFoods, foods, query]);

  const open = (food: Food, servings: number) => router.push({
    pathname: '/food/[id]',
    params: { id: food.id, servings: String(Math.round(servings * factor * 4) / 4 || 0.25), restaurant: '1', ...(date ? { dateKey: date } : {}) },
  });

  return <Screen>
    <View style={styles.head}>
      <Text style={styles.title}>下馆子</Text>
      <Reveal label="怎么估的？">按餐馆常见份量估算；家常菜按「餐馆」油盐计（油脂约多 45%、盐约多 30%）。有店家公布的数据，就添加成你的餐馆菜，以后都用准确值。</Reveal>
    </View>

    <View style={styles.sizes}>{RESTAURANT_SIZES.map((item) => (
      <Pressable key={item.id} onPress={() => setSize(item.id)} style={[styles.size, size === item.id && styles.sizeActive]}>
        <Text style={[styles.sizeText, size === item.id && styles.sizeTextActive]}>{item.label}</Text>
      </Pressable>
    ))}</View>

    {query && searchHits.length ? <View style={styles.block}>
      <Text style={styles.section}>和「{query}」相近</Text>
      <Card style={styles.list}>{searchHits.map((food) => <FoodRow key={food.id} food={food} dense onPress={() => open(food, 1)} />)}</Card>
    </View> : null}

    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.cuisines}>
      {CUISINES.map((item) => {
        const active = item.id === cuisineId;
        return <Pressable key={item.id} onPress={() => setCuisineId(item.id)} style={[styles.cuisine, active && { borderColor: item.tint.fg, backgroundColor: item.tint.bg }]}>
          <View style={[styles.cuisineIcon, { backgroundColor: active ? colors.surface : item.tint.bg }]}><Icon name={item.icon} color={item.tint.fg} size={20} /></View>
          <Text style={[styles.cuisineText, active && { color: item.tint.fg }]}>{item.label}</Text>
        </Pressable>;
      })}
    </ScrollView>

    <View style={styles.grid}>
      {cuisine.dishes.map((dish) => {
        const food = index[dish.foodId];
        if (!food) return null;
        const servings = restaurantServings(dish, food.servingGrams);
        const base = nutrientsForServing(food, servings * factor);
        const nutrients = applyOilLevel(base, 'restaurant', foodSupportsOilLevel(food));
        return <Pressable key={`${dish.foodId}-${dish.label ?? ''}`} onPress={() => open(food, servings)} style={({ pressed }) => [styles.dish, pressed && styles.pressed]}>
          <FoodThumb food={food} size={56} />
          <Text style={styles.dishName} numberOfLines={1}>{dish.label ?? displayFoodName(food)}</Text>
          <Text style={styles.dishEnergy}>{formatEnergy(nutrients.energyKcal, unit)}</Text>
          <Text style={styles.dishMeta}>约 {Math.round(dish.grams * factor)} g</Text>
          <MacroBar nutrients={nutrients} height={4} style={styles.dishBar} />
        </Pressable>;
      })}
    </View>

    <View style={styles.block}>
      <View style={styles.between}>
        <Text style={styles.section}>我的餐馆菜</Text>
        <Pill icon="plus" label="添加" tone={sourceColors.restaurant} onPress={() => router.push({ pathname: '/custom-food', params: { restaurant: '1' } })} />
      </View>
      {mine.length ? shops.map((shop) => <Card key={shop} style={styles.list}>
        <View style={styles.shopHead}>
          <Text style={styles.shop}>{shop}</Text>
          <Pressable onPress={() => router.push({ pathname: '/custom-food', params: { restaurant: '1', shop: shop === '其他' ? '' : shop } })} hitSlop={8}><Text style={styles.link}>+ 这家再加一道</Text></Pressable>
        </View>
        {mine.filter((food) => (food.brand || '其他') === shop).map((food) => <FoodRow key={food.id} food={food} dense onPress={() => open(food, 1)} />)}
      </Card>) : <Card><Text style={styles.empty}>常去的店有菜单热量（连锁店、外卖平台常见），加进来以后就是准确数据。</Text></Card>}
    </View>
  </Screen>;
}

const styles = StyleSheet.create({
  head: { gap: spacing.xs },
  title: { color: colors.ink, fontSize: 26, fontWeight: '800', letterSpacing: -0.6 },
  sizes: { flexDirection: 'row', backgroundColor: colors.surface, borderRadius: radii.pill, padding: 4 },
  size: { flex: 1, paddingVertical: 9, borderRadius: radii.pill, alignItems: 'center' },
  sizeActive: { backgroundColor: colors.brand },
  sizeText: { color: colors.inkMuted, fontSize: 14, fontWeight: '700' },
  sizeTextActive: { color: colors.white },
  cuisines: { gap: spacing.sm, paddingRight: spacing.lg },
  cuisine: { width: 92, alignItems: 'center', gap: 6, paddingVertical: spacing.md, borderRadius: radii.md, backgroundColor: colors.surface, borderWidth: 1.5, borderColor: 'transparent' },
  cuisineIcon: { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  cuisineText: { color: colors.ink, fontSize: 12, fontWeight: '800' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  dish: { width: '48.5%', flexGrow: 1, backgroundColor: colors.surface, borderRadius: radii.md, padding: spacing.md, gap: 4 },
  dishName: { color: colors.ink, fontSize: 15, fontWeight: '800', marginTop: 4 },
  dishEnergy: { color: colors.brandDark, fontSize: 14, fontWeight: '800' },
  dishMeta: { color: colors.inkMuted, fontSize: 11 },
  dishBar: { marginTop: 4 },
  pressed: { opacity: 0.75, transform: [{ scale: 0.98 }] },
  block: { gap: spacing.sm },
  between: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  section: { color: colors.ink, fontSize: 17, fontWeight: '800' },
  list: { paddingVertical: spacing.xs },
  shopHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingTop: spacing.sm },
  shop: { color: colors.ink, fontSize: 15, fontWeight: '800' },
  link: { color: colors.brand, fontSize: 13, fontWeight: '700' },
  empty: { color: colors.inkMuted, fontSize: 13, lineHeight: 20 },
});
