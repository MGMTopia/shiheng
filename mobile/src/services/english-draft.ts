import { useSyncExternalStore } from 'react';
import type { MealType, OilLevel } from '@/types/nutrition';

export type EnglishDraftItem = {
  foodId: string;
  servings: number;
  meal: MealType;
  oilLevel?: OilLevel;
  sharedWith?: number;
  portionShare?: number;
  dateKey?: string;
};

let items: EnglishDraftItem[] = [];
const listeners = new Set<() => void>();

function emit() {
  for (const listener of listeners) listener();
}

export function getEnglishDraft(): EnglishDraftItem[] {
  return items;
}

export function upsertEnglishDraft(next: EnglishDraftItem): void {
  const index = items.findIndex((item) => item.foodId === next.foodId);
  items = index >= 0 ? items.map((item, current) => current === index ? next : item) : [...items, next];
  emit();
}

export function removeEnglishDraft(foodId: string): void {
  items = items.filter((item) => item.foodId !== foodId);
  emit();
}

export function clearEnglishDraft(): void {
  items = [];
  emit();
}

export function setEnglishDraftMeal(meal: MealType): void {
  items = items.map((item) => ({ ...item, meal }));
  emit();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useEnglishDraft(): EnglishDraftItem[] {
  return useSyncExternalStore(subscribe, getEnglishDraft, getEnglishDraft);
}
