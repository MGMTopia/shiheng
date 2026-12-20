import { getCurrentPlace } from '@/services/nearby-places';
import { visibleStateTags } from '@/domain/food-state';
import * as Linking from 'expo-linking';
import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { FoodHero } from '@/components/food-thumb';
import { FOOD_PHOTOS } from '@/data/food-images';
import { Icon } from '@/components/icons';
import { Card, PrimaryButton, Screen, TextButton } from '@/components/ui';
import { BarcodeView, Donut, MacroBar, PartsBar, Pill, Reveal, ShareBar, SourceMark } from '@/components/viz';
import { sourceKind } from '@/domain/source-kind';
import { colors, nutrientColors, radii, spacing } from '@/constants/theme';
import { packagedFoods } from '@/data/packaged-foods';
import { foods as seedFoods } from '@/data/seed-foods';
import { useFoodRepository } from '@/data/food-repository-context';
import { statusForFood } from '@/data/catalog-constants';
import { pickRepresentative, shortSourceTitle, sourcePriority } from '@/domain/catalog-groups';
import {
  applyOilLevel, catalogStatusLabels, compositionEstimate, confidenceLabels, dateKeyToRecordedAt, defaultPortionShare, displayFoodName, displaySourceLabel,
  foodSupportsOilLevel, formatEnergy, formatEnergyPair, formatNumber, massFromServings, mealLabels, nutrientsForServing, oilLevelLabels,
  portionChoices, scaleNutrients, servingMassUnit, servingsFromMass, suggestedMealSlot,
} from '@/domain/nutrition';
import { useDiary, useKitchen, usePersonalFoods, useProfile } from '@/store/nutrition-store';
import { describeServing } from '@/domain/units';
import { officialSourceLinks, supermarketSearchLinks } from '@/domain/external-links';
import type { MealType, OilLevel } from '@/types/nutrition';

const meals: MealType[] = ['breakfast', 'lunch', 'dinner', 'snack'];
const oilLevels: OilLevel[] = ['light', 'normal', 'restaurant'];

export function generateStaticParams() {
  return [...seedFoods, ...packagedFoods].map((food) => ({ id: food.id }));
}

export default function FoodDetailScreen() {
  const { id, dateKey, replaceEntryId, servings: servingsParam, restaurant: restaurantParam, place: placeParam } = useLocalSearchParams<{ id: string; dateKey?: string; replaceEntryId?: string; servings?: string; restaurant?: string; place?: string }>();
  const presetServings = Number(Array.isArray(servingsParam) ? servingsParam[0] : servingsParam);
  const fromRestaurant = restaurantParam === '1';
  const { addEntry, updateEntry, portionMemory, entries } = useDiary();
  const { customFoods, favouriteFoodIds, verifiedFoodIds, toggleFavourite, toggleVerified } = usePersonalFoods();
  const { overlays, recordPlaceVisit } = useKitchen();
  const foods = useFoodRepository();
  const members = useMemo(() => foods.cluster(id, customFoods), [customFoods, foods, id]);
  const foodIndex = useMemo(() => foods.getByIds([
    id,
    ...members.flatMap((food) => [food.id, ...(food.composition?.ingredients.map((item) => item.foodId) ?? [])]),
  ], customFoods), [customFoods, foods, id, members]);
  const defaultId = useMemo(() => (members.length ? pickRepresentative(members).id : id), [id, members]);
  const [activeId, setActiveId] = useState(defaultId);
  const [seenDefaultId, setSeenDefaultId] = useState(defaultId);
  if (seenDefaultId !== defaultId) {
    setSeenDefaultId(defaultId);
    setActiveId(defaultId);
  }
  const food = foodIndex[activeId] ?? foodIndex[id];
  const remembered = food ? portionMemory[food.id] : undefined;
  const [servings, setServings] = useState(Number.isFinite(presetServings) && presetServings > 0 ? presetServings : remembered?.servings ?? 1);
  const [meal, setMeal] = useState<MealType>(() => remembered?.meal ?? suggestedMealSlot());
  const [oilLevel, setOilLevel] = useState<OilLevel>(fromRestaurant ? 'restaurant' : remembered?.oilLevel ?? 'normal');
  const [showTable, setShowTable] = useState(false);
  const [sharedWith, setSharedWith] = useState(remembered?.sharedWith ?? 1);
  const [portionShare, setPortionShare] = useState(remembered?.portionShare ?? 1);
  const [per100, setPer100] = useState(false);
  const [showShare, setShowShare] = useState(false);
  const [showSources, setShowSources] = useState(false);
  const { profile } = useProfile();
  const [massText, setMassText] = useState<string | null>(null);
  const showOil = food ? foodSupportsOilLevel(food) : false;
  const massUnit = food ? servingMassUnit(food) : 'g';
  const titleFood = members.find((item) => /[\u4e00-\u9fff]/.test(item.nameZh) && item.nameZh !== item.nameEn) ?? food;
  const sources = useMemo(() => members.slice().sort((a, b) => sourcePriority(b) - sourcePriority(a)), [members]);
  const nutrients = food
    ? scaleNutrients(applyOilLevel(nutrientsForServing(food, servings), oilLevel, showOil), portionShare)
    : null;
  const displayNutrients = food
    ? (per100 ? food.nutrientsPer100g : nutrients)
    : null;

  const kind = food ? sourceKind(food as typeof food & { custom?: boolean }) : 'official';
  const generic = useMemo(() => {
    if (!food || (kind !== 'packaged' && kind !== 'mine' && kind !== 'restaurant')) return null;
    const core = displayFoodName(food).replace(/[（(].*$/, '').replace(/^.*\s/, '').trim();
    if (core.length < 2) return null;
    return foods.search({ query: core, source: 'official', limit: 6 }).find((item) => item.id !== food.id && sourceKind(item) === 'official' && item.category === food.category) ?? null;
  }, [food, foods, kind]);

  if (!food || !nutrients || !displayNutrients) return <Screen><Card><Text style={styles.notFound}>找不到这条食物记录。</Text></Card></Screen>;
  const status = statusForFood(food.id, entries, verifiedFoodIds);
  const estimate = compositionEstimate(food, foodIndex);
  const catalogServing = nutrientsForServing(food, 1);
  const save = () => {
    const payload = {
      foodId: food.id,
      servings,
      meal,
      oilLevel: showOil ? oilLevel : undefined,
      sharedWith,
      portionShare,
      recordedAt: dateKey ? dateKeyToRecordedAt(Array.isArray(dateKey) ? dateKey[0] : dateKey) : undefined,
    };
    const replaceId = Array.isArray(replaceEntryId) ? replaceEntryId[0] : replaceEntryId;
    if (replaceId) updateEntry(replaceId, payload);
    else addEntry({ ...payload, dateKey: Array.isArray(dateKey) ? dateKey[0] : dateKey });
    const place = placeParam === '1' ? getCurrentPlace() : null;
    if (place && !replaceId) recordPlaceVisit(place, food.id, servings);
    router.replace(dateKey ? '/(tabs)/log' : '/(tabs)');
  };
  const changePeople = (next: number) => {
    const people = Math.min(8, Math.max(1, next));
    setSharedWith(people);
    setPortionShare(defaultPortionShare(people));
  };

  const servingText = describeServing(food, servings);
  const sharedDish = food.category === 'mixed' || Boolean(food.composition) || showShare;
  const energyLabel = profile.energyUnit === 'kj' ? 'kJ' : 'kcal';
  const energyValue = displayNutrients.energyKcal == null ? null : profile.energyUnit === 'kj' ? displayNutrients.energyKcal * 4.184 : displayNutrients.energyKcal;

  return <Screen footer={<PrimaryButton label={replaceEntryId ? `替换为${mealLabels[meal]}` : `记入${mealLabels[meal]} · ${formatEnergy(nutrients.energyKcal, profile.energyUnit)}`} onPress={save} />}>
    <View style={styles.heading}>
      <View style={styles.titleRow}>
        <Text style={styles.title}>{displayFoodName(titleFood ?? food)}</Text>
        <Pressable onPress={() => toggleFavourite(food.id)} style={styles.favoriteButton} hitSlop={6} accessibilityLabel={favouriteFoodIds.includes(food.id) ? '取消常吃' : '设为常吃'}><Icon name="star" color={colors.amber} size={18} filled={favouriteFoodIds.includes(food.id)} /></Pressable>
      </View>
      <View style={styles.subRow}>
        <SourceMark kind={kind} showLabel />
        {fromRestaurant && kind !== 'restaurant' ? <SourceMark kind="restaurant" showLabel /> : null}
        {visibleStateTags(food).map((tag) => <Text key={tag} style={styles.stateTag}>{tag}</Text>)}
      </View>
      {[food.nameEn !== displayFoodName(food) ? food.nameEn : null, food.brand].filter(Boolean).length ? <Text style={styles.subtitle} numberOfLines={2}>{[food.nameEn !== displayFoodName(food) ? food.nameEn : null, food.brand].filter(Boolean).join(' · ')}</Text> : null}
    </View>
    <FoodHero food={food} />

    <Card style={styles.summary}>
      <View style={styles.summaryTop}>
        <Donut value={per100 ? 0 : nutrients.energyKcal} target={profile.targets.energyKcal} size={92} stroke={10}>
          <Text style={styles.donutValue}>{per100 ? '—' : `${Math.round((nutrients.energyKcal / Math.max(1, profile.targets.energyKcal)) * 100)}%`}</Text>
          <Text style={styles.donutLabel}>占今天</Text>
        </Donut>
        <View style={styles.flex}>
          <Text style={styles.summaryEnergy}>{energyValue == null ? '—' : formatNumber(energyValue, 0)}<Text style={styles.summaryUnit}> {energyLabel}</Text></Text>
          <Text style={styles.summaryLabel}>{per100 ? (massUnit === 'ml' ? '每 100 ml' : '每 100 g') : servingText.full}</Text>
          <Pressable onPress={() => setPer100((value) => !value)} style={styles.toggle}><Text style={styles.toggleText}>{per100 ? '看这一份' : (massUnit === 'ml' ? '看每 100 ml' : '看每 100 g')}</Text></Pressable>
        </View>
      </View>
      <MacroBar nutrients={displayNutrients} height={10} labelled />
      {!per100 ? <View style={styles.shares}>
        {([
          ['蛋白质', displayNutrients.proteinG, profile.targets.proteinG, 'g', nutrientColors.protein],
          ['纤维', displayNutrients.fibreG, profile.targets.fibreG, 'g', nutrientColors.fibre],
          ['钠', displayNutrients.sodiumMg, profile.targets.sodiumMg, 'mg', nutrientColors.sodium],
        ] as const).map(([label, value, target, unit, color]) => <View key={label} style={styles.shareCell}>
          <Text style={styles.nutrientLabel}>{label}</Text>
          <Text style={styles.shareValue}>{value == null ? '—' : formatNumber(value, unit === 'mg' ? 0 : 1)}<Text style={styles.nutrientUnit}> {unit}</Text></Text>
          <ShareBar share={value == null ? 0 : value / Math.max(1, target)} color={color} />
          <Text style={styles.shareHint}>{value == null ? '暂无' : `今日 ${Math.round((value / Math.max(1, target)) * 100)}%`}</Text>
        </View>)}
      </View> : null}
    </Card>

    <View style={styles.section}>
      <Text style={styles.sectionLabel}>吃了多少</Text>
      <Card style={styles.servingCard}>
        <View style={styles.servingCopy}><Text style={styles.servingName}>{servingText.label}</Text><Text style={styles.servingGrams}>{servingText.metric}{remembered ? ' · 上次份量' : ''}</Text></View>
        <View style={styles.stepper}><Pressable onPress={() => { setMassText(null); setServings((value) => Math.max(0.25, Math.round((value - 0.5) * 4) / 4 || 0.25)); }} style={styles.stepButton}><Icon name="minus" color={colors.brand} size={16} /></Pressable><Text style={styles.servingValue}>{servings}</Text><Pressable onPress={() => { setMassText(null); setServings((value) => Math.min(10, value + 0.5)); }} style={styles.stepButton}><Icon name="plus" color={colors.brand} size={16} /></Pressable></View>
      </Card>
      <View style={styles.chips}>{[0.5, 1, 1.5, 2].map((value) => <Pressable key={value} onPress={() => { setMassText(null); setServings(value); }} style={[styles.chip, servings === value && styles.chipActive]}><Text style={[styles.chipText, servings === value && styles.chipTextActive]}>{value === 0.5 ? '半份' : `${value} 份`}</Text></Pressable>)}</View>
      <View style={styles.massRow}>
        <Text style={styles.shareHint}>或直接输入</Text>
        <TextInput
          value={massText ?? String(massFromServings(food, servings))}
          onFocus={() => setMassText(String(massFromServings(food, servings)))}
          onBlur={() => setMassText(null)}
          onChangeText={(value) => {
            setMassText(value);
            const parsed = Number(value.replace(',', '.'));
            if (Number.isFinite(parsed) && parsed > 0) setServings(servingsFromMass(food, parsed));
          }}
          keyboardType="decimal-pad"
          style={styles.massInput}
          accessibilityLabel={massUnit === 'ml' ? '毫升' : '克数'}
        />
        <Text style={styles.massUnit}>{massUnit}</Text>
      </View>
    </View>

    {showOil ? <View style={styles.section}><Text style={styles.sectionLabel}>用油</Text><View style={styles.chips}>{oilLevels.map((level) => <Pressable key={level} onPress={() => setOilLevel(level)} style={[styles.chip, oilLevel === level && styles.chipActive]}><Text style={[styles.chipText, oilLevel === level && styles.chipTextActive]}>{oilLevelLabels[level]}</Text></Pressable>)}</View></View> : null}

    {sharedDish ? <View style={styles.section}><Text style={styles.sectionLabel}>合菜分食</Text><Card style={styles.shareCard}>
      <View style={styles.servingCard}>
        <View style={styles.servingCopy}><Text style={styles.servingName}>几个人一起吃</Text></View>
        <View style={styles.stepper}><Pressable onPress={() => changePeople(sharedWith - 1)} style={styles.stepButton}><Icon name="minus" color={colors.brand} size={16} /></Pressable><Text style={styles.servingValue}>{sharedWith}</Text><Pressable onPress={() => changePeople(sharedWith + 1)} style={styles.stepButton}><Icon name="plus" color={colors.brand} size={16} /></Pressable></View>
      </View>
      {sharedWith > 1 ? <>
        <Text style={styles.shareHint}>我吃了大约</Text>
        <View style={styles.portionGrid}>{portionChoices.map((choice) => <Pressable key={choice.label} onPress={() => setPortionShare(choice.value)} style={[styles.portionChip, Math.abs(portionShare - choice.value) < 0.02 && styles.chipActive]}><Text style={[styles.chipText, Math.abs(portionShare - choice.value) < 0.02 && styles.chipTextActive]}>{choice.label}</Text></Pressable>)}</View>
      </> : <Text style={styles.shareHint}>一桌人分一盘菜时，调人数就会按你吃到的份额折算。</Text>}
    </Card></View> : <Pressable onPress={() => setShowShare(true)}><Text style={styles.linkText}>和别人分着吃？</Text></Pressable>}

    <View style={styles.section}><Text style={styles.sectionLabel}>记到</Text><View style={styles.meals}>{meals.map((item) => <Pressable key={item} onPress={() => setMeal(item)} style={[styles.meal, meal === item && styles.mealActive]}><Text style={[styles.mealText, meal === item && styles.mealTextActive]}>{mealLabels[item]}</Text></Pressable>)}</View></View>

    {estimate ? <Card style={styles.estimateCard}>
      <View style={styles.between}><Text style={styles.sectionLabel}>里面有什么</Text><Text style={styles.sourceDate}>整盘出锅约 {estimate.yieldGrams} g</Text></View>
      <PartsBar parts={estimate.ingredients.map((item) => ({ label: item.nameZh, value: item.grams, color: ingredientColor(foodIndex[item.foodId]?.category) }))} />
      <View style={styles.ingredients}>{estimate.ingredients.map((item) => (
        <View key={`${item.foodId}-${item.nameZh}`} style={styles.ingredient}><View style={[styles.ingredientDot, { backgroundColor: ingredientColor(foodIndex[item.foodId]?.category) }]} /><Text style={styles.ingredientText}>{item.nameZh}</Text><Text style={styles.ingredientGrams}>{item.grams}g</Text></View>
      ))}</View>
      <Reveal label="这和上面的数字什么关系？">上面的能量用的是目录值（{formatEnergyPair(catalogServing.energyKcal)} 一份）；这里是按生食材重量加起来再摊到出锅重量的估算，整盘约 {formatEnergyPair(estimate.wholeDish.energyKcal)}，仅供对照。{estimate.note ? ` ${estimate.note}。` : ''}</Reveal>
    </Card> : null}

    {generic ? <Card style={styles.estimateCard}>
      <Text style={styles.sectionLabel}>和普通的{displayFoodName(generic).replace(/[（(].*$/, '')}比（每 100 {massUnit}）</Text>
      {([
        ['能量', food.nutrientsPer100g.energyKcal, generic.nutrientsPer100g.energyKcal, nutrientColors.energy, 'kcal'],
        ['糖', food.nutrientsPer100g.sugarG, generic.nutrientsPer100g.sugarG, nutrientColors.sugar, 'g'],
        ['钠', food.nutrientsPer100g.sodiumMg, generic.nutrientsPer100g.sodiumMg, nutrientColors.sodium, 'mg'],
        ['蛋白质', food.nutrientsPer100g.proteinG, generic.nutrientsPer100g.proteinG, nutrientColors.protein, 'g'],
      ] as const).filter(([, a, b]) => a != null && b != null).map(([label, a, b, color, unit]) => {
        const max = Math.max(a as number, b as number, 0.001);
        return <View key={label} style={styles.vsRow}>
          <Text style={styles.vsLabel}>{label}</Text>
          <View style={styles.flex}>
            <View style={styles.vsLine}><View style={styles.flex}><ShareBar share={(a as number) / max} color={color} /></View><Text style={styles.vsValue}>{formatNumber(a as number, unit === 'mg' ? 0 : 1)}</Text></View>
            <View style={styles.vsLine}><View style={styles.flex}><ShareBar share={(b as number) / max} color={colors.border} /></View><Text style={styles.vsValueMuted}>{formatNumber(b as number, unit === 'mg' ? 0 : 1)}</Text></View>
          </View>
        </View>;
      })}
      <Text style={styles.sourceDate}>上条：这件商品 · 下条：{displayFoodName(generic)}（官方库）</Text>
    </Card> : null}

    <Pressable onPress={() => setShowTable((value) => !value)} style={styles.fold}>
      <Text style={styles.sectionLabel}>完整营养表</Text><Icon name="chevronDown" color={colors.inkMuted} size={18} />
    </Pressable>
    {showTable ? <Card>
      <View style={styles.nutrientGrid}>
        {([
          ['能量', displayNutrients.energyKcal == null ? null : displayNutrients.energyKcal * 4.184, 'kJ'],
          ['能量', displayNutrients.energyKcal, 'kcal'],
          ['蛋白质', displayNutrients.proteinG, 'g'],
          ['脂肪', displayNutrients.fatG, 'g'],
          ['饱和脂肪', displayNutrients.saturatedFatG, 'g'],
          ['碳水', displayNutrients.carbsG, 'g'],
          ['糖', displayNutrients.sugarG, 'g'],
          ['膳食纤维', displayNutrients.fibreG, 'g'],
          ['钠', displayNutrients.sodiumMg, 'mg'],
        ] as const).map(([label, value, unit]) => <View key={`${label}-${unit}`} style={styles.nutrient}><Text style={styles.nutrientLabel}>{label}</Text><Text style={styles.nutrientValue}>{value == null ? '暂无' : <>{formatNumber(value, unit === 'g' ? 1 : 0)}<Text style={styles.nutrientUnit}>{` ${unit}`}</Text></>}</Text></View>)}
      </View>
      <Text style={styles.sourceDate}>{per100 ? (massUnit === 'ml' ? '每 100 ml' : '每 100 g') : '这一份'} · {displaySourceLabel(food.source)} · 更新 {food.source.updatedAt}</Text>
    </Card> : null}

    <Pressable onPress={() => setShowSources((value) => !value)} style={styles.fold}>
      <Text style={styles.sectionLabel}>来源{food.barcode ? '与条码' : ''}{sources.length > 1 ? ` · ${sources.length} 个` : ''}</Text><Icon name="chevronDown" color={colors.inkMuted} size={18} />
    </Pressable>
    {showSources ? <View style={styles.section}>
      {food.barcode ? <BarcodeView code={food.barcode} /> : null}
      {sources.map((item) => {
        const active = item.id === food.id;
        const values = item.nutrientsPer100g;
        return <Pressable key={item.id} onPress={() => setActiveId(item.id)} style={[styles.sourceChoice, active && styles.sourceChoiceActive]}>
          <View style={styles.sourceHeader}><Text style={styles.sourceLabel}>{shortSourceTitle(item)}</Text><SourceMark kind={sourceKind(item)} showLabel /></View>
          <Text style={styles.sourceText}>{displayFoodName(item) !== item.nameEn ? `${displayFoodName(item)} · ${item.nameEn}` : item.nameEn}</Text>
          <Text style={styles.sourceDate}>每100{servingMassUnit(item)}：{formatEnergyPair(values.energyKcal)} · 蛋白质 {formatNumber(values.proteinG, 1)}g · 钠 {formatNumber(values.sodiumMg)}mg</Text>
          {item.brand ? <Text style={styles.sourceDate}>品牌：{item.brand}{item.stores?.length ? ` · 有售：${item.stores.map((store) => store === 'woolworths' ? 'Woolworths' : 'Coles').join(' / ')}` : ''}</Text> : null}
          {active ? <Text style={styles.sourceDate}>{displaySourceLabel(item.source)} · {confidenceLabels[item.source.confidence]}{status !== 'unseen' ? ` · ${catalogStatusLabels[status]}` : ''}</Text> : null}
        </Pressable>;
      })}
      {food.barcode && (food.tags.includes('supermarket') || food.source.dataset === 'open-food-facts') && !FOOD_PHOTOS[food.id] ? <Text style={styles.sourceDate}>包装图来自 Open Food Facts 社区，不是超市官方商品图。</Text> : null}
      {(food.source.confidence === 'estimate' || showOil) ? <Text style={styles.estimateNote}>这是个人摄入估算。用油、酱汁和实际夹取量都会改变结果。</Text> : null}
      {status !== 'unseen' ? <TextButton label={status === 'verified' ? '取消本机核对' : '标记为已核对（本机确认，不是官方审核）'} onPress={() => toggleVerified(food.id)} /> : null}
    </View> : null}

    <View style={styles.actions}>
      <Pill icon="pen" label={overlays.some((item) => item.foodId === food.id) ? '已改正 · 再改' : '改正这条'} onPress={() => router.push({ pathname: '/overlay', params: { id: food.id } })} />
      <Pill icon="chart" label="比一比" onPress={() => router.push({ pathname: '/compare', params: { left: food.nameZh } })} />
      {supermarketSearchLinks(food.barcode || food.nameEn || food.nameZh).map((item) => (
        <Pill key={item.id} icon="cart" label={item.label} onPress={() => { void Linking.openURL(item.url); }} />
      ))}
      {officialSourceLinks({
        dataset: food.source.dataset,
        externalId: food.source.externalId,
        barcode: food.barcode,
        overseasExternalId: food.overseasReference?.externalId,
        sourceUrl: food.source.url,
      }).map((item) => (
        <Pill key={item.id} icon="shield" label={item.label} onPress={() => { void Linking.openURL(item.url); }} />
      ))}
    </View>
  </Screen>;
}

function ingredientColor(category: string | undefined): string {
  switch (category) {
    case 'vegetable': case 'fruit': return nutrientColors.fibre;
    case 'protein': case 'dairy': return nutrientColors.protein;
    case 'staple': return '#D9B45A';
    case 'condiment': return nutrientColors.fat;
    default: return colors.border;
  }
}

const styles = StyleSheet.create({
  flex: { flex: 1 }, between: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: spacing.sm },
  donutValue: { color: colors.ink, fontSize: 18, fontWeight: '900' }, donutLabel: { color: colors.inkMuted, fontSize: 10, fontWeight: '700' },
  shares: { flexDirection: 'row', gap: spacing.md }, shareCell: { flex: 1, gap: 4 }, shareValue: { color: colors.ink, fontSize: 15, fontWeight: '800' },
  fold: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: spacing.sm },
  ingredients: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  ingredient: { flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: colors.surfaceMuted, borderRadius: radii.pill, paddingHorizontal: 10, paddingVertical: 6 },
  ingredientDot: { width: 8, height: 8, borderRadius: 4 }, ingredientText: { color: colors.ink, fontSize: 13, fontWeight: '700' }, ingredientGrams: { color: colors.inkMuted, fontSize: 12 },
  vsRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md }, vsLabel: { width: 44, color: colors.ink, fontSize: 13, fontWeight: '700' },
  vsLine: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginVertical: 2 }, vsValue: { width: 46, textAlign: 'right', color: colors.ink, fontSize: 12, fontWeight: '800' }, vsValueMuted: { width: 46, textAlign: 'right', color: colors.inkMuted, fontSize: 12 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, paddingBottom: spacing.lg }, subRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, flexWrap: 'wrap' },
  summary: { gap: spacing.lg }, summaryTop: { flexDirection: 'row', alignItems: 'center', gap: spacing.lg },
  summaryLabel: { color: colors.inkMuted, fontSize: 12, fontWeight: '700' }, summaryEnergy: { color: colors.ink, fontSize: 36, fontWeight: '900', letterSpacing: -1 },
  summaryUnit: { color: colors.inkMuted, fontSize: 14, fontWeight: '700', letterSpacing: 0 },
  toggle: { alignSelf: 'flex-start', marginTop: 6, paddingHorizontal: 10, paddingVertical: 5, borderRadius: radii.pill, backgroundColor: colors.surfaceMuted }, toggleText: { color: colors.brandDark, fontSize: 12, fontWeight: '700' },
  macroRow: { flexDirection: 'row', gap: spacing.sm }, macroCell: { flex: 1, backgroundColor: colors.surfaceMuted, borderRadius: radii.sm, padding: spacing.sm, gap: 2 },
  macroValue: { color: colors.ink, fontSize: 16, fontWeight: '800' },
  linkText: { color: colors.brand, fontSize: 13, fontWeight: '800' }, sourceToggle: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  heading: { gap: 5 }, titleRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm }, title: { color: colors.ink, fontSize: 26, fontWeight: '800', letterSpacing: -0.6, flexShrink: 1 }, subtitle: { color: colors.inkMuted, fontSize: 12, lineHeight: 17 }, stateTag: { color: colors.inkMuted, fontSize: 12, fontWeight: '600', borderWidth: StyleSheet.hairlineWidth, borderColor: colors.border, borderRadius: radii.pill, paddingHorizontal: 7, paddingVertical: 1 }, favoriteButton: { marginLeft: 'auto', width: 38, height: 38, alignItems: 'center', justifyContent: 'center', borderRadius: radii.pill, backgroundColor: colors.amberSoft }, favoriteText: { color: colors.amber, fontSize: 12, fontWeight: '700' },
  sourceChoice: { backgroundColor: colors.surface, borderRadius: radii.md, padding: spacing.lg, gap: 4, borderWidth: 1, borderColor: colors.border },
  sourceChoiceActive: { borderColor: colors.brand, backgroundColor: colors.brandSoft },
  estimateCard: { backgroundColor: colors.surface, gap: 6 }, estimateEnergy: { color: colors.brandDark, fontSize: 13, fontWeight: '700', marginTop: 2 }, sourceHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: spacing.sm, gap: spacing.sm }, sourceLabel: { color: colors.brandDark, fontSize: 12, fontWeight: '800', flex: 1 },
  region: { color: colors.brand, fontSize: 11, fontWeight: '800' }, sourceText: { color: colors.ink, fontSize: 13, lineHeight: 20 }, sourceDate: { color: colors.inkMuted, fontSize: 10, marginTop: spacing.sm },
  section: { gap: spacing.sm }, sectionLabel: { color: colors.ink, fontSize: 15, fontWeight: '700' },
  servingCard: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.md },
  shareCard: { gap: spacing.md },
  servingCopy: { flex: 1, minWidth: 0, paddingRight: spacing.sm },
  servingName: { color: colors.ink, fontSize: 16, fontWeight: '700' }, servingGrams: { color: colors.inkMuted, fontSize: 12, marginTop: 3 },
  massRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  massInput: { minHeight: 44, minWidth: 96, borderWidth: 1, borderColor: colors.border, borderRadius: radii.sm, paddingHorizontal: spacing.md, color: colors.ink, backgroundColor: colors.surface, fontSize: 16, fontWeight: '700' },
  massUnit: { color: colors.ink, fontSize: 14, fontWeight: '700' },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, flexShrink: 0 },
  stepButton: { width: 38, height: 38, borderRadius: radii.pill, backgroundColor: colors.brandSoft, alignItems: 'center', justifyContent: 'center' }, servingValue: { minWidth: 28, color: colors.ink, fontSize: 17, fontWeight: '800', textAlign: 'center' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  portionGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  chip: { paddingHorizontal: 14, paddingVertical: 10, borderRadius: radii.pill, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border },
  portionChip: { width: '31%', paddingVertical: 10, borderRadius: radii.pill, backgroundColor: colors.surfaceMuted, borderWidth: 1, borderColor: colors.border, alignItems: 'center' },
  chipActive: { backgroundColor: colors.brand, borderColor: colors.brand },
  chipText: { color: colors.inkMuted, fontSize: 13, fontWeight: '700' }, chipTextActive: { color: colors.white },
  shareHint: { color: colors.inkMuted, fontSize: 12, fontWeight: '600', lineHeight: 18 },
  meals: { flexDirection: 'row', gap: spacing.sm }, meal: { flex: 1, paddingVertical: 11, borderRadius: radii.sm, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, alignItems: 'center' }, mealActive: { backgroundColor: colors.brand, borderColor: colors.brand },
  mealText: { color: colors.inkMuted, fontSize: 13, fontWeight: '600' }, mealTextActive: { color: colors.white }, nutrientGrid: { flexDirection: 'row', flexWrap: 'wrap', marginTop: spacing.md, rowGap: spacing.lg },
  nutrient: { width: '33.333%', gap: 4 }, nutrientLabel: { color: colors.inkMuted, fontSize: 11 }, nutrientValue: { color: colors.ink, fontSize: 18, fontWeight: '800' }, nutrientUnit: { color: colors.inkMuted, fontSize: 10, fontWeight: '500' },
  estimateNote: { color: colors.amber, fontSize: 12, lineHeight: 19, backgroundColor: colors.amberSoft, padding: spacing.md, borderRadius: radii.sm }, notFound: { color: colors.red, fontSize: 14, textAlign: 'center' },
});
