import { clampPortionShare } from '@/domain/nutrition';
import type { Food, OilLevel } from '@/types/nutrition';

export function quickLogPortion(food: Food, grams: number, share: number, sharedWith: number, oilLevel?: OilLevel) {
  const portionShare = clampPortionShare(share);
  return {
    foodId: food.id,
    servings: grams / food.servingGrams,
    portionShare,
    sharedWith: portionShare < 1 ? sharedWith : 1,
    oilLevel,
  };
}
