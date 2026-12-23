import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { FoodRow } from '@/components/food-row';
import { FoodThumb } from '@/components/food-thumb';
import { Icon } from '@/components/icons';
import { Card, Screen, Segmented, Title } from '@/components/ui';
import { MacroBar, Pill, Reveal } from '@/components/viz';
import { colors, fonts, overview, radii, sourceColors, spacing } from '@/constants/theme';
import { useFoodRepository } from '@/data/food-repository-context';
import { CHAINS, chainById, chainDishName, chainFoods } from '@/data/chain-foods';
import { CUISINES, RESTAURANT_SIZES, restaurantServings } from '@/data/restaurant';
import { chainIdForPlace, cuisineIdForPlace, formatDistance, rankPlaces, type Place } from '@/domain/places';
import { findNearbyPlaces, setCurrentPlace, type PlaceRef } from '@/services/nearby-places';
import { applyOilLevel, displayFoodName, foodSupportsOilLevel, formatEnergy, nutrientsForServing } from '@/domain/nutrition';
import { useI18n } from '@/i18n/use-i18n';
import { useKitchen, usePersonalFoods, useProfile } from '@/store/nutrition-store';
import type { Food } from '@/types/nutrition';
import { chromeStyles } from '@/components/chrome';

const CUISINE_EN: Record<string, string> = {
  cantonese: 'Cantonese cafe', sichuan: 'Sichuan and Hunan home-style', noodles: 'Noodle shops', dumplings: 'Dumplings and breakfast',
  japanese: 'Japanese', 'korean-sea': 'Korean and Southeast Asian', fastfood: 'Western fast food', cafe: 'Cafe meals',
};
const DISH_LABEL_EN: Record<string, string> = {
  '烧卖（4 个）': 'Siu mai (4)', '春卷（2 条）': 'Spring rolls (2)', '米饭（一碗）': 'Rice (1 bowl)', '日式拉面': 'Japanese ramen',
  '叻沙': 'Laksa', '水饺（15 个）': 'Boiled dumplings (15)', '小笼包（6 个）': 'Xiaolongbao (6)', '三文鱼握寿司（4 贯）': 'Salmon nigiri (4)',
  '稻荷寿司（4 个）': 'Inari sushi (4)', '拉面': 'Ramen', '天妇罗拼盘': 'Tempura platter', '三文鱼饭': 'Salmon rice bowl',
  '石锅拌饭': 'Bibimbap', '炸鸡': 'Fried chicken', '泰式炒河粉': 'Pad Thai', '冬阴功汤': 'Tom yum soup', '椰奶咖喱鸡': 'Coconut chicken curry',
  '汉堡': 'Burger', '中薯条': 'Medium fries', '炸鸡块': 'Chicken nuggets', '披萨（4 片）': 'Pizza (4 slices)', '烤肉卷饼': 'Kebab wrap',
  '炸鱼': 'Fried fish', '牛油果吐司': 'Avocado toast',
};
const SIZE_EN: Record<string, string> = { small: 'Small', normal: 'Regular', large: 'Large' };

export default function RestaurantScreen() {
  const { q, dateKey } = useLocalSearchParams<{ q?: string; dateKey?: string }>();
  const query = (Array.isArray(q) ? q[0] : q) ?? '';
  const date = Array.isArray(dateKey) ? dateKey[0] : dateKey;
  const { customFoods } = usePersonalFoods();
  const { profile } = useProfile();
  const unit = profile.energyUnit;
  const foods = useFoodRepository();
  const { placeVisits } = useKitchen();
  const { language } = useI18n();
  const copy = language === 'en' ? {
    title: 'Eat out',
    how: 'How is this estimated?',
    howBody: 'Restaurant serves use typical plate sizes. Home-style dishes use restaurant oil and salt (about 45% more fat and 30% more salt). If a shop publishes numbers, add them as your restaurant dishes and those values are used from then on.',
    nearby: 'Nearby places',
    refresh: 'Refresh',
    look: 'See what’s nearby',
    lookHint: 'Uses approximate location only (about 1 km) and does not save it',
    manualMap: 'Find restaurants by suburb',
    retry: 'Try again',
    none: 'No restaurants are marked within about 1 km. Pick a cuisine below to estimate.',
    officialMenu: 'Official menu',
    pickCuisine: 'Pick a cuisine to estimate',
    visited: 'Been {count} times',
    more: 'See {count} more',
    been: 'Places you’ve been',
    visitCount: '{name} · {count} times',
    lastOrder: 'Last order here',
    chains: 'Chain official menus',
    chainMenu: '{name} menu',
    officialData: 'Official data · {date}',
    similar: 'Close to “{query}”',
    grams: 'About {grams} g',
    mine: 'My restaurant dishes',
    add: 'Add',
    addAnother: '+ Add another dish here',
    other: 'Other',
    mineEmpty: 'Regular shops often publish menu energy (chains and delivery apps). Add them here and the numbers stay accurate.',
    chainOfficial: '{name} · official nutrition table',
    cuisineEstimate: 'Estimated as {cuisine}',
    restaurant: 'restaurant',
    loading: 'Looking up nearby places. You can search by suburb while the map loads.',
    denied: 'No location permission. Allow it in system settings, or pick a cuisine below.',
    noLocation: 'Location is unavailable right now. Try later, or pick a cuisine below.',
    network: 'The map service did not respond. Search by suburb or pick a cuisine below.',
  } : {
    title: '下馆子',
    how: '怎么估的？',
    howBody: '按餐馆常见份量估算；家常菜按「餐馆」油盐计（油脂约多 45%、盐约多 30%）。有店家公布的数据，就添加成你的餐馆菜，以后都用准确值。',
    nearby: '附近的店',
    refresh: '刷新',
    look: '看看附近有什么店',
    lookHint: '只用大致位置（约 1 km），不保存',
    manualMap: '按郊区在地图找餐馆',
    retry: '再试一次',
    none: '附近 1 km 内地图上没有标注的餐馆。直接选下面的菜系估算。',
    officialMenu: '官方菜单',
    pickCuisine: '选菜系估算',
    visited: '来过 {count} 次',
    more: '再看 {count} 家',
    been: '去过的店',
    visitCount: '{name} · {count} 次',
    lastOrder: '上次在这家点的',
    chains: '连锁店官方菜单',
    chainMenu: '{name}菜单',
    officialData: '官方数据 · {date}',
    similar: '和「{query}」相近',
    grams: '约 {grams} g',
    mine: '我的餐馆菜',
    add: '添加',
    addAnother: '+ 这家再加一道',
    other: '其他',
    mineEmpty: '常去的店有菜单热量（连锁店、外卖平台常见），加进来以后就是准确数据。',
    chainOfficial: '{name} · 官方营养表',
    cuisineEstimate: '按{cuisine}估算',
    restaurant: '餐馆',
    loading: '正在找附近的店。等候时也可按郊区搜索。',
    denied: '没有位置权限。可以在系统设置里允许，或直接选下面的菜系。',
    noLocation: '暂时拿不到位置，稍后再试，或直接选下面的菜系。',
    network: '地图服务暂时无响应，可按郊区搜索，或选下面的菜系。',
  };
  const fill = (template: string, params: Record<string, string | number>) => template.replace(/\{(\w+)\}/g, (_, name: string) => String(params[name] ?? `{${name}}`));
  const cuisineLabel = (id: string, fallback: string) => language === 'en' ? (CUISINE_EN[id] ?? fallback) : fallback;
  const dishLabel = (label: string | undefined, food: Food) => {
    if (!label) return displayFoodName(food, language);
    return language === 'en' ? (DISH_LABEL_EN[label] ?? displayFoodName(food, language)) : label;
  };
  const chainLabel = (chain: { labelZh: string; labelEn: string }) => language === 'en' ? chain.labelEn : chain.labelZh;
  const sourceDate = (value: string) => language === 'en' ? value.replace('官网产品页', 'official product pages') : value;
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
  const en = language === 'en';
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
    loading: copy.loading,
    denied: copy.denied,
    'no-location': copy.noLocation,
    network: copy.network,
  };

  return <Screen>
    <View style={styles.head}>
      <Title style={styles.title}>{copy.title}</Title>
      <Reveal label={copy.how}>{copy.howBody}</Reveal>
    </View>

    {place ? <Card style={styles.placeCard}>
      <View style={[styles.placeIcon, { backgroundColor: chain ? sourceColors.packaged.bg : sourceColors.restaurant.bg }]}>
        <Icon name={chain ? chain.icon : 'store'} color={chain ? sourceColors.packaged.fg : sourceColors.restaurant.fg} size={20} />
      </View>
      <View style={styles.flex}>
        <Text style={styles.placeName} numberOfLines={1}>{place.name}</Text>
        <Text style={styles.dishMeta}>{chain ? fill(copy.chainOfficial, { name: chainLabel(chain) }) : fill(copy.cuisineEstimate, { cuisine: cuisineLabel(cuisineId, CUISINES.find((item) => item.id === cuisineId)?.label ?? copy.restaurant) })}{visit ? ` · ${fill(copy.visited, { count: visit.count })}` : ''}</Text>
      </View>
      <Pressable onPress={() => choosePlace(null)} hitSlop={10}><Icon name="close" color={colors.inkMuted} size={20} /></Pressable>
    </Card> : <View style={styles.block}>
      <View style={styles.between}>
        <Text style={[styles.section, en && styles.sectionEn]}>{copy.nearby}</Text>
        {nearby.state === 'ok' ? <Pressable onPress={lookNearby} hitSlop={8}><Text style={styles.link}>{copy.refresh}</Text></Pressable> : null}
      </View>
      {nearby.state === 'idle' ? <Pressable onPress={lookNearby} style={({ pressed }) => [styles.locate, pressed && styles.pressed]}>
        <View style={styles.locateIcon}><Icon name="pin" color={colors.brand} size={22} /></View>
        <View style={styles.flex}>
          <Text style={styles.placeName}>{copy.look}</Text>
          <Text style={styles.dishMeta}>{copy.lookHint}</Text>
        </View>
        <Icon name="chevronRight" color={colors.inkMuted} size={18} />
      </Pressable> : null}
      <Pill icon="search" label={copy.manualMap} onPress={() => router.push({ pathname: '/nearby', params: { dateKey: date } })} />
      {nearby.state !== 'idle' && nearby.state !== 'ok' ? <Card style={styles.notice}>
        <Text style={styles.empty}>{nearbyMessage[nearby.state]}</Text>
        {nearby.state !== 'loading' ? <Pill icon="pin" label={copy.retry} onPress={lookNearby} /> : null}
      </Card> : null}
      {nearby.state === 'ok' && !ranked.length ? <Card><Text style={styles.empty}>{copy.none}</Text></Card> : null}
      {ranked.length ? <Card style={styles.list}>
        {(showAll ? ranked : ranked.slice(0, 6)).map((item) => {
          const ref = fromPlace(item);
          const itemChain = chainById(ref.chainId);
          const cuisineItem = CUISINES.find((entry) => entry.id === ref.cuisineId);
          return <Pressable key={item.id} onPress={() => choosePlace(ref)} style={({ pressed }) => [styles.placeRow, pressed && styles.pressed]}>
            <View style={[styles.placeIcon, { backgroundColor: itemChain ? sourceColors.packaged.bg : cuisineItem?.tint.bg ?? colors.surfaceMuted }]}>
              <Icon name={itemChain ? itemChain.icon : cuisineItem?.icon ?? 'store'} color={itemChain ? sourceColors.packaged.fg : cuisineItem?.tint.fg ?? colors.inkMuted} size={18} />
            </View>
            <View style={styles.flex}>
              <Text style={styles.rowName} numberOfLines={1}>{ref.name}</Text>
              <Text style={styles.dishMeta} numberOfLines={1}>{formatDistance(item.distanceM)} · {itemChain ? copy.officialMenu : cuisineItem ? cuisineLabel(cuisineItem.id, cuisineItem.label) : copy.pickCuisine}</Text>
            </View>
            {item.visit ? <Pill label={fill(copy.visited, { count: item.visit.count })} tone={sourceColors.official} /> : null}
          </Pressable>;
        })}
        {ranked.length > 6 && !showAll ? <Pressable onPress={() => setShowAll(true)} style={styles.more}><Text style={styles.link}>{fill(copy.more, { count: ranked.length - 6 })}</Text></Pressable> : null}
      </Card> : null}
      {nearby.state !== 'ok' && placeVisits.length ? <>
        <Text style={styles.sub}>{copy.been}</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.cuisines}>
          {placeVisits.slice(0, 10).map((item) => <Pill key={item.placeId} icon="store" label={fill(copy.visitCount, { name: item.name, count: item.count })} onPress={() => choosePlace({ placeId: item.placeId, name: item.name, cuisineId: item.cuisineId, chainId: item.chainId })} />)}
        </ScrollView>
      </> : null}
    </View>}

    {visit && visitFoods ? <View style={styles.block}>
      <Text style={[styles.section, en && styles.sectionEn]}>{copy.lastOrder}</Text>
      <Card style={styles.list}>{[...visit.foods].sort((a, b) => b.count - a.count).slice(0, 5).map((item) => {
        const food = visitFoods[item.foodId];
        return food ? <FoodRow key={item.foodId} food={food} dense onPress={() => open(food, item.servings, false)} /> : null;
      })}</Card>
    </View> : null}

    {!place ? <View style={styles.block}>
      <Text style={[styles.section, en && styles.sectionEn]}>{copy.chains}</Text>
      {en ? <View style={styles.chipsEn}>
        {CHAINS.map((item) => <Pill key={item.id} label={chainLabel(item)} active={chainView === item.id} onPress={() => setChainView(chainView === item.id ? undefined : item.id)} />)}
      </View> : <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.cuisines}>
        {CHAINS.map((item) => {
          const active = chainView === item.id;
          return <Pressable key={item.id} onPress={() => setChainView(active ? undefined : item.id)} style={[styles.cuisine, active && { borderColor: sourceColors.packaged.fg, backgroundColor: sourceColors.packaged.bg }]}>
            <View style={[styles.cuisineIcon, { backgroundColor: active ? colors.surface : sourceColors.packaged.bg }]}><Icon name={item.icon} color={sourceColors.packaged.fg} size={20} /></View>
            <Text style={[styles.cuisineText, active && { color: sourceColors.packaged.fg }]} numberOfLines={1}>{chainLabel(item)}</Text>
          </Pressable>;
        })}
      </ScrollView>}
    </View> : null}

    {chain ? <View style={styles.block}>
      <View style={styles.between}>
        <Text style={[styles.section, en && styles.sectionEn]}>{fill(copy.chainMenu, { name: chainLabel(chain) })}</Text>
        <Text style={styles.dishMeta}>{fill(copy.officialData, { date: sourceDate(chain.sourceDate) })}</Text>
      </View>
      <View style={en ? styles.listEn : styles.grid}>
        {chainMenu.map((food) => {
          const nutrients = nutrientsForServing(food);
          if (en) return <Pressable key={food.id} onPress={() => open(food, 1, false)} style={({ pressed }) => [styles.rowEn, pressed && styles.pressed]}>
            <View style={styles.flex}>
              <Text style={styles.rowNameEn} numberOfLines={2}>{food.nameEn}</Text>
              <MacroBar nutrients={nutrients} height={3} style={styles.rowBarEn} />
            </View>
            <Text style={styles.rowEnergyEn}>{formatEnergy(nutrients.energyKcal, unit, 0, language)}</Text>
          </Pressable>;
          return <Pressable key={food.id} onPress={() => open(food, 1, false)} style={({ pressed }) => [styles.dish, pressed && styles.pressed]}>
            <Text style={styles.dishName} numberOfLines={2}>{chainDishName(chain, food.nameZh)}</Text>
            <Text style={styles.dishMeta} numberOfLines={1}>{food.nameEn}</Text>
            <Text style={styles.dishEnergy}>{formatEnergy(nutrients.energyKcal, unit, 0, language)}</Text>
            <MacroBar nutrients={nutrients} height={4} style={styles.dishBar} />
          </Pressable>;
        })}
      </View>
    </View> : <>
    {en ? <Segmented options={RESTAURANT_SIZES.map((item) => ({ value: item.id, label: SIZE_EN[item.id] ?? item.label }))} value={size} onChange={setSize} /> : <View style={styles.sizes}>{RESTAURANT_SIZES.map((item) => (
      <Pressable key={item.id} onPress={() => setSize(item.id)} style={[styles.size, size === item.id && styles.sizeActive]}>
        <Text style={[styles.sizeText, size === item.id && styles.sizeTextActive]}>{item.label}</Text>
      </Pressable>
    ))}</View>}

    {query && searchHits.length ? <View style={styles.block}>
      <Text style={[styles.section, en && styles.sectionEn]}>{fill(copy.similar, { query })}</Text>
      <Card style={styles.list}>{searchHits.map((food) => <FoodRow key={food.id} food={food} dense onPress={() => open(food, 1)} />)}</Card>
    </View> : null}

    {en ? <View style={styles.chipsEn}>
      {CUISINES.map((item) => <Pill key={item.id} label={cuisineLabel(item.id, item.label)} active={item.id === cuisineId} onPress={() => setCuisineId(item.id)} />)}
    </View> : <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.cuisines}>
      {CUISINES.map((item) => {
        const active = item.id === cuisineId;
        return <Pressable key={item.id} onPress={() => setCuisineId(item.id)} style={[styles.cuisine, active && { borderColor: item.tint.fg, backgroundColor: item.tint.bg }]}>
          <View style={[styles.cuisineIcon, { backgroundColor: active ? colors.surface : item.tint.bg }]}><Icon name={item.icon} color={item.tint.fg} size={20} /></View>
          <Text style={[styles.cuisineText, active && { color: item.tint.fg }]}>{cuisineLabel(item.id, item.label)}</Text>
        </Pressable>;
      })}
    </ScrollView>}

    <View style={en ? styles.listEn : styles.grid}>
      {cuisine.dishes.map((dish) => {
        const food = index[dish.foodId];
        if (!food) return null;
        const servings = restaurantServings(dish, food.servingGrams);
        const base = nutrientsForServing(food, servings * factor);
        const nutrients = applyOilLevel(base, 'restaurant', foodSupportsOilLevel(food));
        if (en) return <Pressable key={`${dish.foodId}-${dish.label ?? ''}`} onPress={() => open(food, servings)} style={({ pressed }) => [styles.rowEn, pressed && styles.pressed]}>
          <FoodThumb food={food} size={52} radius={8} />
          <View style={styles.flex}>
            <Text style={styles.rowNameEn} numberOfLines={2}>{dishLabel(dish.label, food)}</Text>
            <Text style={styles.dishMeta}>{fill(copy.grams, { grams: Math.round(dish.grams * factor) })}</Text>
            <MacroBar nutrients={nutrients} height={3} style={styles.rowBarEn} />
          </View>
          <Text style={styles.rowEnergyEn}>{formatEnergy(nutrients.energyKcal, unit, 0, language)}</Text>
        </Pressable>;
        return <Pressable key={`${dish.foodId}-${dish.label ?? ''}`} onPress={() => open(food, servings)} style={({ pressed }) => [styles.dish, pressed && styles.pressed]}>
          <FoodThumb food={food} size={56} />
          <Text style={styles.dishName} numberOfLines={1}>{dishLabel(dish.label, food)}</Text>
          <Text style={styles.dishEnergy}>{formatEnergy(nutrients.energyKcal, unit, 0, language)}</Text>
          <Text style={styles.dishMeta}>{fill(copy.grams, { grams: Math.round(dish.grams * factor) })}</Text>
          <MacroBar nutrients={nutrients} height={4} style={styles.dishBar} />
        </Pressable>;
      })}
    </View>

    </>}

    <View style={styles.block}>
      <View style={styles.between}>
        <Text style={[styles.section, en && styles.sectionEn]}>{copy.mine}</Text>
        <Pill icon="plus" label={copy.add} tone={sourceColors.restaurant} onPress={() => router.push({ pathname: '/custom-food', params: { restaurant: '1' } })} />
      </View>
      {mine.length ? shops.map((shop) => <Card key={shop} style={styles.list}>
        <View style={styles.shopHead}>
          <Text style={styles.shop}>{shop === '其他' ? copy.other : shop}</Text>
          <Pressable onPress={() => router.push({ pathname: '/custom-food', params: { restaurant: '1', shop: shop === '其他' ? '' : shop } })} hitSlop={8}><Text style={styles.link}>{copy.addAnother}</Text></Pressable>
        </View>
        {mine.filter((food) => (food.brand || '其他') === shop).map((food) => <FoodRow key={food.id} food={food} dense onPress={() => open(food, 1)} />)}
      </Card>) : <Card><Text style={styles.empty}>{copy.mineEmpty}</Text></Card>}
    </View>
  </Screen>;
}

const styles = chromeStyles(StyleSheet.create({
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
  sectionEn: { fontFamily: fonts.serif, fontWeight: '600', fontSize: 22 },
  chipsEn: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  listEn: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: overview.line },
  rowEn: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: 12, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: overview.line },
  rowNameEn: { color: overview.ink, fontSize: 16, fontWeight: '600' },
  rowEnergyEn: { color: overview.ink, fontSize: 15, fontWeight: '600' },
  rowBarEn: { width: 96, marginTop: 4 },
}));
