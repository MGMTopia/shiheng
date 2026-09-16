import { type PropsWithChildren, useMemo } from 'react';
import { FoodPackProvider } from '@/data/food-pack-provider';
import { FoodRepositoryContext } from '@/data/food-repository-context';
import { createMemoryFoodRepository } from '@/data/memory-food-repository';

/** Web keeps the in-memory catalog. SQLite + 20MB+ foods.db is native-only. */
export function CatalogProvider({ children }: PropsWithChildren) {
  const repository = useMemo(() => createMemoryFoodRepository(), []);
  return (
    <FoodRepositoryContext.Provider value={repository}>
      <FoodPackProvider>{children}</FoodPackProvider>
    </FoodRepositoryContext.Provider>
  );
}
