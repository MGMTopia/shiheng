import { displayFoodName, localDateKey, shiftDateKey } from '@/domain/nutrition';
import type { PeriodSummary } from '@/domain/trends';
import type { Food, FoodCategory, FoodLogEntry, NutritionTargets } from '@/types/nutrition';

/** Light, non-judgemental "game" layer: variety challenge, weekly title, walk minutes. */

export const VARIETY_GOAL = 30;

const PLANT_CATEGORIES: FoodCategory[] = ['vegetable', 'fruit'];
const PLANT_WORDS = /豆|坚果|杏仁|核桃|花生|腰果|燕麦|糙米|藜麦|玉米|芝麻|种子|菌|菇|木耳|海带|紫菜|全麦|荞麦|小米|bean|lentil|chickpea|nut|almond|walnut|peanut|oat|quinoa|brown rice|seed|mushroom|seaweed|wholemeal|barley|corn/i;

export type VarietyColour = 'green' | 'red' | 'orange' | 'purple' | 'white' | 'brown';

const COLOUR_WORDS: [VarietyColour, RegExp][] = [
  ['green', /菜|青|绿|西兰花|菠菜|生菜|黄瓜|芦笋|豌豆|毛豆|牛油果|奇异果|猕猴桃|葱|芹|kale|broccoli|spinach|lettuce|cucumber|pea|avocado|kiwi|bok choy|zucchini|green/i],
  ['red', /番茄|西红柿|草莓|红椒|西瓜|樱桃|红豆|覆盆子|tomato|strawberr|capsicum|watermelon|cherr|raspberr|red/i],
  ['orange', /胡萝卜|南瓜|橙|橘|芒果|红薯|木瓜|玉米|carrot|pumpkin|orange|mandarin|mango|sweet potato|papaya|corn/i],
  ['purple', /紫|茄子|蓝莓|葡萄|甜菜|eggplant|blueberr|grape|beetroot|plum|purple/i],
  ['white', /白菜|萝卜|洋葱|大蒜|花菜|香蕉|豆腐|梨|菌|菇|cauliflower|onion|garlic|banana|tofu|pear|mushroom|radish/i],
  ['brown', /燕麦|糙米|坚果|豆|全麦|荞麦|oat|brown rice|nut|bean|lentil|wholemeal|wholegrain/i],
];

export function isPlantFood(food: Food): boolean {
  return PLANT_CATEGORIES.includes(food.category) || PLANT_WORDS.test(`${food.nameZh} ${food.nameEn}`);
}

function varietyKey(food: Food): string {
  // Collapse sources of the same food: "苹果（富士）" and "Apple, raw" become one.
  return displayFoodName(food).replace(/[（(].*$/, '').replace(/[,，].*$/, '').trim().toLowerCase();
}

export type WeeklyVariety = {
  distinctFoods: number;
  plants: string[];
  colours: VarietyColour[];
  newThisWeek: string[];
};

/** Ingredients lighter than this (oil, sauces, garnish) do not count as a plant eaten. */
const MIN_PLANT_INGREDIENT_G = 20;

export function weeklyVariety(
  entries: FoodLogEntry[],
  foodIndex: Record<string, Food>,
  end = localDateKey(),
  lookupIngredient?: (id: string) => Food | undefined,
): WeeklyVariety {
  const start = shiftDateKey(end, -6);
  const inWeek = (entry: FoodLogEntry) => {
    const key = localDateKey(new Date(entry.recordedAt));
    return key >= start && key <= end;
  };
  const before = new Set(entries.filter((entry) => localDateKey(new Date(entry.recordedAt)) < start).map((entry) => entry.foodId));
  const foods = new Map<string, Food>();
  const fresh = new Set<string>();
  for (const entry of entries.filter(inWeek)) {
    const food = foodIndex[entry.foodId];
    if (!food) continue;
    foods.set(varietyKey(food), food);
    if (!before.has(entry.foodId)) fresh.add(displayFoodName(food));
  }
  // A mixed dish counts the plants inside it: 番茄炒蛋 adds 番茄.
  const plantFoods = new Map<string, Food>();
  for (const [key, food] of foods) {
    if (isPlantFood(food)) plantFoods.set(key, food);
    for (const ingredient of food.composition?.ingredients ?? []) {
      if (ingredient.grams < MIN_PLANT_INGREDIENT_G || !lookupIngredient) continue;
      const part = lookupIngredient(ingredient.foodId);
      if (part && isPlantFood(part)) plantFoods.set(varietyKey(part), part);
    }
  }
  const plants = [...plantFoods.values()].map((food) => displayFoodName(food));
  const colours = new Set<VarietyColour>();
  for (const food of plantFoods.values()) {
    const text = `${food.nameZh} ${food.nameEn}`;
    for (const [colour, pattern] of COLOUR_WORDS) if (pattern.test(text)) colours.add(colour);
  }
  return { distinctFoods: foods.size, plants, colours: [...colours], newThisWeek: [...fresh].slice(0, 8) };
}

export type WeeklyTitle = { title: string; line: string };

/** A playful, never shaming title for the week. */
export function weeklyTitle(summary: PeriodSummary, targets: NutritionTargets, variety: WeeklyVariety): WeeklyTitle {
  if (summary.loggedDays === 0) return { title: '神秘食客', line: '这周还没留下线索。随手记一餐就能解锁本周称号。' };
  if (summary.loggedDays <= 2) return { title: '轻装上阵', line: `这周记了 ${summary.loggedDays} 天，够看个大概了。不用天天记，想起来就记。` };
  const protein = summary.averageProteinG ?? 0;
  const veg = summary.groupsAverage.vegetableServes;
  if (variety.plants.length >= 20) return { title: '彩虹收集家', line: `一周吃到 ${variety.plants.length} 种植物性食物，多样性很棒。` };
  if (protein >= targets.proteinG * 0.95) return { title: '蛋白质战士', line: `日均蛋白质 ${Math.round(protein)}g，基本达标。` };
  if (veg >= targets.vegetableServes * 0.8) return { title: '蔬菜担当', line: `日均蔬菜约 ${veg.toFixed(1)} 份。` };
  if (summary.highSodiumDays >= Math.ceil(summary.loggedDays / 2)) return { title: '重口味美食家', line: `有 ${summary.highSodiumDays} 天钠偏高，下周试试少放一勺酱油。` };
  if (veg < targets.vegetableServes * 0.4) return { title: '蔬菜寻找中', line: '蔬菜出场有点少，下一餐加一把青菜就能扭转。' };
  if (variety.distinctFoods >= 25) return { title: '好奇宝宝', line: `这周尝了 ${variety.distinctFoods} 种不同的食物。` };
  return { title: '稳定发挥', line: `记了 ${summary.loggedDays} 天，节奏不错。` };
}

/** Rough brisk-walk equivalent (~4 kcal/min for an average adult). For fun, not a prescription. */
export function walkMinutes(kcal: number): number {
  return Math.max(1, Math.round(kcal / 4));
}

export function daysSinceLastEntry(entries: FoodLogEntry[], today = localDateKey()): number | null {
  if (!entries.length) return null;
  const last = entries.reduce((latest, entry) => entry.recordedAt > latest ? entry.recordedAt : latest, entries[0].recordedAt);
  const lastKey = localDateKey(new Date(last));
  let days = 0;
  let cursor = today;
  while (cursor > lastKey && days < 365) {
    cursor = shiftDateKey(cursor, -1);
    days += 1;
  }
  return days;
}

export function comebackMessage(days: number | null): string | null {
  if (days == null || days < 2) return null;
  if (days < 7) return `${days} 天没记也没关系。想补就用一句话补昨天，不想补就从今天开始。`;
  return '欢迎回来！之前的记录都在。从这一餐重新开始就好。';
}
