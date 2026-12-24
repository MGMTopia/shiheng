import { compositeDishes, foods } from '@/data/foods';
import { createFoodIndex, findByBarcode, foodCluster, searchCatalog } from '@/data/catalog';
import type { FoodRepository, FoodSearchQuery } from '@/data/food-repository-types';
import { buildVocabulary, searchWithTolerance, toSimplified } from '@/domain/search-variants';

let vocabulary: Map<string, number> | undefined;

export function createMemoryFoodRepository(): FoodRepository {
  return {
    search(query: FoodSearchQuery) {
      return searchWithTolerance(
        query,
        (options) => searchCatalog({ ...options, query: toSimplified(options.query ?? '') }),
        () => (vocabulary ??= buildVocabulary(foods.map((food) => food.nameEn))),
      );
    },
    mealTerms(text) {
      const query = text.toLowerCase();
      return [...new Set(foods.flatMap((food) => [food.nameZh, food.nameEn, ...(food.source.dataset === 'chain-official' ? [] : food.aliases)]
        .filter((term) => term.length >= 2 && term.length <= 64 && query.includes(term.toLowerCase()))))];
    },
    getById(id, customFoods = []) {
      return createFoodIndex(customFoods)[id];
    },
    getByIds(ids, customFoods = []) {
      const index = createFoodIndex(customFoods);
      return Object.fromEntries(ids.filter((id) => index[id]).map((id) => [id, index[id]]));
    },
    getByBarcode(barcode, customFoods = []) {
      return findByBarcode(barcode, customFoods);
    },
    cluster(foodId, customFoods = []) {
      return foodCluster(foodId, customFoods);
    },
    listCompositeDishes(customFoods = []) {
      return [...customFoods.filter((food) => food.composition), ...compositeDishes];
    },
  };
}

const memoryRepository = createMemoryFoodRepository();

export function getMemoryFoodRepository(): FoodRepository {
  return memoryRepository;
}
