import * as Linking from 'expo-linking';
import { router, useLocalSearchParams, useScrollToTop } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { FlatList, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { FoodRow } from '@/components/food-row';
import { FoodThumb } from '@/components/food-thumb';
import { Icon, type IconName } from '@/components/icons';
import { Chip, PrimaryButton, Screen, Title } from '@/components/ui';
import { Pill, SourceMark, Tile, useLargeText } from '@/components/viz';
import { colors, fonts, overview, radii, sourceColors, spacing } from '@/constants/theme';
import { SEARCH_MAX_RESULTS, statusForFood } from '@/data/catalog-constants';
import { FEATURED_PHOTO_IDS } from '@/data/food-images';
import { useFoodRepository } from '@/data/food-repository-context';
import { displayFoodName, formatEnergy, localDateKey, nutrientsForServing, suggestedMealSlot } from '@/domain/nutrition';
import { describeServing } from '@/domain/units';
import { openFoodFactsSearchUrl, supermarketSearchLinks } from '@/domain/external-links';
import { sourceKind } from '@/domain/source-kind';
import { useI18n } from '@/i18n/use-i18n';
import type { MessageKey } from '@/i18n/messages';
import { useDiary, usePersonalFoods, useProfile } from '@/store/nutrition-store';
import { removeEnglishDraft, setEnglishDraftMeal, upsertEnglishDraft, useEnglishDraft } from '@/services/english-draft';
import { incrementLocalMetric } from '@/services/local-metrics';
import type { CatalogSourceFilter, Food, FoodCategory } from '@/types/nutrition';
import { chromeStyles } from '@/components/chrome';

const SEARCH_DEBOUNCE_MS = 250;
const PAGE = 15;

const CATEGORY_TILES: { id: FoodCategory; labelKey: MessageKey; icon: IconName; tint: { fg: string; bg: string } }[] = [
  { id: 'mixed', labelKey: 'categoryMixed', icon: 'pot', tint: { fg: '#A8482E', bg: '#F9E6DE' } },
  { id: 'staple', labelKey: 'categoryStaple', icon: 'bowl', tint: { fg: '#8A6A1E', bg: '#F6EDD3' } },
  { id: 'protein', labelKey: 'searchCatProtein', icon: 'drumstick', tint: { fg: '#B6463A', bg: '#FBE6E3' } },
  { id: 'vegetable', labelKey: 'categoryVegetable', icon: 'carrot', tint: { fg: '#2E7D5B', bg: '#E4F1E8' } },
  { id: 'fruit', labelKey: 'categoryFruit', icon: 'apple', tint: { fg: '#C2504A', bg: '#FCE9E6' } },
  { id: 'dairy', labelKey: 'searchCatDairy', icon: 'milk', tint: { fg: '#2E668C', bg: '#E3EFF7' } },
  { id: 'snack', labelKey: 'categorySnack', icon: 'cookie', tint: { fg: '#B66A12', bg: '#FFF1D8' } },
  { id: 'drink', labelKey: 'searchCatDrink', icon: 'bottle', tint: { fg: '#5B6BB0', bg: '#E8EBF8' } },
];

const SOURCE_CHIPS: CatalogSourceFilter[] = ['common', 'logged', 'supermarket', 'official', 'overseas'];

const SOURCE_KEYS: Record<CatalogSourceFilter, MessageKey> = {
  common: 'searchSourceCommon',
  all: 'searchSourceAll',
  logged: 'searchSourceLogged',
  supermarket: 'searchSourceSupermarket',
  official: 'searchSourceOfficial',
  overseas: 'searchSourceOverseas',
};

export default function SearchScreen() {
  const { dateKey: dateKeyParam } = useLocalSearchParams<{ dateKey?: string }>();
  const dateKey = Array.isArray(dateKeyParam) ? dateKeyParam[0] : dateKeyParam;
  const { customFoods, favouriteFoodIds, verifiedFoodIds } = usePersonalFoods();
  const { entries } = useDiary();
  const { profile } = useProfile();
  const unit = profile.energyUnit;
  const { t, language, locale } = useI18n();
  const zh = language === 'zh';
  const largeText = useLargeText();
  const draft = useEnglishDraft();
  const draftIds = new Set(draft.map((item) => item.foodId));
  const [pickedMeal, setPickedMeal] = useState(suggestedMealSlot());
  const meal = draft[0]?.meal ?? pickedMeal;
  const todayKey = localDateKey();
  const backfillDate = dateKey && dateKey !== todayKey ? new Intl.DateTimeFormat(locale, { month: 'short', day: 'numeric', weekday: 'short' }).format(new Date(`${dateKey}T12:00:00`)) : null;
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
    go('/food/[id]', language === 'en' ? { id: foodId, draft: '1' } : { id: foodId });
  }, [go, language]);

  const recentFoods = recentIds.map((id) => foodIndex[id]).filter(Boolean) as Food[];
  const scanned = customFoods.filter((food) => food.barcode).slice(-8).reverse();
  const quickFoods = [...new Map([...recentFoods, ...scanned, ...favouriteFoodIds.map((id) => foodIndex[id]).filter(Boolean) as Food[]].map((food) => [food.id, food])).values()].slice(0, 12);
  const categoryTile = CATEGORY_TILES.find((tile) => tile.id === category);
  const categoryLabel = categoryTile ? t(categoryTile.labelKey) : undefined;
  const listRef = useRef<FlatList<Food>>(null);
  // Tapping the tab again while on it scrolls back to the search box.
  useScrollToTop(listRef);

  const renderItem = useCallback(({ item }: { item: Food }) => (
    <View style={[styles.itemWrap, zh && styles.itemWrapZh]}><FoodRow food={item} catalogStatus={statusForFood(item.id, entries, verifiedFoodIds)} onPress={openFood} /></View>
  ), [entries, openFood, verifiedFoodIds, zh]);

  const header = <View style={styles.header}>
    <View style={styles.enHead}>
      <Title style={[styles.title, zh && styles.titleZh, !zh && styles.titleEn]}>{backfillDate ? t('searchBackfillTitle', { date: backfillDate }) : (zh ? t('searchTitle') : t('addFood'))}</Title>
      {!zh ? <View style={styles.enMeals}>{([ 'breakfast', 'lunch', 'dinner', 'snack' ] as const).map((item) => <Chip key={item} label={t(item)} active={meal === item} onPress={() => { setPickedMeal(item); setEnglishDraftMeal(item); }} />)}</View> : null}
    </View>
    <View style={[styles.searchBox, styles.searchBoxZh, !zh && styles.searchBoxEn]}>
      <Icon name="search" color={colors.brand} size={20} />
      <TextInput value={query} onChangeText={setQuery} onSubmitEditing={() => incrementLocalMetric(results.length ? 'search_used' : 'search_empty').catch(() => undefined)} placeholder={zh ? t('searchFoodPlaceholder') : 'Search foods'} placeholderTextColor={colors.inkMuted} style={styles.input} autoCapitalize="none" returnKeyType="search" />
      {query ? <Pressable onPress={() => setQuery('')} hitSlop={8}><Icon name="close" color={colors.inkMuted} size={18} /></Pressable>
        : zh ? <Pressable onPress={() => go('/scan')} hitSlop={8} accessibilityLabel={t('searchScanBarcode')}><Icon name="barcode" color={colors.brand} size={22} /></Pressable> : null}
    </View>

    {!browsing ? <>
      <View style={[styles.tools, !zh && styles.toolsEn, largeText && styles.wrap]}>
        <Tile icon="barcode" label={t('searchScan')} tint={sourceColors.packaged} onPress={() => go('/scan')} />
        {zh ? <Tile icon="sparkle" label={t('sayIt')} tint={sourceColors.official} onPress={() => go('/quick-log')} /> : <Tile icon="camera" label={t('photo')} tint={sourceColors.estimate} onPress={() => go('/quick-log', { mode: 'photo' })} />}
        {zh ? <Tile icon="camera" label={t('photo')} tint={sourceColors.estimate} onPress={() => go('/quick-log', { mode: 'photo' })} /> : <Tile icon="sparkle" label={t('sayIt')} tint={sourceColors.official} onPress={() => go('/quick-log')} />}
        {zh ? <Tile icon="store" label={t('todayEatOut')} tint={sourceColors.restaurant} onPress={() => go('/restaurant')} /> : null}
      </View>

      {quickFoods.length ? <View style={styles.block}>
        <Text style={[styles.section, !zh && styles.sectionEn]}>{zh ? t('searchRecent') : 'Recent'}</Text>
        {zh ? <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.hRow}>
          {quickFoods.map((food) => <Pressable key={food.id} onPress={() => openFood(food.id)} style={({ pressed }) => [styles.quick, zh && styles.quickZh, pressed && styles.pressed]}>
            <View><FoodThumb food={food} size={48} /><View style={styles.quickMark}><SourceMark kind={sourceKind(food as Food & { custom?: boolean })} /></View></View>
            <Text style={styles.quickName} numberOfLines={1}>{displayFoodName(food, language)}</Text>
            <Text style={styles.quickMeta} numberOfLines={1}>{formatEnergy(nutrientsForServing(food).energyKcal, unit, 0, language)}</Text>
          </Pressable>)}
        </ScrollView> : quickFoods.map((food) => {
          const selected = draftIds.has(food.id);
          const draftItem = draft.find((item) => item.foodId === food.id);
          const servings = draftItem?.servings ?? 1;
          return <Pressable key={food.id} onPress={() => openFood(food.id)} style={styles.enRecent}>
            <FoodThumb food={food} size={52} radius={26} />
            <View style={styles.enRecentMain}>
              <Text style={styles.enRecentName} numberOfLines={2}>{displayFoodName(food, language)}</Text>
              <Text style={styles.quickMeta}>{describeServing(food, servings, language).label} · {formatEnergy(nutrientsForServing(food, servings).energyKcal, unit, 0, language)}</Text>
            </View>
            <Pressable onPress={() => selected ? removeEnglishDraft(food.id) : upsertEnglishDraft({ foodId: food.id, servings: 1, meal, dateKey })} style={[styles.enPick, selected && styles.enPickOn]}>
              <Text style={[styles.enPickText, selected && styles.enPickTextOn]}>{selected ? '✓' : '+'}</Text>
            </Pressable>
          </Pressable>;
        })}
      </View> : null}

      <View style={styles.block}>
        <Text style={[styles.section, !zh && styles.sectionEn]}>{t('searchByCategory')}</Text>
        {zh ? <View style={styles.grid}>
          {CATEGORY_TILES.map((tile) => <Tile key={tile.id} icon={tile.icon} label={t(tile.labelKey)} tint={tile.tint} onPress={() => setCategory(tile.id)} style={styles.gridTile} />)}
        </View> : <View style={styles.catListEn}>
          {CATEGORY_TILES.map((tile) => <Pressable key={tile.id} accessibilityRole="button" onPress={() => setCategory(tile.id)} style={({ pressed }) => [styles.catRowEn, pressed && styles.pressed]}>
            <Icon name={tile.icon} color={overview.ink} size={22} />
            <Text style={styles.catTextEn} numberOfLines={2}>{t(tile.labelKey)}</Text>
          </Pressable>)}
        </View>}
      </View>

      <View style={styles.block}>
        <Text style={[styles.section, !zh && styles.sectionEn]}>{t('categoryMixed')}</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.hRow}>
          {FEATURED_PHOTO_IDS.map((id) => {
            const food = foodIndex[id];
            if (!food) return null;
            return <Pressable key={id} onPress={() => openFood(id)} style={[styles.photoCard, !zh && styles.photoCardEn]}>
              <FoodThumb food={food} size={zh ? 112 : 136} radius={zh ? 16 : 10} />
              <Text style={[styles.quickName, !zh && styles.photoNameEn]} numberOfLines={zh ? 1 : 2}>{displayFoodName(food, language)}</Text>
              <Text style={styles.quickMeta}>{formatEnergy(nutrientsForServing(food).energyKcal, unit, 0, language)}</Text>
            </Pressable>;
          })}
        </ScrollView>
      </View>

      <View style={styles.otherRow}>
        <Pill icon="cup" label={t('searchMilkTea')} onPress={() => go('/drink')} />
        <Pill icon="pen" label={t('searchCustom')} onPress={() => go('/custom-food')} />
        <Pill icon="grid" label={t('searchBrowseAll')} onPress={() => setSource('all')} />
      </View>
    </> : <>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.hRow}>
        {category !== 'all' ? <Pill icon="close" label={categoryLabel ?? t('searchCategory')} active onPress={() => setCategory('all')} /> : null}
        {SOURCE_CHIPS.map((id) => <Pill key={id} label={t(SOURCE_KEYS[id])} active={source === id} onPress={() => setSource(id)} />)}
        {source === 'all' ? <Pill label={t('searchSourceAll')} active onPress={() => setSource('common')} /> : null}
      </ScrollView>
      {mine.length ? <View style={styles.mineCard}>
        <Text style={styles.groupLabel}>{t('searchMine')}</Text>
        {mine.map((food) => <FoodRow key={food.id} food={food} dense onPress={openFood} />)}
      </View> : null}
      {libraryResults.length ? <Text style={styles.groupLabel}>{debouncedQuery.trim() ? t('searchLibrary') : categoryLabel ?? t('searchLibrary')}</Text> : null}
    </>}
  </View>;

  const empty = browsing && !mine.length ? <View style={styles.empty}>
    <Icon name="search" color={colors.inkMuted} size={28} />
    <Text style={styles.emptyTitle}>{debouncedQuery.trim() ? t('searchNoMatch', { query: debouncedQuery.trim() }) : t('searchEmptyHere')}</Text>
    {debouncedQuery.trim() ? <>
      <PrimaryButton label={t('searchAskAi')} onPress={() => go('/quick-log', { text: debouncedQuery.trim() })} />
      <View style={styles.otherRow}>
        <Pill icon="store" label={t('searchRestaurantGuess')} onPress={() => go('/restaurant', { q: debouncedQuery.trim() })} />
        <Pill icon="pen" label={t('searchCustom')} onPress={() => go('/custom-food')} />
        {supermarketSearchLinks(debouncedQuery.trim()).map((item) => <Pill key={item.id} label={item.label} onPress={() => { void Linking.openURL(item.url); }} />)}
        <Pill label="Open Food Facts" onPress={() => { void Linking.openURL(openFoodFactsSearchUrl(debouncedQuery.trim())); }} />
      </View>
    </> : null}
  </View> : null;

  return <Screen scroll={false} footer={!zh && draft.length ? <PrimaryButton label={t('reviewItems', { count: draft.length })} onPress={() => router.push('/review-draft')} /> : undefined}>
    <FlatList
      ref={listRef}
      style={styles.list}
      data={browsing ? libraryResults : []}
      keyExtractor={(item) => item.id}
      renderItem={renderItem}
      ListHeaderComponent={header}
      ListEmptyComponent={empty}
      ListFooterComponent={<View style={styles.footer}>
        {canLoadMore ? <Pressable onPress={() => setLimit((current) => Math.min(current + PAGE, SEARCH_MAX_RESULTS))} style={styles.moreButton}><Text style={styles.moreText}>{t('searchLoadMore', { count: PAGE })}</Text><Icon name="chevronDown" color={colors.brand} size={16} /></Pressable> : null}
      </View>}
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
      initialNumToRender={12}
      maxToRenderPerBatch={8}
      windowSize={7}
    />
  </Screen>;
}

const styles = chromeStyles(StyleSheet.create({
  list: { flex: 1 },
  header: { gap: spacing.lg, paddingBottom: spacing.sm },
  title: { color: colors.ink, fontSize: 26, fontWeight: '800', letterSpacing: -0.6 },
  titleZh: { color: overview.ink, fontSize: 30, fontWeight: '700', letterSpacing: -0.4 },
  titleEn: { color: overview.ink, fontSize: 34, fontWeight: '600', fontFamily: fonts.serif },
  enHead: { gap: spacing.sm },
  enMeals: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  enRecent: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: 10, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: overview.line },
  enRecentMain: { flex: 1, gap: 3 },
  enRecentName: { color: overview.ink, fontSize: 16, fontWeight: '700' },
  enPick: { width: 36, height: 36, borderRadius: 18, borderWidth: 1, borderColor: overview.line, alignItems: 'center', justifyContent: 'center' },
  enPickOn: { backgroundColor: overview.brand, borderColor: overview.brand },
  enPickText: { color: overview.brand, fontSize: 18, fontWeight: '700' },
  enPickTextOn: { color: colors.white },
  searchBox: { flexDirection: 'row', alignItems: 'center', minHeight: 52, paddingHorizontal: spacing.lg, backgroundColor: colors.surface, borderRadius: radii.pill, borderWidth: 1, borderColor: colors.border, gap: spacing.md },
  searchBoxZh: { borderRadius: 16, borderColor: overview.line },
  input: { flex: 1, color: colors.ink, fontSize: 15 },
  tools: { flexDirection: 'row', gap: spacing.sm },
  wrap: { flexWrap: 'wrap' },
  toolsEn: { gap: 0, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: overview.line, paddingBottom: spacing.sm },
  searchBoxEn: { borderRadius: 12, borderWidth: 0, backgroundColor: '#F1F3F1' },
  sectionEn: { fontFamily: fonts.serif, fontWeight: '600', fontSize: 24 },
  block: { gap: spacing.sm },
  section: { color: colors.ink, fontSize: 17, fontWeight: '800' },
  hRow: { gap: spacing.sm, paddingRight: spacing.lg },
  quick: { width: 84, backgroundColor: colors.surface, borderRadius: radii.md, padding: spacing.sm, alignItems: 'center', gap: 4 },
  quickZh: { borderRadius: 14, borderWidth: 1, borderColor: overview.line },
  quickMark: { position: 'absolute', right: -6, bottom: -4 },
  quickName: { color: colors.ink, fontSize: 12, fontWeight: '800', alignSelf: 'stretch', textAlign: 'center' },
  quickMeta: { color: colors.inkMuted, fontSize: 11 },
  pressed: { opacity: 0.75, transform: [{ scale: 0.98 }] },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  gridTile: { flexBasis: '22%', flexGrow: 1 },
  photoCard: { width: 112, gap: 4 },
  photoCardEn: { width: 136 },
  photoNameEn: { textAlign: 'left', fontSize: 14, fontWeight: '600', lineHeight: 19 },
  catListEn: { flexDirection: 'row', flexWrap: 'wrap', borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: overview.line },
  catRowEn: { width: '50%', minHeight: 56, flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: 12, paddingRight: spacing.sm, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: overview.line },
  catTextEn: { flex: 1, color: overview.ink, fontSize: 16, fontWeight: '500' },
  otherRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  mineCard: { backgroundColor: colors.surface, borderRadius: radii.md, paddingHorizontal: spacing.md, paddingTop: spacing.sm },
  groupLabel: { color: colors.inkMuted, fontSize: 12, fontWeight: '800', letterSpacing: 0.5 },
  itemWrap: { backgroundColor: colors.surface, paddingHorizontal: spacing.md },
  itemWrapZh: { borderLeftWidth: 1, borderRightWidth: 1, borderColor: overview.line },
  footer: { gap: spacing.lg, paddingTop: spacing.md, paddingBottom: 120 },
  moreButton: { minHeight: 44, flexDirection: 'row', gap: 4, alignItems: 'center', justifyContent: 'center' },
  moreText: { color: colors.brand, fontSize: 14, fontWeight: '700' },
  empty: { paddingVertical: spacing.xl, alignItems: 'center', gap: spacing.md },
  emptyTitle: { color: colors.ink, fontSize: 16, fontWeight: '700' },
}));
