import type { Food, FoodCategory, MealPlanSlot, Recipe, WeekPlan } from '@/types/nutrition';

export type ShoppingAisle = 'produce' | 'protein' | 'dairy' | 'pantry' | 'drinks' | 'snacks' | 'other';

export const AISLE_LABELS: Record<ShoppingAisle, { zh: string; en: string }> = {
  produce: { zh: '蔬果', en: 'Produce' },
  protein: { zh: '肉蛋豆', en: 'Protein' },
  dairy: { zh: '奶制品', en: 'Dairy' },
  pantry: { zh: '主食干货', en: 'Pantry' },
  drinks: { zh: '饮料', en: 'Drinks' },
  snacks: { zh: '零食', en: 'Snacks' },
  other: { zh: '其他', en: 'Other' },
};

export type ShoppingItem = {
  key: string;
  nameZh: string;
  nameEn: string;
  aisle: ShoppingAisle;
  grams: number;
};

export function aisleForCategory(category: FoodCategory): ShoppingAisle {
  if (category === 'vegetable' || category === 'fruit') return 'produce';
  if (category === 'protein') return 'protein';
  if (category === 'dairy') return 'dairy';
  if (category === 'staple' || category === 'condiment' || category === 'mixed') return 'pantry';
  if (category === 'drink') return 'drinks';
  if (category === 'snack') return 'snacks';
  return 'other';
}

export function emptyWeekPlan(): WeekPlan {
  return { slots: [] };
}

export function buildShoppingList(
  plan: WeekPlan,
  recipes: Recipe[],
  foodsById: Record<string, Food>,
  lookupIngredient: (id: string) => Food | undefined = (id) => foodsById[id],
): ShoppingItem[] {
  const totals = new Map<string, ShoppingItem>();
  // A home-style dish is not something you buy: list what goes into it, scaled to the amount eaten.
  const add = (food: Food, grams: number) => {
    const composition = food.composition;
    if (composition && composition.yieldGrams > 0) {
      const factor = grams / composition.yieldGrams;
      let expanded = false;
      for (const ingredient of composition.ingredients) {
        const part = lookupIngredient(ingredient.foodId);
        if (!part) continue;
        addRaw(part, ingredient.grams * factor);
        expanded = true;
      }
      if (expanded) return;
    }
    addRaw(food, grams);
  };
  const addRaw = (food: Food, grams: number) => {
    const current = totals.get(food.id);
    if (current) current.grams += grams;
    else totals.set(food.id, {
      key: food.id,
      nameZh: food.nameZh,
      nameEn: food.nameEn,
      aisle: aisleForCategory(food.category),
      grams,
    });
  };

  for (const slot of plan.slots) {
    if (slot.recipeId) {
      const recipe = recipes.find((item) => item.id === slot.recipeId);
      if (!recipe) continue;
      for (const item of recipe.items) {
        const food = foodsById[item.foodId];
        if (food) add(food, food.servingGrams * item.servings);
      }
      continue;
    }
    if (slot.foodId) {
      const food = foodsById[slot.foodId];
      if (food) add(food, food.servingGrams);
    }
  }

  return [...totals.values()].map((item) => ({ ...item, grams: Math.round(item.grams) })).sort((a, b) => a.aisle.localeCompare(b.aisle) || a.nameZh.localeCompare(b.nameZh, 'zh'));
}

export function upsertPlanSlot(plan: WeekPlan, slot: MealPlanSlot): WeekPlan {
  const slots = plan.slots.filter((item) => !(item.weekday === slot.weekday && item.meal === slot.meal));
  return { slots: [...slots, slot] };
}
