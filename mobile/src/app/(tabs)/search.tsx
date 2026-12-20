import * as Linking from 'expo-linking';
import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { FlatList, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { FoodRow } from '@/components/food-row';
import { FoodThumb } from '@/components/food-thumb';
import { Icon, type IconName } from '@/components/icons';
import { PrimaryButton, Screen } from '@/components/ui';
import { Pill, SourceMark, Tile } from '@/components/viz';
import { colors, radii, sourceColors, spacing } from '@/constants/theme';
import { catalogSourceFilters, SEARCH_MAX_RESULTS, statusForFood } from '@/data/catalog-constants';
import { FEATURED_PHOTO_IDS } from '@/data/food-images';
import { useFoodRepository } from '@/data/food-repository-context';
import { displayFoodName, formatEnergy, nutrientsForServing } from '@/domain/nutrition';
import { openFoodFactsSearchUrl, supermarketSearchLinks } from '@/domain/external-links';
import { sourceKind } from '@/domain/source-kind';
import { useDiary, usePersonalFoods, useProfile } from '@/store/nutrition-store';
import { incrementLocalMetric } from '@/services/local-metrics';
import type { CatalogSourceFilter, Food, FoodCategory } from '@/types/nutrition';

const SEARCH_DEBOUNCE_MS = 250;
const PAGE = 15;

const CATEGORY_TILES: { id: FoodCategory; label: string; icon: IconName; tint: { fg: string; bg: string } }[] = [
  { id: 'mixed', label: '家常菜', icon: 'pot', tint: { fg: '#A8482E', bg: '#F9E6DE' } },
  { id: 'staple', label: '主食', icon: 'bowl', tint: { fg: '#8A6A1E', bg: '#F6EDD3' } },
  { id: 'protein', label: '肉蛋豆', icon: 'drumstick', tint: { fg: '#B6463A', bg: '#FBE6E3' } },
  { id: 'vegetable', label: '蔬菜', icon: 'carrot', tint: { fg: '#2E7D5B', bg: '#E4F1E8' } },
  { id: 'fruit', label: '水果', icon: 'apple', tint: { fg: '#C2504A', bg: '#FCE9E6' } },
  { id: 'dairy', label: '奶类', icon: 'milk', tint: { fg: '#2E668C', bg: '#E3EFF7' } },
  { id: 'snack', label: '零食', icon: 'cookie', tint: { fg: '#B66A12', bg: '#FFF1D8' } },
  { id: 'drink', label: '饮品', icon: 'bottle', tint: { fg: '#5B6BB0', bg: '#E8EBF8' } },
];

const SOURCE_CHIPS: CatalogSourceFilter[] = ['common', 'logged', 'supermarket', 'official', 'overseas'];

export default function SearchScreen() {
  const { dateKey: dateKeyParam } = useLocalSearchParams<{ dateKey?: string }>();
  const dateKey = Array.isArray(dateKeyParam) ? dateKeyParam[0] : dateKeyParam;
  const { customFoods, favouriteFoodIds, verifiedFoodIds } = usePersonalFoods();
  const { entries } = useDiary();
  const unit = useProfile().profile.energyUnit;
  const foods = useFoodRepository();
  const [query, setQuery] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [category, setCategory] = useState<'all' | FoodCategory>('all');
  const [source, setSource] = useState<CatalogSourceFilter>('common');
  const [limit, setLimit] = useState(PAGE);
  const searchKey = `${debouncedQuery}\0${category}\0${source}`;
  const [limitKey, setLimitKey] = useState(searchKey);
  if (limitKey !== searchKey) {
    setLimitKey(searchKey);
    setLimit(PAGE);
  }

  const recentIds = useMemo(() => [...new Set([...entries].reverse().map((entry) => entry.foodId))].slice(0, 12), [entries]);
  const foodIndex = useMemo(() => foods.getByIds([...recentIds, ...favouriteFoodIds, ...FEATURED_PHOTO_IDS], customFoods), [customFoods, favouriteFoodIds, foods, recentIds]);

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedQuery(query), SEARCH_DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [query]);

  const browsing = debouncedQuery.trim().length > 0 || category !== 'all' || source !== 'common';
  const results = useMemo(() => (browsing ? foods.search({
    customFoods, query: debouncedQuery, category, favouriteFoodIds, entries, verifiedFoodIds, source: source === 'common' && category !== 'all' && !debouncedQuery.trim() ? 'all' : source, limit: limit + 1,
  }) : []), [browsing, category, customFoods, entries, favouriteFoodIds, foods, debouncedQuery, source, verifiedFoodIds, limit]);
  const shown = results.slice(0, limit);
  const canLoadMore = results.length > limit && limit < SEARCH_MAX_RESULTS;

  // Your own foods first: scanned products, corrections and entries you typed in.
  const mine = useMemo(() => {
    const q = debouncedQuery.trim().toLowerCase();
    if (!q) return [];
    return customFoods.filter((food) => `${food.nameZh} ${food.nameEn} ${food.brand ?? ''} ${food.barcode ?? ''} ${food.aliases.join(' ')}`.toLowerCase().includes(q)).slice(0, 5);
  }, [customFoods, debouncedQuery]);
  const mineIds = new Set(mine.map((food) => food.id));
  const libraryResults = shown.filter((food) => !mineIds.has(food.id));

  const go = useCallback((pathname: string, params: Record<string, string> = {}) => {
    router.push({ pathname: pathname as never, params: { ...params, ...(dateKey ? { dateKey } : {}) } });
  }, [dateKey]);
  const openFood = useCallback((foodId: string) => {
    incrementLocalMetric('food_opened').catch(() => undefined);
    go('/food/[id]', { id: foodId });
  }, [go]);

  const recentFoods = recentIds.map((id) => foodIndex[id]).filter(Boolean) as Food[];
  const scanned = customFoods.filter((food) => food.barcode).slice(-8).reverse();
  const quickFoods = [...new Map([...recentFoods, ...scanned, ...favouriteFoodIds.map((id) => foodIndex[id]).filter(Boolean) as Food[]].map((food) => [food.id, food])).values()].slice(0, 12);
  const categoryLabel = CATEGORY_TILES.find((tile) => tile.id === category)?.label;
  const listRef = useRef<FlatList<Food>>(null);

  const renderItem = useCallback(({ item }: { item: Food }) => (
    <View style={styles.itemWrap}><FoodRow food={item} catalogStatus={statusForFood(item.id, entries, verifiedFoodIds)} onPress={openFood} /></View>
  ), [entries, openFood, verifiedFoodIds]);

  const header = <View style={styles.header}>
    <Text style={styles.title}>记这一餐</Text>
    <View style={styles.searchBox}>
      <Icon name="search" color={colors.brand} size={20} />
      <TextInput value={query} onChangeText={setQuery} onSubmitEditing={() => incrementLocalMetric(results.length ? 'search_used' : 'search_empty').catch(() => undefined)} placeholder="搜食物、品牌或条码" placeholderTextColor={colors.inkMuted} style={styles.input} autoCapitalize="none" returnKeyType="search" />
      {query ? <Pressable onPress={() => setQuery('')} hitSlop={8}><Icon name="close" color={colors.inkMuted} size={18} /></Pressable>
        : <Pressable onPress={() => go('/scan')} hitSlop={8} accessibilityLabel="扫条码"><Icon name="barcode" color={colors.brand} size={22} /></Pressable>}
    </View>

    {!browsing ? <>
      <View style={styles.tools}>
        <Tile icon="barcode" label="扫码" tint={sourceColors.packaged} onPress={() => go('/scan')} />
        <Tile icon="sparkle" label="说一句" tint={sourceColors.official} onPress={() => go('/quick-log')} />
        <Tile icon="camera" label="拍一拍" tint={sourceColors.estimate} onPress={() => go('/quick-log', { mode: 'photo' })} />
        <Tile icon="store" label="下馆子" tint={sourceColors.restaurant} onPress={() => go('/restaurant')} />
      </View>

      {quickFoods.length ? <View style={styles.block}>
        <Text style={styles.section}>最近和常吃</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.hRow}>
          {quickFoods.map((food) => <Pressable key={food.id} onPress={() => openFood(food.id)} style={({ pressed }) => [styles.quick, pressed && styles.pressed]}>
            <View><FoodThumb food={food} size={48} /><View style={styles.quickMark}><SourceMark kind={sourceKind(food as Food & { custom?: boolean })} /></View></View>
            <Text style={styles.quickName} numberOfLines={1}>{displayFoodName(food)}</Text>
            <Text style={styles.quickMeta} numberOfLines={1}>{formatEnergy(nutrientsForServing(food).energyKcal, unit)}</Text>
          </Pressable>)}
        </ScrollView>
      </View> : null}

      <View style={styles.block}>
        <Text style={styles.section}>按类找</Text>
        <View style={styles.grid}>
          {CATEGORY_TILES.map((tile) => <Tile key={tile.id} icon={tile.icon} label={tile.label} tint={tile.tint} onPress={() => setCategory(tile.id)} style={styles.gridTile} />)}
        </View>
      </View>

      <View style={styles.block}>
        <Text style={styles.section}>家常菜</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.hRow}>
          {FEATURED_PHOTO_IDS.map((id) => {
            const food = foodIndex[id];
            if (!food) return null;
            return <Pressable key={id} onPress={() => openFood(id)} style={styles.photoCard}>
              <FoodThumb food={food} size={112} radius={16} />
              <Text style={styles.quickName} numberOfLines={1}>{displayFoodName(food)}</Text>
              <Text style={styles.quickMeta}>{formatEnergy(nutrientsForServing(food).energyKcal, unit)}</Text>
            </Pressable>;
          })}
        </ScrollView>
      </View>

      <View style={styles.otherRow}>
        <Pill icon="cup" label="奶茶饮品" onPress={() => go('/drink')} />
        <Pill icon="pen" label="自己录入" onPress={() => go('/custom-food')} />
        <Pill icon="grid" label="浏览全库" onPress={() => setSource('all')} />
      </View>
    </> : <>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.hRow}>
        {category !== 'all' ? <Pill icon="close" label={categoryLabel ?? '分类'} active onPress={() => setCategory('all')} /> : null}
        {SOURCE_CHIPS.map((id) => <Pill key={id} label={catalogSourceFilters.find((item) => item.id === id)?.label ?? id} active={source === id} onPress={() => setSource(id)} />)}
        {source === 'all' ? <Pill label="全库" active onPress={() => setSource('common')} /> : null}
      </ScrollView>
      {mine.length ? <View style={styles.mineCard}>
        <Text style={styles.groupLabel}>我的食物</Text>
        {mine.map((food) => <FoodRow key={food.id} food={food} dense onPress={openFood} />)}
      </View> : null}
      {libraryResults.length ? <Text style={styles.groupLabel}>{debouncedQuery.trim() ? '食物库' : categoryLabel ?? '食物库'}</Text> : null}
    </>}
  </View>;

  const empty = browsing && !mine.length ? <View style={styles.empty}>
    <Icon name="search" color={colors.inkMuted} size={28} />
    <Text style={styles.emptyTitle}>{debouncedQuery.trim() ? `库里没有「${debouncedQuery.trim()}」` : '这里还没有内容'}</Text>
    {debouncedQuery.trim() ? <>
      <PrimaryButton label="说一句让 AI 估算" onPress={() => go('/quick-log', { text: debouncedQuery.trim() })} />
      <View style={styles.otherRow}>
        <Pill icon="store" label="按餐馆菜估算" onPress={() => go('/restaurant', { q: debouncedQuery.trim() })} />
        <Pill icon="pen" label="自己录入" onPress={() => go('/custom-food')} />
        {supermarketSearchLinks(debouncedQuery.trim()).map((item) => <Pill key={item.id} label={item.label} onPress={() => { void Linking.openURL(item.url); }} />)}
        <Pill label="Open Food Facts" onPress={() => { void Linking.openURL(openFoodFactsSearchUrl(debouncedQuery.trim())); }} />
      </View>
    </> : null}
  </View> : null;

  return <Screen scroll={false}>
    <FlatList
      ref={listRef}
      style={styles.list}
      data={browsing ? libraryResults : []}
      keyExtractor={(item) => item.id}
      renderItem={renderItem}
      ListHeaderComponent={header}
      ListEmptyComponent={empty}
      ListFooterComponent={<View style={styles.footer}>
        {canLoadMore ? <Pressable onPress={() => setLimit((current) => Math.min(current + PAGE, SEARCH_MAX_RESULTS))} style={styles.moreButton}><Text style={styles.moreText}>再看 {PAGE} 条</Text><Icon name="chevronDown" color={colors.brand} size={16} /></Pressable> : null}
      </View>}
      keyboardShouldPersistTaps="handled"
      initialNumToRender={12}
      maxToRenderPerBatch={8}
      windowSize={7}
    />
  </Screen>;
}

const styles = StyleSheet.create({
  list: { flex: 1 },
  header: { gap: spacing.lg, paddingBottom: spacing.sm },
  title: { color: colors.ink, fontSize: 26, fontWeight: '800', letterSpacing: -0.6 },
  searchBox: { flexDirection: 'row', alignItems: 'center', minHeight: 52, paddingHorizontal: spacing.lg, backgroundColor: colors.surface, borderRadius: radii.pill, borderWidth: 1, borderColor: colors.border, gap: spacing.md },
  input: { flex: 1, color: colors.ink, fontSize: 15 },
  tools: { flexDirection: 'row', gap: spacing.sm },
  block: { gap: spacing.sm },
  section: { color: colors.ink, fontSize: 17, fontWeight: '800' },
  hRow: { gap: spacing.sm, paddingRight: spacing.lg },
  quick: { width: 84, backgroundColor: colors.surface, borderRadius: radii.md, padding: spacing.sm, alignItems: 'center', gap: 4 },
  quickMark: { position: 'absolute', right: -6, bottom: -4 },
  quickName: { color: colors.ink, fontSize: 12, fontWeight: '800', alignSelf: 'stretch', textAlign: 'center' },
  quickMeta: { color: colors.inkMuted, fontSize: 11 },
  pressed: { opacity: 0.75, transform: [{ scale: 0.98 }] },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  gridTile: { flexBasis: '22%', flexGrow: 1 },
  photoCard: { width: 112, gap: 4 },
  otherRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  mineCard: { backgroundColor: colors.surface, borderRadius: radii.md, paddingHorizontal: spacing.md, paddingTop: spacing.sm },
  groupLabel: { color: colors.inkMuted, fontSize: 12, fontWeight: '800', letterSpacing: 0.5 },
  itemWrap: { backgroundColor: colors.surface, paddingHorizontal: spacing.md },
  footer: { gap: spacing.lg, paddingTop: spacing.md, paddingBottom: 120 },
  moreButton: { minHeight: 44, flexDirection: 'row', gap: 4, alignItems: 'center', justifyContent: 'center' },
  moreText: { color: colors.brand, fontSize: 14, fontWeight: '700' },
  empty: { paddingVertical: spacing.xl, alignItems: 'center', gap: spacing.md },
  emptyTitle: { color: colors.ink, fontSize: 16, fontWeight: '700' },
});
