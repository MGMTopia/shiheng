import { dishCompositions } from '@/data/dish-compositions';
import { importedFoods } from '@/data/generated/imported-foods';
import { generatedOffFoods } from '@/data/generated/off-packaged-foods';
import { sanitizePackagedNutrients } from '@/domain/nutrient-quality';
import { userLabelFoods } from '@/data/generated/user-label-foods';
import { reviewedZhNames } from '@/data/generated/zh-names';
import { chainFoods } from '@/data/chain-foods';
import { packagedFoods } from '@/data/packaged-foods';
import { foods as seedFoods } from '@/data/seed-foods';
import { inferChineseNames, sanitizeInheritedNames } from '@/domain/catalog-groups';
import { classifyFoodCategory } from '@/domain/food-category';
import { nutrientsFromComposition } from '@/domain/nutrition';
import type { DishComposition, Food, Nutrients } from '@/types/nutrition';

export { foodCategories } from '@/data/seed-foods';

const round = (value: number | null, digits: number) => (value == null ? null : Math.round(value * 10 ** digits) / 10 ** digits);

/** Per-100 g values of a home dish, from its ingredients spread over the cooked yield. */
function perHundredFromComposition(composition: DishComposition, index: Record<string, Food>): Nutrients | null {
  const whole = nutrientsFromComposition(composition, index);
  if (!whole) return null;
  const factor = 100 / composition.yieldGrams;
  return {
    energyKcal: Math.round(whole.energyKcal * factor),
    proteinG: round(whole.proteinG == null ? null : whole.proteinG * factor, 1),
    carbsG: round(whole.carbsG == null ? null : whole.carbsG * factor, 1),
    fatG: round(whole.fatG == null ? null : whole.fatG * factor, 1),
    fibreG: round(whole.fibreG == null ? null : whole.fibreG * factor, 1),
    sodiumMg: round(whole.sodiumMg == null ? null : whole.sodiumMg * factor, 0),
    saturatedFatG: round(whole.saturatedFatG == null ? null : whole.saturatedFatG * factor, 1),
    sugarG: round(whole.sugarG == null ? null : whole.sugarG * factor, 1),
  };
}

/** Ingredients a dish is built from. They never carry a composition themselves. */
let ingredientIndex: Record<string, Food> = {};

/**
 * A home dish with a composition takes its numbers from that composition, so the logged value and
 * the "what's inside" breakdown are one estimate. The hand-entered values in seed-foods.ts only
 * stand in if an ingredient is missing.
 */
function withComposition(food: Food): Food {
  const composition = dishCompositions[food.id];
  const categorized = { ...food, category: classifyFoodCategory(food) };
  if (!composition) return categorized;
  const derived = perHundredFromComposition(composition, ingredientIndex);
  return derived ? { ...categorized, composition, nutrientsPer100g: derived } : { ...categorized, composition };
}

function uniqueByBarcode(list: Food[]): Food[] {
  const seen = new Set<string>();
  return list.filter((food) => {
    if (!food.barcode) return true;
    if (seen.has(food.barcode)) return false;
    seen.add(food.barcode);
    return true;
  });
}

function sanitizeOffFood(food: Food): Food | null {
  const assessed = sanitizePackagedNutrients(food.nutrientsPer100g);
  if (assessed.reject) return null;
  return assessed.issues.length ? { ...food, nutrientsPer100g: assessed.nutrients } : food;
}

const baseFoods = uniqueByBarcode([...seedFoods, ...packagedFoods, ...generatedOffFoods.map(sanitizeOffFood).filter((food): food is Food => Boolean(food)), ...userLabelFoods, ...chainFoods, ...(importedFoods as Food[])]);
ingredientIndex = Object.fromEntries(baseFoods.filter((food) => !dishCompositions[food.id]).map((food) => [food.id, food]));

export const foods: Food[] = inferChineseNames(sanitizeInheritedNames(
  uniqueByBarcode([...seedFoods, ...packagedFoods, ...generatedOffFoods.map(sanitizeOffFood).filter((food): food is Food => Boolean(food)), ...userLabelFoods, ...chainFoods, ...(importedFoods as Food[])]).map(withComposition),
), reviewedZhNames);
export const foodsById = Object.fromEntries(foods.map((food) => [food.id, food])) as Record<string, Food>;
export const featuredFoods: Food[] = [...seedFoods, ...packagedFoods].map(withComposition);
export const compositeDishes: Food[] = featuredFoods.filter((food) => food.composition);
