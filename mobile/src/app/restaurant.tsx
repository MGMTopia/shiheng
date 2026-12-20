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
import { CHAINS, chainById, chainDishName, chainFoods } from '@/data/chain-foods';
import { CUISINES, RESTAURANT_SIZES, restaurantServings } from '@/data/restaurant';
import { chainIdForPlace, cuisineIdForPlace, formatDistance, rankPlaces, type Place } from '@/domain/places';
import { findNearbyPlaces, setCurrentPlace, type PlaceRef } from '@/services/nearby-places';
import { applyOilLevel, displayFoodName, foodSupportsOilLevel, formatEnergy, nutrientsForServing } from '@/domain/nutrition';
import { useKitchen, usePersonalFoods, useProfile } from '@/store/nutrition-store';
import type { Food } from '@/types/nutrition';

export default function RestaurantScreen() {
  const { q, dateKey } = useLocalSearchParams<{ q?: string; dateKey?: string }>();
  const query = (Array.isArray(q) ? q[0] : q) ?? '';
  const date = Array.isArray(dateKey) ? dateKey[0] : dateKey;
  const { customFoods } = usePersonalFoods();
  const unit = useProfile().profile.energyUnit;
  const foods = useFoodRepository();
  const { placeVisits } = useKitchen();
  const [cuisineId, setCuisineId] = useState(CUISINES[0].id);
  const [nearby, setNearby] = useState<{ state: 'idle' | 'loading' | 'denied' | 'no-location' | 'network' | 'ok'; places: Place[] }>({ state: 'idle', places: [] });
  const [showAll, setShowAll] = useState(false);
  const [place, setPlace] = useState<PlaceRef | null>(null);
  const [chainView, setChainView] = useState<string | undefined>();
  const chain = chainById(place?.chainId ?? chainView);
  const visit = place ? placeVisits.find((item) => item.placeId === place.placeId) : undefined;
  const ranked = rankPlaces(nearby.places, placeVisits);
  const visitFoods = useMemo(() => foods.getByIds(visit?.foods.map((item) => item.foodId) ?? [], customFoods), [customFoods, foods, visit]);

  const lookNearby = async () => {
    setNearby({ state: 'loading', places: [] });
    const result = await findNearbyPlaces();
    setNearby(result.ok ? { state: 'ok', places: result.places } : { state: result.reason, places: [] });
  };
  const choosePlace = (next: PlaceRef | null) => {
    setPlace(next);
    setCurrentPlace(next);
    setChainView(undefined);
    if (next?.cuisineId) setCuisineId(next.cuisineId);
  };
  const fromPlace = (item: Place): PlaceRef => ({ placeId: item.id, name: item.nameZh || item.name, chainId: chainIdForPlace(item), cuisineId: cuisineIdForPlace(item) });
  const [size, setSize] = useState<(typeof RESTAURANT_SIZES)[number]['id']>('normal');
  const cuisine = CUISINES.find((item) => item.id === cuisineId) ?? CUISINES[0];
  const factor = RESTAURANT_SIZES.find((item) => item.id === size)?.factor ?? 1;
  const index = useMemo(() => foods.getByIds(CUISINES.flatMap((item) => item.dishes.map((dish) => dish.foodId)), customFoods), [customFoods, foods]);
  const mine = customFoods.filter((food) => food.tags.includes('restaurant'));
  const shops = [...new Set(mine.map((food) => food.brand || '其他'))];
  const searchHits = useMemo(() => (query ? foods.search({ query, customFoods, source: 'all', limit: 6 }) : []), [customFoods, foods, query]);

  const open = (food: Food, servings: number, estimate = true) => router.push({
    pathname: '/food/[id]',
    params: {
      id: food.id,
      servings: String(estimate ? Math.round(servings * factor * 4) / 4 || 0.25 : servings),
      ...(estimate ? { restaurant: '1' } : {}),
      ...(place ? { place: '1' } : {}),
      ...(date ? { dateKey: date } : {}),
    },
  });
  const chainMenu = chain ? chainFoods.filter((food) => food.tags.includes(chain.id)) : [];
  const nearbyMessage: Record<string, string> = {
    loading: '正在从地图找附近的店，人多时要等半分钟左右…',
    denied: '没有位置权限。可以在系统设置里允许，或直接选下面的菜系。',
    'no-location': '暂时拿不到位置，稍后再试，或直接选下面的菜系。',
    network: '地图数据暂时连不上，稍后再试。',
  };

  return <Screen>
    <View style={styles.head}>
      <Text style={styles.title}>下馆子</Text>
      <Reveal label="怎么估的？">按餐馆常见份量估算；家常菜按「餐馆」油盐计（油脂约多 45%、盐约多 30%）。有店家公布的数据，就添加成你的餐馆菜，以后都用准确值。</Reveal>
    </View>

    {place ? <Card style={styles.placeCard}>
      <View style={[styles.placeIcon, { backgroundColor: chain ? sourceColors.packaged.bg : sourceColors.restaurant.bg }]}>
        <Icon name={chain ? chain.icon : 'store'} color={chain ? sourceColors.packaged.fg : sourceColors.restaurant.fg} size={20} />
      </View>
      <View style={styles.flex}>
        <Text style={styles.placeName} numberOfLines={1}>{place.name}</Text>
        <Text style={styles.dishMeta}>{chain ? `${chain.labelZh} · 官方营养表` : `按${CUISINES.find((item) => item.id === cuisineId)?.label ?? '餐馆'}估算`}{visit ? ` · 来过 ${visit.count} 次` : ''}</Text>
      </View>
      <Pressable onPress={() => choosePlace(null)} hitSlop={10}><Icon name="close" color={colors.inkMuted} size={20} /></Pressable>
    </Card> : <View style={styles.block}>
      <View style={styles.between}>
        <Text style={styles.section}>附近的店</Text>
        {nearby.state === 'ok' ? <Pressable onPress={lookNearby} hitSlop={8}><Text style={styles.link}>刷新</Text></Pressable> : null}
      </View>
      {nearby.state === 'idle' ? <Pressable onPress={lookNearby} style={({ pressed }) => [styles.locate, pressed && styles.pressed]}>
        <View style={styles.locateIcon}><Icon name="pin" color={colors.brand} size={22} /></View>
        <View style={styles.flex}>
          <Text style={styles.placeName}>看看附近有什么店</Text>
          <Text style={styles.dishMeta}>只用大致位置（约 1 km），不保存</Text>
        </View>
        <Icon name="chevronRight" color={colors.inkMuted} size={18} />
      </Pressable> : null}
      {nearby.state !== 'idle' && nearby.state !== 'ok' ? <Card style={styles.notice}>
        <Text style={styles.empty}>{nearbyMessage[nearby.state]}</Text>
        {nearby.state !== 'loading' ? <Pill icon="pin" label="再试一次" onPress={lookNearby} /> : null}
      </Card> : null}
      {nearby.state === 'ok' && !ranked.length ? <Card><Text style={styles.empty}>附近 1 km 内地图上没有标注的餐馆。直接选下面的菜系估算。</Text></Card> : null}
      {ranked.length ? <Card style={styles.list}>
        {(showAll ? ranked : ranked.slice(0, 6)).map((item) => {
          const ref = fromPlace(item);
          const itemChain = chainById(ref.chainId);
          const cuisine = CUISINES.find((entry) => entry.id === ref.cuisineId);
          return <Pressable key={item.id} onPress={() => choosePlace(ref)} style={({ pressed }) => [styles.placeRow, pressed && styles.pressed]}>
            <View style={[styles.placeIcon, { backgroundColor: itemChain ? sourceColors.packaged.bg : cuisine?.tint.bg ?? colors.surfaceMuted }]}>
              <Icon name={itemChain ? itemChain.icon : cuisine?.icon ?? 'store'} color={itemChain ? sourceColors.packaged.fg : cuisine?.tint.fg ?? colors.inkMuted} size={18} />
            </View>
            <View style={styles.flex}>
              <Text style={styles.rowName} numberOfLines={1}>{ref.name}</Text>
              <Text style={styles.dishMeta} numberOfLines={1}>{formatDistance(item.distanceM)} · {itemChain ? '官方菜单' : cuisine?.label ?? '选菜系估算'}</Text>
            </View>
            {item.visit ? <Pill label={`来过 ${item.visit.count} 次`} tone={sourceColors.official} /> : null}
          </Pressable>;
        })}
        {ranked.length > 6 && !showAll ? <Pressable onPress={() => setShowAll(true)} style={styles.more}><Text style={styles.link}>再看 {ranked.length - 6} 家</Text></Pressable> : null}
      </Card> : null}
      {nearby.state !== 'ok' && placeVisits.length ? <>
        <Text style={styles.sub}>去过的店</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.cuisines}>
          {placeVisits.slice(0, 10).map((item) => <Pill key={item.placeId} icon="store" label={`${item.name} · ${item.count} 次`} onPress={() => choosePlace({ placeId: item.placeId, name: item.name, cuisineId: item.cuisineId, chainId: item.chainId })} />)}
        </ScrollView>
      </> : null}
    </View>}

    {visit && visitFoods ? <View style={styles.block}>
      <Text style={styles.section}>上次在这家点的</Text>
      <Card style={styles.list}>{[...visit.foods].sort((a, b) => b.count - a.count).slice(0, 5).map((item) => {
        const food = visitFoods[item.foodId];
        return food ? <FoodRow key={item.foodId} food={food} dense onPress={() => open(food, item.servings, false)} /> : null;
      })}</Card>
    </View> : null}

    {!place ? <View style={styles.block}>
      <Text style={styles.section}>连锁店官方菜单</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.cuisines}>
        {CHAINS.map((item) => {
          const active = chainView === item.id;
          return <Pressable key={item.id} onPress={() => setChainView(active ? undefined : item.id)} style={[styles.cuisine, active && { borderColor: sourceColors.packaged.fg, backgroundColor: sourceColors.packaged.bg }]}>
            <View style={[styles.cuisineIcon, { backgroundColor: active ? colors.surface : sourceColors.packaged.bg }]}><Icon name={item.icon} color={sourceColors.packaged.fg} size={20} /></View>
            <Text style={[styles.cuisineText, active && { color: sourceColors.packaged.fg }]} numberOfLines={1}>{item.labelZh}</Text>
          </Pressable>;
        })}
      </ScrollView>
    </View> : null}

    {chain ? <View style={styles.block}>
      <View style={styles.between}>
        <Text style={styles.section}>{chain.labelZh}菜单</Text>
        <Text style={styles.dishMeta}>官方数据 · {chain.sourceDate}</Text>
      </View>
      <View style={styles.grid}>
        {chainMenu.map((food) => {
          const nutrients = nutrientsForServing(food);
          return <Pressable key={food.id} onPress={() => open(food, 1, false)} style={({ pressed }) => [styles.dish, pressed && styles.pressed]}>
            <Text style={styles.dishName} numberOfLines={2}>{chainDishName(chain, food.nameZh)}</Text>
            <Text style={styles.dishMeta} numberOfLines={1}>{food.nameEn}</Text>
            <Text style={styles.dishEnergy}>{formatEnergy(nutrients.energyKcal, unit)}</Text>
            <MacroBar nutrients={nutrients} height={4} style={styles.dishBar} />
          </Pressable>;
        })}
      </View>
    </View> : <>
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

    </>}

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
  flex: { flex: 1, minWidth: 0, gap: 2 },
  placeCard: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  placeIcon: { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  placeName: { color: colors.ink, fontSize: 16, fontWeight: '800' },
  placeRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: spacing.sm },
  rowName: { color: colors.ink, fontSize: 15, fontWeight: '700' },
  locate: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, backgroundColor: colors.surface, borderRadius: radii.md, padding: spacing.md },
  locateIcon: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.brandSoft, alignItems: 'center', justifyContent: 'center' },
  notice: { gap: spacing.sm, alignItems: 'flex-start' },
  more: { paddingVertical: spacing.sm, alignItems: 'center' },
  sub: { color: colors.inkMuted, fontSize: 13, fontWeight: '700' },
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
