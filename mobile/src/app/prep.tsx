import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Card, Chip, PrimaryButton, Screen, SectionTitle, Title } from '@/components/ui';
import { colors, spacing } from '@/constants/theme';
import { useFoodRepository } from '@/data/food-repository-context';
import { mergedRecipes } from '@/data/recipes';
import { mealPrepDraft } from '@/domain/meal-prep';
import { displayFoodName, suggestedMealSlot } from '@/domain/nutrition';
import { useI18n } from '@/i18n/use-i18n';
import { useDiary, useKitchen, usePersonalFoods, useRecipes } from '@/store/nutrition-store';
import type { Recipe } from '@/types/nutrition';
import { chromeStyles } from '@/components/chrome';

export default function PrepScreen() {
  const { recipes } = useRecipes();
  const { customFoods, createCustomFood } = usePersonalFoods();
  const { mealPreps, addMealPrep, eatMealPrepBox, deleteMealPrep } = useKitchen();
  const { addEntry } = useDiary();
  const foods = useFoodRepository();
  const { t, language } = useI18n();
  const copy = language === 'en' ? {
    subtitle: 'Cook one pot, split it into boxes, then log a box with one tap.',
    pickRecipe: 'Choose a recipe',
    boxes: 'How many boxes',
    boxCount: '{n} boxes',
    portions: 'How many serves in this pot',
    portionsHint: 'Recipes are saved as 1 serve. One box is one serve by default. A bigger pot split into fewer boxes makes each box larger.',
    portionCount: '{n} serves',
    create: 'Make prep boxes',
    fridge: 'Boxes in the fridge',
    empty: 'No meal prep yet. Choose a recipe and a box count first.',
    left: '{left} / {total} boxes left',
    ate: 'Ate one box',
    deleteBatch: 'Delete this batch',
  } : {
    subtitle: '整锅做好后按盒数均分。之后吃一盒，点一下就记。',
    pickRecipe: '选择菜谱',
    boxes: '分成几盒',
    boxCount: '{n} 盒',
    portions: '这一锅做了几人份',
    portionsHint: '菜谱按 1 人份保存。默认一盒一人份；做得多分得少，每盒就更大。',
    portionCount: '{n} 人份',
    create: '生成备餐盒',
    fridge: '冰箱里的盒子',
    empty: '还没有备餐。先选菜谱和盒数。',
    left: '还剩 {left} / {total} 盒',
    ate: '吃了一盒',
    deleteBatch: '删掉这批',
  };
  const fill = (template: string, params: Record<string, string | number>) => template.replace(/\{(\w+)\}/g, (_, name: string) => String(params[name] ?? `{${name}}`));
  const recipeName = (recipe: Recipe) => language === 'en' ? (recipe.nameEn || recipe.nameZh) : recipe.nameZh;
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
      label: language === 'en' ? `Estimated by cooking ${potPortions} serves and splitting into ${boxes} boxes.` : `按菜谱 ${potPortions} 人份做一锅，均分成 ${boxes} 盒的估算。`,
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
      <Title style={styles.title}>{t('stackPrep')}</Title>
      <Text style={styles.subtitle}>{copy.subtitle}</Text>
    </View>
    <SectionTitle>{copy.pickRecipe}</SectionTitle>
    <View style={styles.chips}>{allRecipes.map((item) => <Chip key={item.id} label={recipeName(item)} active={item.id === recipe?.id} onPress={() => setRecipeId(item.id)} />)}</View>
    <Card style={styles.row}>
      <Text style={styles.label}>{copy.boxes}</Text>
      <View style={styles.chips}>{[2, 3, 4, 5, 6, 8].map((value) => <Chip key={value} label={fill(copy.boxCount, { n: value })} active={boxes === value} onPress={() => setBoxes(value)} />)}</View>
    </Card>
    <Card style={styles.row}>
      <Text style={styles.label}>{copy.portions}</Text>
      <Text style={styles.subtitle}>{copy.portionsHint}</Text>
      <View style={styles.chips}>{[2, 3, 4, 5, 6, 8, 10].map((value) => <Chip key={value} label={fill(copy.portionCount, { n: value })} active={potPortions === value} onPress={() => setPortions(value)} />)}</View>
    </Card>
    <PrimaryButton label={copy.create} onPress={createBatch} />
    <SectionTitle>{copy.fridge}</SectionTitle>
    {mealPreps.length === 0 ? <Card><Text style={styles.subtitle}>{copy.empty}</Text></Card> : mealPreps.map((batch) => {
      const food = foods.getById(batch.foodId, customFoods);
      return <Card key={batch.id} style={styles.gap}>
        <Text style={styles.label}>{food ? displayFoodName(food, language) : batch.nameZh}</Text>
        <Text style={styles.subtitle}>{fill(copy.left, { left: batch.boxesLeft, total: batch.boxesTotal })}</Text>
        <PrimaryButton label={copy.ate} disabled={batch.boxesLeft <= 0} onPress={() => {
          addEntry({ foodId: batch.foodId, servings: 1, meal: suggestedMealSlot() });
          eatMealPrepBox(batch.id);
        }} />
        <Pressable onPress={() => deleteMealPrep(batch.id)}><Text style={styles.link}>{copy.deleteBatch}</Text></Pressable>
      </Card>;
    })}
  </Screen>;
}

const styles = chromeStyles(StyleSheet.create({
  title: { color: colors.ink, fontSize: 28, fontWeight: '800' },
  subtitle: { color: colors.inkMuted, fontSize: 13, marginTop: 5, lineHeight: 19 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  row: { gap: spacing.md },
  gap: { gap: spacing.sm },
  label: { color: colors.ink, fontSize: 16, fontWeight: '800' },
  link: { color: colors.brand, fontSize: 13, fontWeight: '700' },
}));
