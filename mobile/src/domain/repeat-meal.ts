import { localDateKey } from '@/domain/nutrition';
import type { Food, FoodLogEntry, MealType, OilLevel } from '@/types/nutrition';

export type RepeatDraftItem = {
  key: string;
  foodId: string;
  servings: number;
  oilLevel?: OilLevel;
  sharedWith?: number;
  portionShare?: number;
  included: boolean;
  missing: boolean;
};

export function mealEntriesForDate(entries: FoodLogEntry[], meal: MealType, dateKey: string): FoodLogEntry[] {
  return entries.filter((entry) => entry.meal === meal && localDateKey(new Date(entry.recordedAt)) === dateKey);
}

export function draftRepeatMeal(source: FoodLogEntry[], foodIndex: Record<string, Food>): RepeatDraftItem[] {
  return source.map((entry) => {
    const missing = !foodIndex[entry.foodId];
    return {
      key: entry.id,
      foodId: entry.foodId,
      servings: entry.servings,
      oilLevel: entry.oilLevel,
      sharedWith: entry.sharedWith,
      portionShare: entry.portionShare,
      included: !missing,
      missing,
    };
  });
}

export function writableRepeatItems(draft: RepeatDraftItem[]): RepeatDraftItem[] {
  return draft.filter((item) => item.included && !item.missing);
}

export function sourceMealUnchanged(before: FoodLogEntry[], after: FoodLogEntry[]): boolean {
  if (before.length !== after.length) return false;
  return before.every((entry, index) => {
    const next = after[index];
    return next
      && next.id === entry.id
      && next.foodId === entry.foodId
      && next.servings === entry.servings
      && next.recordedAt === entry.recordedAt
      && next.portionShare === entry.portionShare
      && next.oilLevel === entry.oilLevel;
  });
}
