import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Card, Chip, PrimaryButton, Screen, SectionTitle } from '@/components/ui';
import { colors, spacing } from '@/constants/theme';
import { useFoodRepository } from '@/data/food-repository-context';
import { mergedRecipes } from '@/data/recipes';
import { mealPrepDraft } from '@/domain/meal-prep';
import { suggestedMealSlot } from '@/domain/nutrition';
import { useDiary, useKitchen, usePersonalFoods, useRecipes } from '@/store/nutrition-store';

export default function PrepScreen() {
  const { recipes } = useRecipes();
  const { customFoods, createCustomFood } = usePersonalFoods();
  const { mealPreps, addMealPrep, eatMealPrepBox, deleteMealPrep } = useKitchen();
  const { addEntry } = useDiary();
  const foods = useFoodRepository();
  const allRecipes = mergedRecipes(recipes);
  const [recipeId, setRecipeId] = useState(allRecipes[0]?.id ?? '');
  const [boxes, setBoxes] = useState(4);
  const [portions, setPortions] = useState<number | null>(null);
  const potPortions = portions ?? boxes;
  const recipe = allRecipes.find((item) => item.id === recipeId) ?? allRecipes[0];
  const recipeFoodIds = recipe?.items.map((item) => item.foodId) ?? [];
  const foodIndex = foods.getByIds(recipeFoodIds, customFoods);

  const createBatch = () => {
    if (!recipe) return;
    const draft = mealPrepDraft(recipe, foodIndex, boxes, potPortions);
    if (!draft) return;
    const food = createCustomFood(draft, {
      type: 'recipe',
      label: `按菜谱 ${potPortions} 人份做一锅，均分成 ${boxes} 盒的估算。`,
      region: 'AU/CN',
      confidence: 'estimate',
      updatedAt: new Date().toISOString().slice(0, 10),
      dataset: 'recipe-estimate',
    });
    addMealPrep({
      id: `prep-${recipe.id}-${boxes}-${mealPreps.length + 1}`,
      nameZh: draft.nameZh,
      foodId: food.id,
      boxesTotal: boxes,
      boxesLeft: boxes,
      createdAt: new Date().toISOString(),
    });
  };

  return <Screen>
    <View>
      <Text style={styles.title}>备餐分盒</Text>
      <Text style={styles.subtitle}>整锅做好后按盒数均分。之后吃一盒，点一下就记。</Text>
    </View>
    <SectionTitle>选择菜谱</SectionTitle>
    <View style={styles.chips}>{allRecipes.map((item) => <Chip key={item.id} label={item.nameZh} active={item.id === recipe?.id} onPress={() => setRecipeId(item.id)} />)}</View>
    <Card style={styles.row}>
      <Text style={styles.label}>分成几盒</Text>
      <View style={styles.chips}>{[2, 3, 4, 5, 6, 8].map((value) => <Chip key={value} label={`${value} 盒`} active={boxes === value} onPress={() => setBoxes(value)} />)}</View>
    </Card>
    <Card style={styles.row}>
      <Text style={styles.label}>这一锅做了几人份</Text>
      <Text style={styles.subtitle}>菜谱按 1 人份保存。默认一盒一人份；做得多分得少，每盒就更大。</Text>
      <View style={styles.chips}>{[2, 3, 4, 5, 6, 8, 10].map((value) => <Chip key={value} label={`${value} 人份`} active={potPortions === value} onPress={() => setPortions(value)} />)}</View>
    </Card>
    <PrimaryButton label="生成备餐盒" onPress={createBatch} />
    <SectionTitle>冰箱里的盒子</SectionTitle>
    {mealPreps.length === 0 ? <Card><Text style={styles.subtitle}>还没有备餐。先选菜谱和盒数。</Text></Card> : mealPreps.map((batch) => (
      <Card key={batch.id} style={styles.gap}>
        <Text style={styles.label}>{batch.nameZh}</Text>
        <Text style={styles.subtitle}>还剩 {batch.boxesLeft} / {batch.boxesTotal} 盒</Text>
        <PrimaryButton label="吃了一盒" disabled={batch.boxesLeft <= 0} onPress={() => {
          addEntry({ foodId: batch.foodId, servings: 1, meal: suggestedMealSlot() });
          eatMealPrepBox(batch.id);
        }} />
        <Pressable onPress={() => deleteMealPrep(batch.id)}><Text style={styles.link}>删掉这批</Text></Pressable>
      </Card>
    ))}
  </Screen>;
}

const styles = StyleSheet.create({
  title: { color: colors.ink, fontSize: 28, fontWeight: '800' },
  subtitle: { color: colors.inkMuted, fontSize: 13, marginTop: 5, lineHeight: 19 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  row: { gap: spacing.md },
  gap: { gap: spacing.sm },
  label: { color: colors.ink, fontSize: 16, fontWeight: '800' },
  link: { color: colors.brand, fontSize: 13, fontWeight: '700' },
});
