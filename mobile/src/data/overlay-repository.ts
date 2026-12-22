import type { FoodRepository } from '@/data/food-repository-types';
import { applyOverlay, overlayMap } from '@/domain/overlay';
import type { Food, FoodOverlay } from '@/types/nutrition';

export function wrapRepositoryWithOverlays(base: FoodRepository, overlays: FoodOverlay[]): FoodRepository {
  const map = overlayMap(overlays);
  const paint = (food: Food | undefined) => (food ? applyOverlay(food, map[food.id]) : undefined);
  const paintMany = (foods: Food[]) => foods.map((food) => applyOverlay(food, map[food.id]));

  return {
    mealTerms: base.mealTerms,
    search(query) {
      return paintMany(base.search(query));
    },
    getById(id, customFoods = []) {
      return paint(base.getById(id, customFoods));
    },
    getByIds(ids, customFoods = []) {
      const found = base.getByIds(ids, customFoods);
      const result: Record<string, Food> = {};
      for (const [id, food] of Object.entries(found)) result[id] = applyOverlay(food, map[id]);
      return result;
    },
    getByBarcode(barcode, customFoods = []) {
      return paint(base.getByBarcode(barcode, customFoods));
    },
    cluster(foodId, customFoods = []) {
      return paintMany(base.cluster(foodId, customFoods));
    },
    listCompositeDishes(customFoods = []) {
      return paintMany(base.listCompositeDishes(customFoods));
    },
  };
}
