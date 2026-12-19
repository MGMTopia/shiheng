import type { AiMealItem, AiMealResult } from '@/domain/ai-schema';
import type { FoodCategory, MealType, Nutrients } from '@/types/nutrition';

const MEAL_HINTS: { meal: MealType; words: string[] }[] = [
  { meal: 'breakfast', words: ['早餐', '早饭', '早上'] },
  { meal: 'lunch', words: ['午餐', '午饭', '中午'] },
  { meal: 'dinner', words: ['晚餐', '晚饭', '晚上'] },
  { meal: 'snack', words: ['加餐', '夜宵', '零食'] },
];

const UNIT_GRAMS: { pattern: RegExp; grams: number; liquid?: boolean }[] = [
  { pattern: /(\d+(?:\.\d+)?)\s*(克|g)\b/i, grams: 1 },
  { pattern: /(\d+(?:\.\d+)?)\s*(毫升|ml)\b/i, grams: 1, liquid: true },
  { pattern: /半\s*碗/, grams: 100 },
  { pattern: /(?:一|1)\s*碗/, grams: 200 },
  { pattern: /(?:两|2)\s*碗/, grams: 400 },
  { pattern: /半\s*杯/, grams: 150, liquid: true },
  { pattern: /(?:一|1)\s*杯/, grams: 250, liquid: true },
  { pattern: /半\s*瓶/, grams: 300, liquid: true },
  { pattern: /(?:一|1)\s*瓶/, grams: 600, liquid: true },
  { pattern: /(?:一|1)\s*份/, grams: 250 },
  { pattern: /(?:一|1)\s*个/, grams: 60 },
  { pattern: /(?:两|2)\s*个/, grams: 120 },
  { pattern: /(?:一|1)\s*片/, grams: 30 },
  { pattern: /(?:两|2)\s*片/, grams: 60 },
];

const FALLBACK_PER_100G: Nutrients = {
  energyKcal: 150, proteinG: 6, carbsG: 18, fatG: 6, fibreG: 1.5, sodiumMg: 280, saturatedFatG: 2, sugarG: 3,
};

/** Split a spoken meal sentence into catalog-searchable items. No model required. */
export function parseMealLocally(text: string): AiMealResult {
  const raw = text.trim();
  const meal = MEAL_HINTS.find((item) => item.words.some((word) => raw.includes(word)))?.meal;
  const cleaned = raw
    .replace(/早餐|早饭|午餐|午饭|晚餐|晚饭|加餐|夜宵|早上|中午|晚上/g, ' ')
    .replace(/我吃了|吃了|喝了|来了|加了/g, ' ')
    .trim();
  const parts = cleaned
    .split(/[，,。；;、]|以及|还有|加上|加|和|配/)
    .map((part) => part.replace(/^[的了\s]+|[的了\s]+$/g, ''))
    .filter((part) => part.length >= 1);

  const items = parts.slice(0, 8).map((part) => toItem(part));
  return {
    meal,
    summary: items.length ? `本机拆成 ${items.length} 项，营养只用食物库的数值。` : undefined,
    items,
  };
}

function toItem(part: string): AiMealItem {
  const portion = readPortion(part);
  const name = part
    .replace(/(\d+(?:\.\d+)?)\s*(克|g|毫升|ml|碗|杯|瓶|份|个|片)/gi, ' ')
    .replace(/半\s*(碗|杯|瓶)/g, ' ')
    .replace(/[一二两三四五六七八九十]\s*(碗|杯|瓶|份|个|片)/g, ' ')
    .replace(/\s+/g, '')
    .trim() || part;
  return {
    nameZh: name,
    nameEn: name,
    grams: portion.grams,
    liquid: portion.liquid || /奶茶|咖啡|豆浆|可乐|果汁|牛奶|拿铁/.test(name),
    category: guessCategory(name),
    searchTerms: [name],
    per100g: FALLBACK_PER_100G,
    placeholder: true,
  };
}

function readPortion(part: string): { grams: number; liquid: boolean } {
  if (/(?:一|1)\s*杯/.test(part) && /奶茶|果茶|珍珠/.test(part)) return { grams: 500, liquid: true };
  if (/(?:一|1)\s*碗/.test(part) && /面|粉|汤|粥/.test(part) && !/米饭/.test(part)) return { grams: 450, liquid: false };
  for (const unit of UNIT_GRAMS) {
    const match = part.match(unit.pattern);
    if (!match) continue;
    const amount = match[1] ? Number(match[1]) : 1;
    const grams = unit.grams === 1 ? amount : unit.grams * (Number.isFinite(amount) ? amount : 1);
    return { grams: Math.max(5, Math.round(grams)), liquid: Boolean(unit.liquid) };
  }
  if (/米饭|饭/.test(part)) return { grams: 180, liquid: false };
  if (/奶茶|果茶/.test(part)) return { grams: 500, liquid: true };
  if (/咖啡|拿铁|豆浆|牛奶/.test(part)) return { grams: 300, liquid: true };
  return { grams: 150, liquid: false };
}

function guessCategory(name: string): FoodCategory {
  if (/奶茶|咖啡|豆浆|可乐|果汁|牛奶|拿铁|茶/.test(name)) return 'drink';
  if (/饭|面|粥|粉|吐司|面包|饺/.test(name)) return 'staple';
  if (/蛋|鸡|牛|鱼|豆腐|肉/.test(name)) return 'protein';
  if (/菜|青菜|西兰花|白菜/.test(name)) return 'vegetable';
  if (/苹果|香蕉|橙|莓/.test(name)) return 'fruit';
  return 'mixed';
}
