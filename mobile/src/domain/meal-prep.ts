import { addNutrients, emptyNutrients, nutrientsForServing, scaleNutrients } from '@/domain/nutrition';
import type { CustomFoodDraft, Food, Nutrients, Recipe } from '@/types/nutrition';

export function recipeNutrients(recipe: Recipe, foodsById: Record<string, Food>): Nutrients {
  // Start from the first ingredient, not from zeros, so a nutrient nobody knows stays null.
  const parts = recipe.items.flatMap((item) => {
    const food = foodsById[item.foodId];
    return food ? [nutrientsForServing(food, item.servings)] : [];
  });
  if (!parts.length) return emptyNutrients();
  return parts.slice(1).reduce((total, part) => addNutrients(total, part), parts[0]);
}

/**
 * A saved recipe describes one person's plate. A meal-prep batch cooks `portions` of those
 * plates in one pot and splits the pot into `boxes`, so one box = recipe × portions ÷ boxes.
 * Nutrients the recipe does not know stay unknown (null) instead of turning into 0.
 */
export function mealPrepDraft(recipe: Recipe, foodsById: Record<string, Food>, boxes: number, portions = boxes): CustomFoodDraft | null {
  const count = Math.max(1, Math.round(boxes));
  const pot = Math.max(1, Math.round(portions));
  const plate = recipeNutrients(recipe, foodsById);
  if (plate.energyKcal <= 0) return null;
  const plateGrams = recipe.items.reduce((sum, item) => {
    const food = foodsById[item.foodId];
    return sum + (food ? food.servingGrams * item.servings : 0);
  }, 0);
  if (plateGrams <= 0) return null;
  const servingGrams = Math.max(1, Math.round((plateGrams * pot) / count));
  // per 100 g is the same as the single plate's density; the box size carries the split.
  const nutrientsPer100g = scaleNutrients(plate, 100 / plateGrams);
  return {
    nameZh: `${recipe.nameZh} · 备餐一盒`,
    nameEn: `${recipe.nameEn} meal-prep box`,
    aliases: [recipe.nameZh, '备餐', 'meal prep'],
    category: 'mixed',
    servingLabel: `1 盒（${servingGrams} g，约 ${formatPortion(pot / count)} 人份）`,
    servingGrams,
    nutrientsPer100g,
    tags: ['meal-prep'],
  };
}

function formatPortion(value: number): string {
  return Number.isInteger(value) ? String(value) : value.toFixed(1).replace(/\.0$/, '');
}
