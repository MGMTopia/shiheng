import * as Linking from 'expo-linking';
import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Icon } from '@/components/icons';
import { Card, PrimaryButton, Screen } from '@/components/ui';
import { FoodThumb } from '@/components/food-thumb';
import { Donut, MacroBar, Pill, Reveal, ShareBar } from '@/components/viz';
import { colors, nutrientColors, radii, spacing } from '@/constants/theme';
import { useFoodRepository } from '@/data/food-repository-context';
import { findRecipe, starterRecipes } from '@/data/recipes';
import {
  defaultPortionShare, displayFoodName, displaySourceLabel, formatEnergy, formatEnergyPair, mealLabels, nutrientsForServing, oilLevelLabels,
  portionChoices, recipeEnergyPerServe, suggestedMealSlot, totalForEntries,
} from '@/domain/nutrition';
import { youtubeSearchUrl } from '@/domain/external-links';
import { usePersonalFoods, useProfile, useRecipes } from '@/store/nutrition-store';
import type { FoodLogEntry, MealType } from '@/types/nutrition';
import { describeServing } from '@/domain/units';

const meals: MealType[] = ['breakfast', 'lunch', 'dinner', 'snack'];

export function generateStaticParams() {
  return starterRecipes.map((recipe) => ({ id: recipe.id }));
}

export default function RecipeDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { recipes, logRecipe, deleteRecipe } = useRecipes();
  const { profile } = useProfile();
  const { customFoods } = usePersonalFoods();
  const foods = useFoodRepository();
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

  if (!recipe) return <Screen><Card><Text style={styles.notFound}>找不到这套家庭菜谱。</Text></Card></Screen>;

  const changePeople = (next: number) => {
    const people = Math.min(8, Math.max(1, next));
    setSharedWith(people);
    setPortionShare(defaultPortionShare(people));
  };

  const mine = recipe.id.startsWith('household-');
  const itemEnergy = recipe.items.map((item) => (foodIndex[item.foodId] ? nutrientsForServing(foodIndex[item.foodId], item.servings).energyKcal : 0));
  const maxItem = Math.max(1, ...itemEnergy);

  return <Screen footer={<PrimaryButton label={`整餐记入${mealLabels[meal]} · ${formatEnergy(nutrients.energyKcal, profile.energyUnit)}`} onPress={() => { logRecipe(recipe.id, meal, sharedWith, portionShare); router.replace('/(tabs)'); }} />}>
    <View style={styles.heading}>
      <Text style={styles.title}>{recipe.nameZh}</Text>
      <Text style={styles.subtitle}>{[recipe.prepMinutes ? `${recipe.prepMinutes} 分钟` : null, recipe.loggedCount ? `记过 ${recipe.loggedCount} 次` : null, mine ? '我的菜谱' : '推荐套餐'].filter(Boolean).join(' · ')}</Text>
    </View>

    <Card style={styles.summary}>
      <View style={styles.summaryTop}>
        <Donut value={nutrients.energyKcal} target={profile.targets.energyKcal} size={84} stroke={9}>
          <Text style={styles.donutValue}>{Math.round((nutrients.energyKcal / Math.max(1, profile.targets.energyKcal)) * 100)}%</Text>
          <Text style={styles.donutLabel}>占今天</Text>
        </Donut>
        <View style={styles.flex}>
          <Text style={styles.energy}>{formatEnergy(nutrients.energyKcal, profile.energyUnit)}</Text>
          <Text style={styles.meta}>{sharedWith > 1 ? '已按你的份额折算' : '一人份'}</Text>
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
            <Text style={styles.itemName}>{displayFoodName(food)}</Text>
            <Text style={styles.itemMeta}>{describeServing(food, item.servings).full}{item.oilLevel ? ` · ${oilLevelLabels[item.oilLevel]}` : ''}</Text>
            <ShareBar share={itemEnergy[index] / maxItem} color={nutrientColors.energy} height={4} />
          </View>
          <Text style={styles.itemEnergy}>{formatEnergy(itemEnergy[index], profile.energyUnit)}</Text>
        </Pressable>;
      })}
    </Card>

    {recipe.ingredientLines?.length || recipe.steps?.length ? <Card style={styles.shareCard}>
      {recipe.ingredientLines?.length ? <><Text style={styles.sectionLabel}>食材{recipe.serves ? `（${recipe.serves} 人份）` : ''}</Text><Text style={styles.sourceText}>{recipe.ingredientLines.join('　')}</Text></> : null}
      {recipe.steps?.length ? <><Text style={styles.sectionLabel}>做法</Text>{recipe.steps.map((step, n) => <Text key={n} style={styles.sourceText}>{n + 1}. {step}</Text>)}</> : null}
    </Card> : null}

    {recipe.serves ? <Text style={styles.shareHint}>按 1 人份记录；吃得多可以记完后在日志里改份量。</Text> : <View style={styles.section}><Text style={styles.sectionLabel}>合菜分食</Text><Card style={styles.shareCard}>
      <View style={styles.servingCard}>
        <View style={styles.servingCopy}><Text style={styles.servingName}>几个人吃</Text></View>
        <View style={styles.stepper}><Pressable onPress={() => changePeople(sharedWith - 1)} style={styles.stepButton}><Icon name="minus" color={colors.brand} size={16} /></Pressable><Text style={styles.servingValue}>{sharedWith}</Text><Pressable onPress={() => changePeople(sharedWith + 1)} style={styles.stepButton}><Icon name="plus" color={colors.brand} size={16} /></Pressable></View>
      </View>
      <Text style={styles.shareHint}>默认按人数均分，也可改成你实际吃到的份额。</Text>
      <Text style={styles.shareHint}>我吃了大约</Text>
      <View style={styles.portionGrid}>{portionChoices.map((choice) => <Pressable key={choice.label} onPress={() => setPortionShare(choice.value)} style={[styles.portionChip, Math.abs(portionShare - choice.value) < 0.02 && styles.chipActive]}><Text style={[styles.chipText, Math.abs(portionShare - choice.value) < 0.02 && styles.chipTextActive]}>{choice.label}</Text></Pressable>)}</View>
    </Card></View>}

    <View style={styles.section}><Text style={styles.sectionLabel}>记录到</Text><View style={styles.meals}>{meals.map((item) => <Pressable key={item} onPress={() => setMeal(item)} style={[styles.meal, meal === item && styles.mealActive]}><Text style={[styles.mealText, meal === item && styles.mealTextActive]}>{mealLabels[item]}</Text></Pressable>)}</View></View>

    <View style={styles.actions}>
      <Pill icon="pen" label={mine ? '另存一份再改' : '复制改成我的'} onPress={() => router.push({ pathname: '/recipe-edit', params: { from: recipe.id } })} />
      <Pill icon="calendar" label="排进本周菜单" onPress={() => router.push('/plan')} />
      <Pill icon="search" label="YouTube 搜做法" onPress={() => { void Linking.openURL(youtubeSearchUrl(`${recipe.nameZh} ${recipe.nameEn} recipe`)); }} />
      {mine ? <Pill icon="close" label="删除" onPress={() => { deleteRecipe(recipe.id); router.back(); }} /> : null}
    </View>
    <Reveal label="数据怎么来的？">{displaySourceLabel(recipe.source)}。整盘参考 {formatEnergyPair(recipeEnergyPerServe(recipe, foodIndex))}，是按每道菜的目录值加总的估算。</Reveal>
  </Screen>;
}

const styles = StyleSheet.create({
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
});
