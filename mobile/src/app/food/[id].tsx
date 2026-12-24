import { getCurrentPlace } from '@/services/nearby-places';
import { visibleStateTags } from '@/domain/food-state';
import * as Linking from 'expo-linking';
import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { FoodHero } from '@/components/food-thumb';
import { OutdatedEntriesNotice } from '@/components/outdated-entries-notice';
import { FOOD_PHOTOS } from '@/data/food-images';
import { Icon } from '@/components/icons';
import { Card, PrimaryButton, Screen, TextButton, Title } from '@/components/ui';
import { BarcodeView, Donut, MacroBar, PartsBar, Pill, Reveal, ShareBar, SourceMark } from '@/components/viz';
import { sourceKind } from '@/domain/source-kind';
import { colors, nutrientColors, overview, radii, spacing } from '@/constants/theme';
import { packagedFoods } from '@/data/packaged-foods';
import { foods as seedFoods } from '@/data/seed-foods';
import { useFoodRepository } from '@/data/food-repository-context';
import { statusForFood } from '@/data/catalog-constants';
import { catalogReferenceIds, dishReferences, dishReferenceValue, type DishReferenceValue } from '@/data/dish-references';
import { pickRepresentative, shortSourceTitle, sourcePriority } from '@/domain/catalog-groups';
import {
  applyOilLevel, compositionEstimate, dateKeyToRecordedAt, defaultPortionShare, displayFoodName, displaySourceLabel,
  foodSupportsOilLevel, formatEnergy, formatEnergyPair, formatNumber, massFromServings, nutrientsForServing,
  portionChoices, scaleNutrients, servingMassUnit, servingsFromMass, suggestedMealSlot,
} from '@/domain/nutrition';
import { useI18n } from '@/i18n/use-i18n';
import { useDiary, useKitchen, usePersonalFoods, useProfile } from '@/store/nutrition-store';
import { upsertEnglishDraft, useEnglishDraft } from '@/services/english-draft';
import { describeServing } from '@/domain/units';
import { officialSourceLinks, supermarketSearchLinks } from '@/domain/external-links';
import type { AppLanguage, CatalogStatus, Food, FoodSource, MealType, OilLevel } from '@/types/nutrition';
import type { MessageKey } from '@/i18n/messages';
import { chromeStyles } from '@/components/chrome';

const meals: MealType[] = ['breakfast', 'lunch', 'dinner', 'snack'];
const oilLevels: OilLevel[] = ['light', 'normal', 'restaurant'];

const COMPOSITION_NOTES_EN: Record<string, string> = {
  '2 个鸡蛋 + 2 个番茄的家常量': 'A home serve of 2 eggs and 2 tomatoes',
  '清汤按无能量计': 'Clear broth counted as zero energy',
  '约 12 个': 'About 12 pieces',
  '约 6 个': 'About 6 pieces',
  '鸡油饭按米饭加少量油估算': 'Chicken-fat rice estimated as rice plus a little oil',
  '腊肠以瘦猪肉近似，脂肪偏低估': 'Chinese sausage approximated as lean pork, so fat may be low',
  '茄子吸油，油量取家常偏多': 'Eggplant soaks up oil; a generous home amount is used',
  '挂糊油炸后的吸油量按 20 g 估': 'Batter-fried oil uptake estimated at 20 g',
  '按可食部分（去骨）估': 'Estimated from the edible, boneless portion',
  '咖喱块以酱料近似，脂肪可能偏低': 'Curry cubes approximated as sauce, so fat may be low',
  '部分油脂炖出，按全部计入（偏高）': 'Some fat renders out; all of it is still counted (on the high side)',
  '皮蛋以鸡蛋营养近似': 'Century egg approximated with chicken-egg nutrients',
  '约 2 条，油炸': 'About 2 pieces, deep-fried',
  '约 4 个': 'About 4 pieces',
  '蛋液加温水蒸，出锅重量大于蛋液': 'Steamed with water, so the cooked weight is higher than the egg mix',
  '汤水按无能量计': 'Soup liquid counted as zero energy',
  '木耳以蘑菇近似': 'Wood ear approximated as mushroom',
  '按可食部分估': 'Estimated from the edible portion',
  '按可食部分估；姜葱油蘸料算入': 'Estimated from the edible portion; ginger-shallot oil is included',
  '传统过油做法会更油': 'A traditional oil-blanch method would be oilier',
  '香菇以蘑菇近似': 'Shiitake approximated as mushroom',
  '芝麻酱以花生近似': 'Sesame paste approximated as peanut',
  '调料包以酱油近似，钠可能更高': 'Seasoning packet approximated as soy sauce; sodium may be higher',
  '孜然羊肉做法': 'Cumin lamb method',
  '花生酱以花生近似': 'Peanut butter approximated as peanut',
};

export function generateStaticParams() {
  return [...seedFoods, ...packagedFoods].map((food) => ({ id: food.id }));
}

export default function FoodDetailScreen() {
  const { id, dateKey, replaceEntryId, servings: servingsParam, restaurant: restaurantParam, place: placeParam, draft: draftParam } = useLocalSearchParams<{ id: string; dateKey?: string; replaceEntryId?: string; servings?: string; restaurant?: string; place?: string; draft?: string }>();
  const presetServings = Number(Array.isArray(servingsParam) ? servingsParam[0] : servingsParam);
  const fromRestaurant = restaurantParam === '1';
  const { addEntry, updateEntry, portionMemory, entries } = useDiary();
  const { customFoods, favouriteFoodIds, verifiedFoodIds, toggleFavourite, toggleVerified } = usePersonalFoods();
  const { overlays, recordPlaceVisit } = useKitchen();
  const foods = useFoodRepository();
  const { t, language, locale } = useI18n();
  const draftItems = useEnglishDraft();
  const targetDateKey = Array.isArray(dateKey) ? dateKey[0] : dateKey;
  const copy = language === 'en' ? {
    notFound: 'This food record could not be found.',
    unfavourite: 'Remove from frequent foods',
    favourite: 'Save as a frequent food',
    ofToday: 'of today',
    per100ml: 'Per 100 ml',
    per100g: 'Per 100 g',
    viewServe: 'Show this serve',
    viewPer100ml: 'Show per 100 ml',
    viewPer100g: 'Show per 100 g',
    fibreShort: 'Fibre',
    todayShare: (pct: number) => `Today ${pct}%`,
    unknown: 'No data',
    howMuch: 'How much',
    lastPortion: 'Last portion',
    halfServe: 'Half serve',
    nServes: (value: number) => `${value} ${value === 1 ? 'serve' : 'serves'}`,
    orType: 'Or type the amount',
    millilitres: 'Millilitres',
    gramsAmount: 'Grams',
    oil: 'Oil',
    shareDish: 'Share a dish',
    howManyPeople: 'How many people are sharing',
    iAteAbout: 'I ate about',
    shareHint: 'When a table shares a plate, change the headcount to scale your share.',
    sharePrompt: 'Sharing with others?',
    logTo: 'Log to',
    whatsInside: 'What’s in it',
    yieldAbout: (grams: number) => `Cooked dish about ${grams} g`,
    referenceTitle: (ours: string) => `Checked against published values (this dish: ${ours} / 100 g)`,
    referenceNote: 'Same kind of dish from AUSNUT or USDA survey recipes, or samples analysed by Taiwan FDA (open data, see Privacy). Ours stays within 35% of them; recipes differ, so they will not match exactly.',
    estimateRelation: 'How does this relate to the numbers above?',
    estimateBody: (catalog: string, whole: string, note: string) => `The numbers above come from these ingredients: raw weights added up, salt and sauces included, then spread over the cooked yield. One serve is ${catalog}; the whole dish is about ${whole}. Your oil, salt and portion can move it either way.${note}`,
    compareGeneric: (name: string, unit: string) => `Compared with plain ${name} (per 100 ${unit})`,
    compareLegend: (name: string) => `Top: this product · Bottom: ${name} (official library)`,
    fullTable: 'Full nutrition table',
    thisServe: 'This serve',
    updated: (date: string) => `Updated ${date}`,
    sources: 'Sources',
    andBarcode: ' and barcode',
    sourceCount: (count: number) => ` · ${count}`,
    per100Line: (unit: string, energy: string, protein: string, sodium: string) => `Per 100 ${unit}: ${energy} · Protein ${protein}g · Sodium ${sodium}mg`,
    brand: 'Brand',
    soldAt: 'Sold at',
    packPhoto: 'The pack photo comes from the Open Food Facts community, not an official supermarket image.',
    estimateNote: 'This is a personal intake estimate. Oil, sauce and the amount you actually take all change the result.',
    unverify: 'Clear on-device check',
    markVerified: 'Mark as checked (on-device confirmation, not an official review)',
    corrected: 'Corrected · edit again',
    officialAusnut: 'Official AU AUSNUT',
    officialAfcd: 'Official AU AFCD',
    usdaCompare: 'US comparison USDA',
    supermarketPack: 'Supermarket pack',
    restaurantOfficial: 'Restaurant official',
    myEntry: 'My entry',
    homeEstimate: 'Home estimate',
    commonRef: 'Common reference',
    viewOff: 'View on Open Food Facts',
    viewUsda: 'View on USDA FoodData Central',
    openAfcd: 'Open the FSANZ AFCD database',
    openChain: 'Open the restaurant nutrition table',
    openAusnut: 'Open the FSANZ AUSNUT database',
    viewUsdaRef: 'View the USDA overseas comparison page',
  } : {
    notFound: '找不到这条食物记录。',
    unfavourite: '取消常吃',
    favourite: '设为常吃',
    ofToday: '占今天',
    per100ml: '每 100 ml',
    per100g: '每 100 g',
    viewServe: '看这一份',
    viewPer100ml: '看每 100 ml',
    viewPer100g: '看每 100 g',
    fibreShort: '纤维',
    todayShare: (pct: number) => `今日 ${pct}%`,
    unknown: '暂无',
    howMuch: '吃了多少',
    lastPortion: '上次份量',
    halfServe: '半份',
    nServes: (value: number) => `${value} 份`,
    orType: '或直接输入',
    millilitres: '毫升',
    gramsAmount: '克数',
    oil: '用油',
    shareDish: '合菜分食',
    howManyPeople: '几个人一起吃',
    iAteAbout: '我吃了大约',
    shareHint: '一桌人分一盘菜时，调人数就会按你吃到的份额折算。',
    sharePrompt: '和别人分着吃？',
    logTo: '记到',
    whatsInside: '里面有什么',
    yieldAbout: (grams: number) => `整盘出锅约 ${grams} g`,
    referenceTitle: (ours: string) => `对照公开数据（这道菜每 100 g ${ours}）`,
    referenceNote: '同类菜来自澳洲 AUSNUT、美国 USDA 的调查配方，或台湾食药署的实测样品（开放数据，见隐私说明）。这里的估算与它们相差不超过 35%；做法不同，不会完全一致。',
    estimateRelation: '这和上面的数字什么关系？',
    estimateBody: (catalog: string, whole: string, note: string) => `上面的数字就是由这些食材算出来的：把生食材（含盐和酱料）的重量加起来，再摊到出锅重量。一份 ${catalog}，整盘约 ${whole}。你家的油、盐和份量会让它偏高或偏低。${note}`,
    compareGeneric: (name: string, unit: string) => `和普通的${name}比（每 100 ${unit}）`,
    compareLegend: (name: string) => `上条：这件商品 · 下条：${name}（官方库）`,
    fullTable: '完整营养表',
    thisServe: '这一份',
    updated: (date: string) => `更新 ${date}`,
    sources: '来源',
    andBarcode: '与条码',
    sourceCount: (count: number) => ` · ${count} 个`,
    per100Line: (unit: string, energy: string, protein: string, sodium: string) => `每100${unit}：${energy} · 蛋白质 ${protein}g · 钠 ${sodium}mg`,
    brand: '品牌',
    soldAt: '有售',
    packPhoto: '包装图来自 Open Food Facts 社区，不是超市官方商品图。',
    estimateNote: '这是个人摄入估算。用油、酱汁和实际夹取量都会改变结果。',
    unverify: '取消本机核对',
    markVerified: '标记为已核对（本机确认，不是官方审核）',
    corrected: '已改正 · 再改',
    officialAusnut: '澳洲官方 AUSNUT',
    officialAfcd: '澳洲官方 AFCD',
    usdaCompare: '美国对照 USDA',
    supermarketPack: '超市包装',
    restaurantOfficial: '餐馆官方',
    myEntry: '我录入的',
    homeEstimate: '家常估算',
    commonRef: '常见参考',
    viewOff: '在 Open Food Facts 查看',
    viewUsda: '在 USDA FoodData Central 查看',
    openAfcd: '打开 FSANZ AFCD 资料库',
    openChain: '打开店家公布的营养表',
    openAusnut: '打开 FSANZ AUSNUT 资料库',
    viewUsdaRef: '查看 USDA 海外对照页',
  };
  const members = useMemo(() => foods.cluster(id, customFoods), [customFoods, foods, id]);
  const foodIndex = useMemo(() => foods.getByIds([
    id,
    ...members.flatMap((food) => [food.id, ...(food.composition?.ingredients.map((item) => item.foodId) ?? []), ...catalogReferenceIds(food.id)]),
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
  const [showNutrition, setShowNutrition] = useState(false);
  const draftItem = food ? draftItems.find((item) => item.foodId === food.id) : undefined;
  const [draftReady, setDraftReady] = useState(false);
  if (language === 'en' && draftItem && !draftReady) {
    setDraftReady(true);
    setServings(draftItem.servings);
    setMeal(draftItem.meal);
    if (draftItem.oilLevel) setOilLevel(draftItem.oilLevel);
    if (draftItem.sharedWith) setSharedWith(draftItem.sharedWith);
    if (draftItem.portionShare) setPortionShare(draftItem.portionShare);
  }
  const showOil = food ? foodSupportsOilLevel(food) : false;
  const massUnit = food ? servingMassUnit(food) : 'g';
  const titleFood = language === 'en'
    ? (members.find((item) => item.nameEn && item.nameEn !== item.nameZh) ?? food)
    : (members.find((item) => /[\u4e00-\u9fff]/.test(item.nameZh) && item.nameZh !== item.nameEn) ?? food);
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
    const core = displayFoodName(food, language).replace(/[（(].*$/, '').replace(/^.*\s/, '').trim();
    if (core.length < 2) return null;
    return foods.search({ query: core, source: 'official', limit: 6 }).find((item) => item.id !== food.id && sourceKind(item) === 'official' && item.category === food.category) ?? null;
  }, [food, foods, kind, language]);

  if (!food || !nutrients || !displayNutrients) return <Screen><Card><Text style={styles.notFound}>{copy.notFound}</Text></Card></Screen>;
  const status = statusForFood(food.id, entries, verifiedFoodIds);
  const estimate = compositionEstimate(food, foodIndex);
  const references = (food.composition ? dishReferences[food.id] ?? [] : []).map((refId) => dishReferenceValue(refId, foodIndex)).filter((item): item is DishReferenceValue => Boolean(item));
  const catalogServing = nutrientsForServing(food, 1);
  const draftMode = language === 'en' && draftParam === '1' && !replaceEntryId;
  const save = () => {
    const payload = {
      foodId: food.id,
      servings,
      meal,
      oilLevel: showOil ? oilLevel : undefined,
      sharedWith,
      portionShare,
      recordedAt: targetDateKey ? dateKeyToRecordedAt(targetDateKey) : undefined,
    };
    const replaceId = Array.isArray(replaceEntryId) ? replaceEntryId[0] : replaceEntryId;
    if (replaceId) updateEntry(replaceId, payload);
    else if (draftMode) {
      upsertEnglishDraft({
        foodId: food.id,
        servings,
        meal,
        dateKey: targetDateKey,
        oilLevel: showOil ? oilLevel : undefined,
        sharedWith,
        portionShare,
      });
      router.back();
      return;
    } else addEntry({ ...payload, dateKey: targetDateKey });
    const place = placeParam === '1' ? getCurrentPlace() : null;
    if (place && !replaceId) recordPlaceVisit(place, food.id, servings);
    router.replace(targetDateKey ? { pathname: '/(tabs)/log', params: { dateKey: targetDateKey } } : '/(tabs)');
  };
  const changePeople = (next: number) => {
    const people = Math.min(8, Math.max(1, next));
    setSharedWith(people);
    setPortionShare(defaultPortionShare(people));
  };

  const servingText = describeServing(food, servings, language);
  const sharedDish = food.category === 'mixed' || Boolean(food.composition) || showShare;
  const energyLabel = profile.energyUnit === 'kj' ? 'kJ' : 'kcal';
  const energyValue = displayNutrients.energyKcal == null ? null : profile.energyUnit === 'kj' ? displayNutrients.energyKcal * 4.184 : displayNutrients.energyKcal;
  const shownName = displayFoodName(titleFood ?? food, language);
  const otherName = language === 'en'
    ? (food.nameZh && food.nameZh !== shownName ? food.nameZh : null)
    : (food.nameEn !== shownName ? food.nameEn : null);
  const per100Label = massUnit === 'ml' ? copy.per100ml : copy.per100g;
  const mealName = t(meal);
  const footerLabel = replaceEntryId
    ? t('foodReplace', { meal: mealName })
    : draftMode
      ? `${t('savePortion')} · ${formatEnergy(nutrients.energyKcal, profile.energyUnit, 0, language)}`
      : `${t('foodAdd', { meal: mealName })} · ${formatEnergy(nutrients.energyKcal, profile.energyUnit, 0, language)}`;
  const estimateNote = estimate?.note
    ? ` ${language === 'en' ? (COMPOSITION_NOTES_EN[estimate.note] ?? estimate.note) : estimate.note}${language === 'en' ? '.' : '。'}`
    : '';

  if (language === 'en') {
    return <Screen footer={<PrimaryButton label={footerLabel} onPress={save} />}>
      <FoodHero food={food} />
      <View style={styles.enHead}>
        <View style={styles.flex}>
          <Title style={styles.enTitle}>{shownName}</Title>
          <Text style={styles.enSource}>{localizedShortSource(food, language, copy)}</Text>
        </View>
        <Pressable onPress={() => toggleFavourite(food.id)} style={styles.favoriteButton} hitSlop={6} accessibilityLabel={favouriteFoodIds.includes(food.id) ? copy.unfavourite : copy.favourite}><Icon name="star" color={colors.amber} size={18} filled={favouriteFoodIds.includes(food.id)} /></Pressable>
      </View>
      <View style={styles.enStepper}>
        <Pressable onPress={() => { setMassText(null); setServings((value) => Math.max(0.25, Math.round((value - 0.5) * 4) / 4 || 0.25)); }} style={styles.enStep}><Icon name="minus" color={overview.brand} size={18} /></Pressable>
        <View style={styles.enStepCopy}>
          <Text style={styles.enServe}>{servingText.label}</Text>
          <Text style={styles.enMetric}>{servingText.metric}</Text>
        </View>
        <Pressable onPress={() => { setMassText(null); setServings((value) => Math.min(10, value + 0.5)); }} style={styles.enStep}><Icon name="plus" color={overview.brand} size={18} /></Pressable>
      </View>
      <View style={styles.enEnergy}><Text style={styles.enEnergyLabel}>Energy</Text><Text style={styles.enEnergyValue}>{formatEnergy(nutrients.energyKcal, profile.energyUnit, 0, language)}</Text></View>
      {showOil ? <View style={styles.section}><Text style={styles.sectionLabel}>{copy.oil}</Text><View style={styles.chips}>{oilLevels.map((level) => <Pressable key={level} onPress={() => setOilLevel(level)} style={[styles.chip, oilLevel === level && styles.chipActive]}><Text style={[styles.chipText, oilLevel === level && styles.chipTextActive]}>{oilLevelLabel(level, t)}</Text></Pressable>)}</View></View> : null}
      {sharedDish ? <View style={styles.section}><Text style={styles.sectionLabel}>{copy.shareDish}</Text>
        <View style={styles.enStepper}>
          <Pressable onPress={() => changePeople(sharedWith - 1)} style={styles.enStep}><Icon name="minus" color={overview.brand} size={18} /></Pressable>
          <Text style={styles.enPeople}>{copy.howManyPeople}: {sharedWith}</Text>
          <Pressable onPress={() => changePeople(sharedWith + 1)} style={styles.enStep}><Icon name="plus" color={overview.brand} size={18} /></Pressable>
        </View>
        {sharedWith > 1 ? <View style={styles.chips}>{portionChoices.map((choice) => <Pressable key={choice.label} onPress={() => setPortionShare(choice.value)} style={[styles.chip, Math.abs(portionShare - choice.value) < 0.02 && styles.chipActive]}><Text style={[styles.chipText, Math.abs(portionShare - choice.value) < 0.02 && styles.chipTextActive]}>{choice.value === 1 ? t('wholeServe') : choice.label}</Text></Pressable>)}</View> : null}
      </View> : <Pressable onPress={() => setShowShare(true)}><Text style={styles.linkText}>{copy.sharePrompt}</Text></Pressable>}
      <View style={styles.chips}>{meals.map((item) => <Pressable key={item} onPress={() => setMeal(item)} style={[styles.chip, meal === item && styles.chipActive]}><Text style={[styles.chipText, meal === item && styles.chipTextActive]}>{t(item)}</Text></Pressable>)}</View>
      <Pressable onPress={() => setShowNutrition((value) => !value)} style={styles.enFold}>
        <Text style={styles.sectionLabel}>{t('nutritionAndSource')}</Text>
        <Icon name="chevronDown" color={colors.inkMuted} size={18} />
      </Pressable>
      {showNutrition ? <>
        <Card style={styles.summary}>
          <Text style={styles.summaryLabel}>{servingText.full}</Text>
          <MacroBar nutrients={nutrients} height={10} labelled />
          <Text style={styles.sourceDate}>{localizedSourceLabel(food.source, t, language)}</Text>
        </Card>
        <OutdatedEntriesNotice food={food} language={language} />
        {estimate ? <Card style={styles.estimateCard}>
          <Text style={styles.sectionLabel}>{copy.whatsInside}</Text>
          <Text style={styles.sourceDate}>{copy.yieldAbout(estimate.yieldGrams)}</Text>
          {references.length ? <View style={styles.references}>
            <Text style={styles.referenceTitle}>{copy.referenceTitle(formatEnergy(food.nutrientsPer100g.energyKcal, profile.energyUnit, 0, language))}</Text>
            {references.map((ref) => <Text key={ref.id} style={styles.sourceDate}>{ref.nameEn} · {formatEnergy(ref.energyKcal, profile.energyUnit, 0, language)} / 100 g</Text>)}
            <Text style={styles.sourceDate}>{copy.referenceNote}</Text>
          </View> : null}
        </Card> : null}
        <View style={styles.massRow}>
          <Text style={styles.shareHint}>{copy.orType}</Text>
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
            accessibilityLabel={massUnit === 'ml' ? copy.millilitres : copy.gramsAmount}
          />
          <Text style={styles.massUnit}>{massUnit}</Text>
        </View>
      </> : null}
    </Screen>;
  }

  return <Screen footer={<PrimaryButton label={footerLabel} onPress={save} />}>
    <View style={styles.heading}>
      <View style={styles.titleRow}>
        <Title style={styles.title}>{shownName}</Title>
        <Pressable onPress={() => toggleFavourite(food.id)} style={styles.favoriteButton} hitSlop={6} accessibilityLabel={favouriteFoodIds.includes(food.id) ? copy.unfavourite : copy.favourite}><Icon name="star" color={colors.amber} size={18} filled={favouriteFoodIds.includes(food.id)} /></Pressable>
      </View>
      <View style={styles.subRow}>
        <SourceMark kind={kind} showLabel />
        {fromRestaurant && kind !== 'restaurant' ? <SourceMark kind="restaurant" showLabel /> : null}
        {visibleStateTags(food, language).map((tag) => <Text key={tag} style={styles.stateTag}>{tag}</Text>)}
      </View>
      {[otherName, food.brand].filter(Boolean).length ? <Text style={styles.subtitle} numberOfLines={2}>{[otherName, food.brand].filter(Boolean).join(' · ')}</Text> : null}
    </View>
    <FoodHero food={food} />

    <Card style={styles.summary}>
      <View style={styles.summaryTop}>
        <Donut value={per100 ? 0 : nutrients.energyKcal} target={profile.targets.energyKcal} size={92} stroke={10}>
          <Text style={styles.donutValue}>{per100 ? '—' : `${Math.round((nutrients.energyKcal / Math.max(1, profile.targets.energyKcal)) * 100)}%`}</Text>
          <Text style={styles.donutLabel}>{copy.ofToday}</Text>
        </Donut>
        <View style={styles.flex}>
          <Text style={styles.summaryEnergy}>{energyValue == null ? '—' : formatNumber(energyValue, 0, language)}<Text style={styles.summaryUnit}> {energyLabel}</Text></Text>
          <Text style={styles.summaryLabel}>{per100 ? per100Label : servingText.full}</Text>
          <Pressable onPress={() => setPer100((value) => !value)} style={styles.toggle}><Text style={styles.toggleText}>{per100 ? copy.viewServe : (massUnit === 'ml' ? copy.viewPer100ml : copy.viewPer100g)}</Text></Pressable>
        </View>
      </View>
      <MacroBar nutrients={displayNutrients} height={10} labelled />
      {!per100 ? <View style={styles.shares}>
        {([
          [t('protein'), displayNutrients.proteinG, profile.targets.proteinG, 'g', nutrientColors.protein],
          [t('fibreShort'), displayNutrients.fibreG, profile.targets.fibreG, 'g', nutrientColors.fibre],
          [t('sodium'), displayNutrients.sodiumMg, profile.targets.sodiumMg, 'mg', nutrientColors.sodium],
        ] as const).map(([label, value, target, unit, color]) => <View key={label} style={styles.shareCell}>
          <Text style={styles.nutrientLabel}>{label}</Text>
          <Text style={styles.shareValue}>{value == null ? '—' : formatNumber(value, unit === 'mg' ? 0 : 1, language)}<Text style={styles.nutrientUnit}> {unit}</Text></Text>
          <ShareBar share={value == null ? 0 : value / Math.max(1, target)} color={color} />
          <Text style={styles.shareHint}>{value == null ? copy.unknown : copy.todayShare(Math.round((value / Math.max(1, target)) * 100))}</Text>
        </View>)}
      </View> : null}
    </Card>
    <OutdatedEntriesNotice food={food} language={language} />

    <View style={styles.section}>
      <Text style={styles.sectionLabel}>{copy.howMuch}</Text>
      <Card style={styles.servingCard}>
        <View style={styles.servingCopy}><Text style={styles.servingName}>{servingText.label}</Text><Text style={styles.servingGrams}>{servingText.metric}{remembered ? ` · ${copy.lastPortion}` : ''}</Text></View>
        <View style={styles.stepper}><Pressable onPress={() => { setMassText(null); setServings((value) => Math.max(0.25, Math.round((value - 0.5) * 4) / 4 || 0.25)); }} style={styles.stepButton}><Icon name="minus" color={colors.brand} size={16} /></Pressable><Text style={styles.servingValue}>{servings}</Text><Pressable onPress={() => { setMassText(null); setServings((value) => Math.min(10, value + 0.5)); }} style={styles.stepButton}><Icon name="plus" color={colors.brand} size={16} /></Pressable></View>
      </Card>
      <View style={styles.chips}>{[0.5, 1, 1.5, 2].map((value) => <Pressable key={value} onPress={() => { setMassText(null); setServings(value); }} style={[styles.chip, servings === value && styles.chipActive]}><Text style={[styles.chipText, servings === value && styles.chipTextActive]}>{value === 0.5 ? copy.halfServe : copy.nServes(value)}</Text></Pressable>)}</View>
      <View style={styles.massRow}>
        <Text style={styles.shareHint}>{copy.orType}</Text>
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
          accessibilityLabel={massUnit === 'ml' ? copy.millilitres : copy.gramsAmount}
        />
        <Text style={styles.massUnit}>{massUnit}</Text>
      </View>
    </View>

    {showOil ? <View style={styles.section}><Text style={styles.sectionLabel}>{copy.oil}</Text><View style={styles.chips}>{oilLevels.map((level) => <Pressable key={level} onPress={() => setOilLevel(level)} style={[styles.chip, oilLevel === level && styles.chipActive]}><Text style={[styles.chipText, oilLevel === level && styles.chipTextActive]}>{oilLevelLabel(level, t)}</Text></Pressable>)}</View></View> : null}

    {sharedDish ? <View style={styles.section}><Text style={styles.sectionLabel}>{copy.shareDish}</Text><Card style={styles.shareCard}>
      <View style={styles.servingCard}>
        <View style={styles.servingCopy}><Text style={styles.servingName}>{copy.howManyPeople}</Text></View>
        <View style={styles.stepper}><Pressable onPress={() => changePeople(sharedWith - 1)} style={styles.stepButton}><Icon name="minus" color={colors.brand} size={16} /></Pressable><Text style={styles.servingValue}>{sharedWith}</Text><Pressable onPress={() => changePeople(sharedWith + 1)} style={styles.stepButton}><Icon name="plus" color={colors.brand} size={16} /></Pressable></View>
      </View>
      {sharedWith > 1 ? <>
        <Text style={styles.shareHint}>{copy.iAteAbout}</Text>
        <View style={styles.portionGrid}>{portionChoices.map((choice) => <Pressable key={choice.label} onPress={() => setPortionShare(choice.value)} style={[styles.portionChip, Math.abs(portionShare - choice.value) < 0.02 && styles.chipActive]}><Text style={[styles.chipText, Math.abs(portionShare - choice.value) < 0.02 && styles.chipTextActive]}>{choice.value === 1 ? t('wholeServe') : choice.label}</Text></Pressable>)}</View>
      </> : <Text style={styles.shareHint}>{copy.shareHint}</Text>}
    </Card></View> : <Pressable onPress={() => setShowShare(true)}><Text style={styles.linkText}>{copy.sharePrompt}</Text></Pressable>}

    <View style={styles.section}><Text style={styles.sectionLabel}>{copy.logTo}</Text>{targetDateKey ? <Text style={styles.sourceDate}>{t('targetDateMeal', { date: new Intl.DateTimeFormat(locale, { month: 'short', day: 'numeric', weekday: 'short' }).format(new Date(`${targetDateKey}T12:00:00`)), meal: t(meal) })}</Text> : null}<View style={styles.meals}>{meals.map((item) => <Pressable key={item} onPress={() => setMeal(item)} style={[styles.meal, meal === item && styles.mealActive]}><Text style={[styles.mealText, meal === item && styles.mealTextActive]}>{t(item)}</Text></Pressable>)}</View></View>

    {estimate ? <Card style={styles.estimateCard}>
      <View style={styles.between}><Text style={styles.sectionLabel}>{copy.whatsInside}</Text><Text style={styles.sourceDate}>{copy.yieldAbout(estimate.yieldGrams)}</Text></View>
      <PartsBar parts={estimate.ingredients.map((item) => ({ label: ingredientLabel(item, foodIndex, language), value: item.grams, color: ingredientColor(foodIndex[item.foodId]?.category) }))} />
      <View style={styles.ingredients}>{estimate.ingredients.map((item) => (
        <View key={`${item.foodId}-${item.nameZh}`} style={styles.ingredient}><View style={[styles.ingredientDot, { backgroundColor: ingredientColor(foodIndex[item.foodId]?.category) }]} /><Text style={styles.ingredientText}>{ingredientLabel(item, foodIndex, language)}</Text><Text style={styles.ingredientGrams}>{item.grams}g</Text></View>
      ))}</View>
      <Reveal label={copy.estimateRelation}>{copy.estimateBody(formatEnergyPair(catalogServing.energyKcal, language), formatEnergyPair(estimate.wholeDish.energyKcal, language), estimateNote)}</Reveal>
      {references.length ? <View style={styles.references}>
        <Text style={styles.referenceTitle}>{copy.referenceTitle(formatEnergy(food.nutrientsPer100g.energyKcal, profile.energyUnit, 0, language))}</Text>
        {references.map((ref) => <Text key={ref.id} style={styles.sourceDate}>{ref.nameZh} · {formatEnergy(ref.energyKcal, profile.energyUnit, 0, language)} / 100 g</Text>)}
        <Text style={styles.sourceDate}>{copy.referenceNote}</Text>
      </View> : null}
    </Card> : null}

    {generic ? <Card style={styles.estimateCard}>
      <Text style={styles.sectionLabel}>{copy.compareGeneric(displayFoodName(generic, language).replace(/[（(].*$/, ''), massUnit)}</Text>
      {([
        [t('energy'), food.nutrientsPer100g.energyKcal, generic.nutrientsPer100g.energyKcal, nutrientColors.energy, 'kcal'],
        [t('sugar'), food.nutrientsPer100g.sugarG, generic.nutrientsPer100g.sugarG, nutrientColors.sugar, 'g'],
        [t('sodium'), food.nutrientsPer100g.sodiumMg, generic.nutrientsPer100g.sodiumMg, nutrientColors.sodium, 'mg'],
        [t('protein'), food.nutrientsPer100g.proteinG, generic.nutrientsPer100g.proteinG, nutrientColors.protein, 'g'],
      ] as const).filter(([, a, b]) => a != null && b != null).map(([label, a, b, color, unit]) => {
        const max = Math.max(a as number, b as number, 0.001);
        return <View key={label} style={styles.vsRow}>
          <Text style={styles.vsLabel}>{label}</Text>
          <View style={styles.flex}>
            <View style={styles.vsLine}><View style={styles.flex}><ShareBar share={(a as number) / max} color={color} /></View><Text style={styles.vsValue}>{formatNumber(a as number, unit === 'mg' ? 0 : 1, language)}</Text></View>
            <View style={styles.vsLine}><View style={styles.flex}><ShareBar share={(b as number) / max} color={colors.border} /></View><Text style={styles.vsValueMuted}>{formatNumber(b as number, unit === 'mg' ? 0 : 1, language)}</Text></View>
          </View>
        </View>;
      })}
      <Text style={styles.sourceDate}>{copy.compareLegend(displayFoodName(generic, language))}</Text>
    </Card> : null}

    <Pressable onPress={() => setShowTable((value) => !value)} style={styles.fold}>
      <Text style={styles.sectionLabel}>{copy.fullTable}</Text><Icon name="chevronDown" color={colors.inkMuted} size={18} />
    </Pressable>
    {showTable ? <Card>
      <View style={styles.nutrientGrid}>
        {([
          [t('energy'), displayNutrients.energyKcal == null ? null : displayNutrients.energyKcal * 4.184, 'kJ'],
          [t('energy'), displayNutrients.energyKcal, 'kcal'],
          [t('protein'), displayNutrients.proteinG, 'g'],
          [t('fat'), displayNutrients.fatG, 'g'],
          [t('saturatedFat'), displayNutrients.saturatedFatG, 'g'],
          [t('carbs'), displayNutrients.carbsG, 'g'],
          [t('sugar'), displayNutrients.sugarG, 'g'],
          [t('fibre'), displayNutrients.fibreG, 'g'],
          [t('sodium'), displayNutrients.sodiumMg, 'mg'],
        ] as const).map(([label, value, unit]) => <View key={`${label}-${unit}`} style={styles.nutrient}><Text style={styles.nutrientLabel}>{label}</Text><Text style={styles.nutrientValue}>{value == null ? copy.unknown : <>{formatNumber(value, unit === 'g' ? 1 : 0, language)}<Text style={styles.nutrientUnit}>{` ${unit}`}</Text></>}</Text></View>)}
      </View>
      <Text style={styles.sourceDate}>{per100 ? per100Label : copy.thisServe} · {localizedSourceLabel(food.source, t, language)} · {copy.updated(food.source.updatedAt)}</Text>
    </Card> : null}

    <Pressable onPress={() => setShowSources((value) => !value)} style={styles.fold}>
      <Text style={styles.sectionLabel}>{copy.sources}{food.barcode ? copy.andBarcode : ''}{sources.length > 1 ? copy.sourceCount(sources.length) : ''}</Text><Icon name="chevronDown" color={colors.inkMuted} size={18} />
    </Pressable>
    {showSources ? <View style={styles.section}>
      {food.barcode ? <BarcodeView code={food.barcode} /> : null}
      {sources.map((item) => {
        const active = item.id === food.id;
        const values = item.nutrientsPer100g;
        const itemName = displayFoodName(item, language);
        return <Pressable key={item.id} onPress={() => setActiveId(item.id)} style={[styles.sourceChoice, active && styles.sourceChoiceActive]}>
          <View style={styles.sourceHeader}><Text style={styles.sourceLabel}>{localizedShortSource(item, language, copy)}</Text><SourceMark kind={sourceKind(item)} showLabel /></View>
          <Text style={styles.sourceText}>{itemName !== item.nameEn ? `${itemName} · ${item.nameEn}` : item.nameEn}</Text>
          <Text style={styles.sourceDate}>{copy.per100Line(servingMassUnit(item), formatEnergyPair(values.energyKcal, language), formatNumber(values.proteinG, 1, language), formatNumber(values.sodiumMg, 0, language))}</Text>
          {item.brand ? <Text style={styles.sourceDate}>{copy.brand}: {item.brand}{item.stores?.length ? ` · ${copy.soldAt}: ${item.stores.map((store) => store === 'woolworths' ? 'Woolworths' : 'Coles').join(' / ')}` : ''}</Text> : null}
          {active ? <Text style={styles.sourceDate}>{localizedSourceLabel(item.source, t, language)} · {confidenceLabel(item.source.confidence, t)}{status !== 'unseen' ? ` · ${catalogStatusLabel(status, t)}` : ''}</Text> : null}
        </Pressable>;
      })}
      {food.barcode && (food.tags.includes('supermarket') || food.source.dataset === 'open-food-facts') && !FOOD_PHOTOS[food.id] ? <Text style={styles.sourceDate}>{copy.packPhoto}</Text> : null}
      {(food.source.confidence === 'estimate' || showOil) ? <Text style={styles.estimateNote}>{copy.estimateNote}</Text> : null}
      {status !== 'unseen' ? <TextButton label={status === 'verified' ? copy.unverify : copy.markVerified} onPress={() => toggleVerified(food.id)} /> : null}
    </View> : null}

    <View style={styles.actions}>
      <Pill icon="pen" label={overlays.some((item) => item.foodId === food.id) ? copy.corrected : t('overlay')} onPress={() => router.push({ pathname: '/overlay', params: { id: food.id } })} />
      <Pill icon="chart" label={t('compare')} onPress={() => router.push({ pathname: '/compare', params: { left: food.nameZh } })} />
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
        <Pill key={item.id} icon="shield" label={officialLinkLabel(item.id, item.label, copy)} onPress={() => { void Linking.openURL(item.url); }} />
      ))}
    </View>
  </Screen>;
}

function oilLevelLabel(level: OilLevel, t: (key: MessageKey) => string): string {
  if (level === 'light') return t('oilLight');
  if (level === 'restaurant') return t('oilRestaurant');
  return t('oilNormal');
}

function confidenceLabel(confidence: FoodSource['confidence'], t: (key: MessageKey) => string): string {
  if (confidence === 'high') return t('confidenceHigh');
  if (confidence === 'medium') return t('confidenceMedium');
  return t('confidenceEstimate');
}

function catalogStatusLabel(status: CatalogStatus, t: (key: MessageKey) => string): string {
  if (status === 'verified') return t('catalogVerified');
  if (status === 'logged') return t('catalogLogged');
  return t('catalogUnseen');
}

function localizedSourceLabel(source: FoodSource, t: (key: MessageKey, params?: Record<string, string | number>) => string, language: AppLanguage = 'zh'): string {
  switch (source.dataset) {
    case 'fsanz-ausnut':
    case 'fsanz-afcd':
      return t('sourceFsanz');
    case 'usda-fdc':
      return t('sourceUsda');
    case 'open-food-facts':
      return t('sourceOff');
    case 'chain-official':
      return t('sourceChain', { label: source.label });
    case 'user-entry':
      return t('sourceUserEntry');
    case 'recipe-estimate':
      return t('sourceRecipeEstimate');
    case 'ai-estimate':
      return t('sourceAiEstimate');
    case 'seed-pending-afcd':
      return t('sourceSeed');
    default:
      return displaySourceLabel(source, language);
  }
}

function localizedShortSource(food: Food, language: AppLanguage, copy: { officialAusnut: string; officialAfcd: string; usdaCompare: string; supermarketPack: string; restaurantOfficial: string; myEntry: string; homeEstimate: string; commonRef: string }): string {
  if (language !== 'en') return shortSourceTitle(food);
  switch (food.source.dataset) {
    case 'fsanz-ausnut': return copy.officialAusnut;
    case 'fsanz-afcd': return copy.officialAfcd;
    case 'usda-fdc': return copy.usdaCompare;
    case 'open-food-facts': return food.brand ? `${copy.supermarketPack} · ${food.brand}` : copy.supermarketPack;
    case 'chain-official': return food.brand ? `${copy.restaurantOfficial} · ${food.brand}` : copy.restaurantOfficial;
    case 'user-entry': return copy.myEntry;
    case 'recipe-estimate': return copy.homeEstimate;
    case 'seed-pending-afcd': return copy.commonRef;
    default: return food.source.label;
  }
}

function officialLinkLabel(id: string, fallback: string, copy: { viewOff: string; viewUsda: string; openAfcd: string; openChain: string; openAusnut: string; viewUsdaRef: string }): string {
  if (id === 'off') return copy.viewOff;
  if (id === 'usda') return copy.viewUsda;
  if (id === 'afcd') return copy.openAfcd;
  if (id === 'chain') return copy.openChain;
  if (id === 'ausnut') return copy.openAusnut;
  if (id === 'usda-ref') return copy.viewUsdaRef;
  return fallback;
}

function ingredientLabel(item: { foodId: string; nameZh: string }, foodIndex: Record<string, Food>, language: AppLanguage): string {
  const food = foodIndex[item.foodId];
  if (language === 'en' && food) return displayFoodName(food, 'en');
  return item.nameZh;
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

const styles = chromeStyles(StyleSheet.create({
  flex: { flex: 1 }, between: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: spacing.sm },
  donutValue: { color: colors.ink, fontSize: 18, fontWeight: '900' }, donutLabel: { color: colors.inkMuted, fontSize: 10, fontWeight: '700' },
  shares: { flexDirection: 'row', gap: spacing.md }, shareCell: { flex: 1, gap: 4 }, shareValue: { color: colors.ink, fontSize: 15, fontWeight: '800' },
  fold: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: spacing.sm },
  references: { marginTop: spacing.sm, gap: 2, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border, paddingTop: spacing.sm },
  referenceTitle: { color: colors.ink, fontSize: 12, fontWeight: '700' },
  ingredients: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  ingredient: { flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: colors.surfaceMuted, borderRadius: radii.pill, paddingHorizontal: 10, paddingVertical: 6 },
  ingredientDot: { width: 8, height: 8, borderRadius: 4 }, ingredientText: { color: colors.ink, fontSize: 13, fontWeight: '700' }, ingredientGrams: { color: colors.inkMuted, fontSize: 12 },
  vsRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md }, vsLabel: { width: 68, color: colors.ink, fontSize: 13, fontWeight: '700' },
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
  enHead: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm },
  enTitle: { color: overview.ink, fontSize: 34, letterSpacing: -0.4 },
  enSource: { color: colors.inkMuted, fontSize: 14, marginTop: 4 },
  enStepper: { minHeight: 64, borderRadius: 16, borderWidth: 1, borderColor: overview.line, backgroundColor: colors.white, paddingHorizontal: spacing.md, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.md },
  enStep: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  enStepCopy: { flex: 1, alignItems: 'center' },
  enServe: { color: overview.ink, fontSize: 22, fontWeight: '700' },
  enPeople: { color: overview.ink, fontSize: 16, fontWeight: '600' },
  enMetric: { color: colors.inkMuted, fontSize: 13, marginTop: 2 },
  enEnergy: { minHeight: 52, borderTopWidth: StyleSheet.hairlineWidth, borderBottomWidth: StyleSheet.hairlineWidth, borderColor: overview.line, paddingHorizontal: 0, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  enEnergyLabel: { color: overview.ink, fontSize: 16, fontWeight: '600' },
  enEnergyValue: { color: overview.ink, fontSize: 16, fontWeight: '800' },
  enFold: { minHeight: 52, borderBottomWidth: StyleSheet.hairlineWidth, borderColor: overview.line, paddingHorizontal: 0, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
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
}));
