import type { Food, FoodCategory, MealPlanSlot, MealType, PlanAvoid, Recipe, WeekPlan, Weekday } from '@/types/nutrition';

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
        addRaw(part, ingredient.grams * factor, ingredient.label);
        expanded = true;
      }
      if (expanded) return;
    }
    addRaw(food, grams);
  };
  const addRaw = (food: Food, grams: number, label?: string) => {
    const current = totals.get(food.id);
    if (current) current.grams += grams;
    else totals.set(food.id, {
      key: food.id,
      nameZh: label ?? food.nameZh,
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

  const people = Math.max(1, plan.people ?? 1);
  return [...totals.values()].map((item) => ({ ...item, grams: Math.round(item.grams * people) })).sort((a, b) => a.aisle.localeCompare(b.aisle) || a.nameZh.localeCompare(b.nameZh, 'zh'));
}

export function upsertPlanSlot(plan: WeekPlan, slot: MealPlanSlot): WeekPlan {
  const slots = plan.slots.filter((item) => !(item.weekday === slot.weekday && item.meal === slot.meal));
  return { ...plan, slots: [...slots, slot] };
}

export const PLAN_AVOID_LABELS: Record<PlanAvoid, string> = {
  beef: '不吃牛', pork: '不吃猪', chicken: '不吃鸡', lamb: '不吃羊', seafood: '不吃海鲜', spicy: '不吃辣',
};

const AVOID_PATTERNS: Record<PlanAvoid, RegExp> = {
  beef: /牛/,
  pork: /猪|五花|里脊|肋排|排骨|叉烧|腊肠|回锅|红烧肉|肉丝|肉末|木须|云吞|饺|烧卖|小笼|春卷|瘦肉/,
  chicken: /鸡(?!蛋)/,
  lamb: /羊/,
  seafood: /虾|鱼(?!香)|蟹|三文|金枪|海鲜/,
  spicy: /麻婆|麻辣|辣|宫保|担担|回锅|鱼香|水煮|豆瓣|咖喱/,
};

/** What a dish contains, from its name and the cook's names of its ingredients. */
export function dishAvoidTags(food: Pick<Food, 'nameZh' | 'composition'>): PlanAvoid[] {
  const text = `${food.nameZh} ${(food.composition?.ingredients ?? []).map((item) => item.label ?? '').join(' ')}`;
  return (Object.keys(AVOID_PATTERNS) as PlanAvoid[]).filter((tag) => AVOID_PATTERNS[tag].test(text));
}

const WEEK: Weekday[] = [1, 2, 3, 4, 5, 6, 0];

/**
 * Fill empty lunch and dinner slots with home-style dishes the household eats:
 * no repeats in a week, no dish with an avoided ingredient, and a different main from the day before.
 */
export function autofillWeek(plan: WeekPlan, dishes: Food[], seed: number, meals: MealType[] = ['lunch', 'dinner']): MealPlanSlot[] {
  const avoid = new Set(plan.avoid ?? []);
  const allowed = dishes.filter((dish) => dish.composition && !dishAvoidTags(dish).some((tag) => avoid.has(tag)));
  if (!allowed.length) return plan.slots;
  let state = seed % 2147483647 || 1;
  const random = () => { state = (state * 48271) % 2147483647; return state / 2147483647; };
  const pool = [...allowed].sort(() => random() - 0.5);
  const used = new Set(plan.slots.map((slot) => slot.foodId).filter(Boolean));
  const slots = [...plan.slots];
  let lastMain = '';
  for (const weekday of WEEK) {
    for (const meal of meals) {
      if (slots.some((slot) => slot.weekday === weekday && slot.meal === meal)) continue;
      const pick = pool.find((dish) => !used.has(dish.id) && mainOf(dish) !== lastMain) ?? pool.find((dish) => !used.has(dish.id)) ?? pool[Math.floor(random() * pool.length)];
      used.add(pick.id);
      lastMain = mainOf(pick);
      slots.push({ weekday, meal, foodId: pick.id, label: pick.nameZh });
    }
  }
  return slots;
}

function mainOf(food: Pick<Food, 'nameZh' | 'composition'>): string {
  return dishAvoidTags(food).find((tag) => tag !== 'spicy') ?? 'veg';
}
