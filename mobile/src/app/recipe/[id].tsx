import * as Linking from 'expo-linking';
import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Icon } from '@/components/icons';
import { Card, PrimaryButton, Screen, Title } from '@/components/ui';
import { FoodThumb } from '@/components/food-thumb';
import { Donut, MacroBar, Pill, Reveal, ShareBar } from '@/components/viz';
import { colors, nutrientColors, radii, spacing } from '@/constants/theme';
import { useFoodRepository } from '@/data/food-repository-context';
import { findRecipe, isPresetRecipe, starterRecipes } from '@/data/recipes';
import {
  defaultPortionShare, displayFoodName, displaySourceLabel, formatEnergy, formatEnergyPair, nutrientsForServing,
  portionChoices, recipeEnergyPerServe, suggestedMealSlot, totalForEntries,
} from '@/domain/nutrition';
import { youtubeSearchUrl } from '@/domain/external-links';
import { useI18n } from '@/i18n/use-i18n';
import { usePersonalFoods, useProfile, useRecipes } from '@/store/nutrition-store';
import type { FoodLogEntry, FoodSource, MealType, OilLevel, Recipe } from '@/types/nutrition';
import { describeServing } from '@/domain/units';
import type { MessageKey } from '@/i18n/messages';
import { chromeStyles } from '@/components/chrome';

const meals: MealType[] = ['breakfast', 'lunch', 'dinner', 'snack'];

export function generateStaticParams() {
  return starterRecipes.map((recipe) => ({ id: recipe.id }));
}

export default function RecipeDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { recipes, logRecipe, deleteRecipe, resetPresetRecipe } = useRecipes();
  const { profile } = useProfile();
  const { customFoods } = usePersonalFoods();
  const foods = useFoodRepository();
  const { t, tn, language } = useI18n();
  const copy = language === 'en' ? {
    notFound: 'This household recipe could not be found.',
    minutes: (value: number) => `${value} min`,
    loggedCount: (count: number) => `Logged ${count} ${count === 1 ? 'time' : 'times'}`,
    mine: 'My recipe',
    suggested: 'Preset',
    presetEdited: 'Preset, edited',
    ofToday: 'of today',
    scaledShare: 'Scaled to your share',
    oneServe: 'One serve',
    ingredients: 'Ingredients',
    serves: (count: number) => ` (${count} ${count === 1 ? 'serve' : 'serves'})`,
    method: 'Method',
    oneServeHint: 'Logged as 1 serve. If you ate more, change the portion in the diary afterwards.',
    shareDish: 'Share a dish',
    howMany: 'How many people',
    shareHint: 'Split evenly by default, or change it to the share you actually ate.',
    iAteAbout: 'I ate about',
    logTo: 'Log to',
    edit: 'Edit',
    copy: 'Save a copy',
    resetPreset: 'Restore preset',
    addToPlan: 'Add to week plan',
    youtube: 'Search the method on YouTube',
    sourceTitle: 'Where do these numbers come from?',
    sourceBody: (source: string, energy: string) => `${source}. Whole-dish reference ${energy}, estimated by adding each dish’s catalog value.`,
    logMeal: (meal: string, energy: string) => `Log whole meal to ${meal} · ${energy}`,
  } : {
    notFound: '找不到这套家庭菜谱。',
    minutes: (value: number) => `${value} 分钟`,
    loggedCount: (count: number) => `记过 ${count} 次`,
    mine: '我的菜谱',
    suggested: '预设',
    presetEdited: '预设，已改',
    ofToday: '占今天',
    scaledShare: '已按你的份额折算',
    oneServe: '一人份',
    ingredients: '食材',
    serves: (count: number) => `（${count} 人份）`,
    method: '做法',
    oneServeHint: '按 1 人份记录；吃得多可以记完后在日志里改份量。',
    shareDish: '合菜分食',
    howMany: '几个人吃',
    shareHint: '默认按人数均分，也可改成你实际吃到的份额。',
    iAteAbout: '我吃了大约',
    logTo: '记录到',
    edit: '编辑',
    copy: '另存一份',
    resetPreset: '恢复预设',
    addToPlan: '排进本周菜单',
    youtube: 'YouTube 搜做法',
    sourceTitle: '数据怎么来的？',
    sourceBody: (source: string, energy: string) => `${source}。整盘参考 ${energy}，是按每道菜的目录值加总的估算。`,
    logMeal: (meal: string, energy: string) => `整餐记入${meal} · ${energy}`,
  };
  const recipe = useMemo(() => findRecipe(id, recipes), [id, recipes]);
  const foodIndex = useMemo(
    () => foods.getByIds(recipe?.items.map((item) => item.foodId) ?? [], customFoods),
    [customFoods, foods, recipe],
  );
  const [meal, setMeal] = useState<MealType>(() => suggestedMealSlot());
  const [sharedWith, setSharedWith] = useState(1);
  const [portionShare, setPortionShare] = useState(1);

  const previewEntries = useMemo<FoodLogEntry[]>(() => recipe ? recipe.items.map((item) => ({
    id: item.foodId, foodId: item.foodId, servings: item.servings, meal, recordedAt: '', oilLevel: item.oilLevel, sharedWith, portionShare,
  })) : [], [meal, portionShare, recipe, sharedWith]);
  const nutrients = totalForEntries(previewEntries, foodIndex);

  if (!recipe) return <Screen><Card><Text style={styles.notFound}>{copy.notFound}</Text></Card></Screen>;

  const changePeople = (next: number) => {
    const people = Math.min(8, Math.max(1, next));
    setSharedWith(people);
    setPortionShare(defaultPortionShare(people));
  };

  const preset = isPresetRecipe(recipe.id);
  const itemEnergy = recipe.items.map((item) => (foodIndex[item.foodId] ? nutrientsForServing(foodIndex[item.foodId], item.servings).energyKcal : 0));
  const maxItem = Math.max(1, ...itemEnergy);
  const recipeName = displayRecipeName(recipe, language);

  return <Screen footer={<PrimaryButton label={copy.logMeal(t(meal), formatEnergy(nutrients.energyKcal, profile.energyUnit, 0, language))} onPress={() => { logRecipe(recipe.id, meal, sharedWith, portionShare); router.replace('/(tabs)'); }} />}>
    <View style={styles.heading}>
      <Title style={styles.title}>{recipeName}</Title>
      <Text style={styles.subtitle}>{[recipe.prepMinutes ? tn('recipesMinutesOne', 'recipesMinutesOther', recipe.prepMinutes) : null, recipe.loggedCount ? tn('recipesLoggedOne', 'recipesLoggedOther', recipe.loggedCount) : null, !preset ? copy.mine : recipe.edited ? copy.presetEdited : copy.suggested].filter(Boolean).join(' · ')}</Text>
    </View>

    <Card style={styles.summary}>
      <View style={styles.summaryTop}>
        <Donut value={nutrients.energyKcal} target={profile.targets.energyKcal} size={84} stroke={9}>
          <Text style={styles.donutValue}>{Math.round((nutrients.energyKcal / Math.max(1, profile.targets.energyKcal)) * 100)}%</Text>
          <Text style={styles.donutLabel}>{copy.ofToday}</Text>
        </Donut>
        <View style={styles.flex}>
          <Text style={styles.energy}>{formatEnergy(nutrients.energyKcal, profile.energyUnit, 0, language)}</Text>
          <Text style={styles.meta}>{sharedWith > 1 ? copy.scaledShare : copy.oneServe}</Text>
        </View>
      </View>
      <MacroBar nutrients={nutrients} height={10} labelled />
    </Card>

    <Card style={styles.items}>
      {recipe.items.map((item, index) => {
        const food = foodIndex[item.foodId];
        if (!food) return null;
        return <Pressable key={`${item.foodId}-${index}`} onPress={() => router.push({ pathname: '/food/[id]', params: { id: food.id } })} style={styles.itemRow}>
          <FoodThumb food={food} size={44} />
          <View style={styles.flex}>
            <Text style={styles.itemName}>{displayFoodName(food, language)}</Text>
            <Text style={styles.itemMeta}>{describeServing(food, item.servings, language).full}{item.oilLevel ? ` · ${oilLevelLabel(item.oilLevel, t)}` : ''}</Text>
            <ShareBar share={itemEnergy[index] / maxItem} color={nutrientColors.energy} height={4} />
          </View>
          <Text style={styles.itemEnergy}>{formatEnergy(itemEnergy[index], profile.energyUnit, 0, language)}</Text>
        </Pressable>;
      })}
    </Card>

    {recipe.ingredientLines?.length || recipe.steps?.length ? <Card style={styles.shareCard}>
      {recipe.ingredientLines?.length ? <><Text style={styles.sectionLabel}>{copy.ingredients}{recipe.serves ? copy.serves(recipe.serves) : ''}</Text><Text style={styles.sourceText}>{recipe.ingredientLines.join(language === 'en' ? ' · ' : '　')}</Text></> : null}
      {recipe.steps?.length ? <><Text style={styles.sectionLabel}>{copy.method}</Text>{recipe.steps.map((step, n) => <Text key={n} style={styles.sourceText}>{n + 1}. {step}</Text>)}</> : null}
    </Card> : null}

    {recipe.serves ? <Text style={styles.shareHint}>{copy.oneServeHint}</Text> : <View style={styles.section}><Text style={styles.sectionLabel}>{copy.shareDish}</Text><Card style={styles.shareCard}>
      <View style={styles.servingCard}>
        <View style={styles.servingCopy}><Text style={styles.servingName}>{copy.howMany}</Text></View>
        <View style={styles.stepper}><Pressable onPress={() => changePeople(sharedWith - 1)} style={styles.stepButton}><Icon name="minus" color={colors.brand} size={16} /></Pressable><Text style={styles.servingValue}>{sharedWith}</Text><Pressable onPress={() => changePeople(sharedWith + 1)} style={styles.stepButton}><Icon name="plus" color={colors.brand} size={16} /></Pressable></View>
      </View>
      <Text style={styles.shareHint}>{copy.shareHint}</Text>
      <Text style={styles.shareHint}>{copy.iAteAbout}</Text>
      <View style={styles.portionGrid}>{portionChoices.map((choice) => <Pressable key={choice.label} onPress={() => setPortionShare(choice.value)} style={[styles.portionChip, Math.abs(portionShare - choice.value) < 0.02 && styles.chipActive]}><Text style={[styles.chipText, Math.abs(portionShare - choice.value) < 0.02 && styles.chipTextActive]}>{choice.value === 1 ? t('wholeServe') : choice.label}</Text></Pressable>)}</View>
    </Card></View>}

    <View style={styles.section}><Text style={styles.sectionLabel}>{copy.logTo}</Text><View style={styles.meals}>{meals.map((item) => <Pressable key={item} onPress={() => setMeal(item)} style={[styles.meal, meal === item && styles.mealActive]}><Text style={[styles.mealText, meal === item && styles.mealTextActive]}>{t(item)}</Text></Pressable>)}</View></View>

    <View style={styles.actions}>
      <Pill icon="pen" label={copy.edit} onPress={() => router.push({ pathname: '/recipe-edit', params: { id: recipe.id } })} />
      <Pill icon="plus" label={copy.copy} onPress={() => router.push({ pathname: '/recipe-edit', params: { from: recipe.id } })} />
      <Pill icon="calendar" label={copy.addToPlan} onPress={() => router.push('/plan')} />
      <Pill icon="search" label={copy.youtube} onPress={() => { void Linking.openURL(youtubeSearchUrl(`${recipe.nameZh} ${recipe.nameEn} recipe`)); }} />
      {preset && recipe.edited ? <Pill icon="shuffle" label={copy.resetPreset} onPress={() => resetPresetRecipe(recipe.id)} /> : null}
      <Pill icon="close" label={t('delete')} onPress={() => { deleteRecipe(recipe.id); if (router.canGoBack()) router.back(); else router.replace('/recipes'); }} />
    </View>
    <Reveal label={copy.sourceTitle}>{copy.sourceBody(localizedSourceLabel(recipe.source, t, language), formatEnergyPair(recipeEnergyPerServe(recipe, foodIndex), language))}</Reveal>
  </Screen>;
}

function displayRecipeName(recipe: Recipe, language: 'zh' | 'en'): string {
  return displayFoodName(recipe, language);
}

function oilLevelLabel(level: OilLevel, t: (key: MessageKey) => string): string {
  if (level === 'light') return t('oilLight');
  if (level === 'restaurant') return t('oilRestaurant');
  return t('oilNormal');
}

function localizedSourceLabel(source: FoodSource, t: (key: MessageKey, params?: Record<string, string | number>) => string, language: 'zh' | 'en' = 'zh'): string {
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

const styles = chromeStyles(StyleSheet.create({
  flex: { flex: 1, minWidth: 0, gap: 4 },
  summary: { gap: spacing.md }, summaryTop: { flexDirection: 'row', alignItems: 'center', gap: spacing.lg },
  donutValue: { color: colors.ink, fontSize: 17, fontWeight: '900' }, donutLabel: { color: colors.inkMuted, fontSize: 10, fontWeight: '700' },
  items: { paddingVertical: spacing.xs },
  itemEnergy: { color: colors.brandDark, fontSize: 12, fontWeight: '800' },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  heading: { gap: 5 }, titleRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, flexWrap: 'wrap' },
  title: { color: colors.ink, fontSize: 28, fontWeight: '800', letterSpacing: -0.7 }, subtitle: { color: colors.inkMuted, fontSize: 14 },
  sourceCard: { backgroundColor: colors.brandSoft, borderColor: '#C1DBC8', gap: 6 }, sourceLabel: { color: colors.brandDark, fontSize: 12, fontWeight: '800' },
  sourceText: { color: colors.ink, fontSize: 13, lineHeight: 20 }, meta: { color: colors.inkMuted, fontSize: 12, lineHeight: 18 },
  itemRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: spacing.sm, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
  itemMain: { gap: 3 }, itemName: { color: colors.ink, fontSize: 15, fontWeight: '700' }, itemMeta: { color: colors.inkMuted, fontSize: 12 },
  section: { gap: spacing.sm }, sectionLabel: { color: colors.ink, fontSize: 15, fontWeight: '700' },
  servingCard: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.md },
  shareCard: { gap: spacing.md },
  servingCopy: { flex: 1, minWidth: 0, paddingRight: spacing.sm },
  servingName: { color: colors.ink, fontSize: 16, fontWeight: '700' },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, flexShrink: 0 },
  stepButton: { width: 38, height: 38, borderRadius: radii.pill, backgroundColor: colors.brandSoft, alignItems: 'center', justifyContent: 'center' },
  servingValue: { minWidth: 28, color: colors.ink, fontSize: 17, fontWeight: '800', textAlign: 'center' },
  shareHint: { color: colors.inkMuted, fontSize: 12, fontWeight: '600', lineHeight: 18 },
  portionGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  portionChip: { width: '31%', paddingVertical: 10, borderRadius: radii.pill, backgroundColor: colors.surfaceMuted, borderWidth: 1, borderColor: colors.border, alignItems: 'center' },
  chipActive: { backgroundColor: colors.brand, borderColor: colors.brand }, chipText: { color: colors.inkMuted, fontSize: 13, fontWeight: '700' }, chipTextActive: { color: colors.white },
  meals: { flexDirection: 'row', gap: spacing.sm }, meal: { flex: 1, paddingVertical: 11, borderRadius: radii.sm, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, alignItems: 'center' },
  mealActive: { backgroundColor: colors.brand, borderColor: colors.brand }, mealText: { color: colors.inkMuted, fontSize: 13, fontWeight: '600' }, mealTextActive: { color: colors.white },
  energy: { color: colors.ink, fontSize: 26, fontWeight: '900' }, notFound: { color: colors.red, fontSize: 14, textAlign: 'center' },
}));
