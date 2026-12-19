import { createContext, useContext, useMemo } from 'react';
import { wrapRepositoryWithOverlays } from '@/data/overlay-repository';
import type { FoodRepository } from '@/data/food-repository-types';
import { useKitchen } from '@/store/nutrition-store';

export const FoodRepositoryContext = createContext<FoodRepository | null>(null);

export function useFoodRepository(): FoodRepository {
  const value = useContext(FoodRepositoryContext);
  const { overlays } = useKitchen();
  const wrapped = useMemo(() => (value ? wrapRepositoryWithOverlays(value, overlays) : null), [overlays, value]);
  if (!wrapped) throw new Error('useFoodRepository must be used within CatalogProvider');
  return wrapped;
}
