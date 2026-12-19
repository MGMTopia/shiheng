import { addNutrients, emptyNutrients, nutrientsForServing, scaleNutrients } from '@/domain/nutrition';
import type { CustomFoodDraft, Food, Nutrients, Recipe } from '@/types/nutrition';

export function recipeNutrients(recipe: Recipe, foodsById: Record<string, Food>): Nutrients {
  return recipe.items.reduce((total, item) => {
    const food = foodsById[item.foodId];
    return food ? addNutrients(total, nutrientsForServing(food, item.servings)) : total;
  }, emptyNutrients());
}

export function mealPrepDraft(recipe: Recipe, foodsById: Record<string, Food>, boxes: number): CustomFoodDraft | null {
  const count = Math.max(1, Math.round(boxes));
  const whole = recipeNutrients(recipe, foodsById);
  if (whole.energyKcal <= 0) return null;
  const perBox = scaleNutrients(whole, 1 / count);
  const grams = recipe.items.reduce((sum, item) => {
    const food = foodsById[item.foodId];
    return sum + (food ? food.servingGrams * item.servings : 0);
  }, 0) / count;
  const servingGrams = Math.max(1, Math.round(grams) || 250);
  const factor = 100 / servingGrams;
  return {
    nameZh: `${recipe.nameZh} · 备餐一盒`,
    nameEn: `${recipe.nameEn} meal-prep box`,
    aliases: [recipe.nameZh, '备餐', 'meal prep'],
    category: 'mixed',
    servingLabel: '1 盒',
    servingGrams,
    nutrientsPer100g: {
      energyKcal: perBox.energyKcal * factor,
      proteinG: (perBox.proteinG ?? 0) * factor,
      carbsG: (perBox.carbsG ?? 0) * factor,
      fatG: (perBox.fatG ?? 0) * factor,
      fibreG: (perBox.fibreG ?? 0) * factor,
      sodiumMg: (perBox.sodiumMg ?? 0) * factor,
      saturatedFatG: (perBox.saturatedFatG ?? 0) * factor,
      sugarG: (perBox.sugarG ?? 0) * factor,
    },
    tags: ['meal-prep'],
  };
}
