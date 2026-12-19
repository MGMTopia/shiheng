import type { FoodCategory, MealType, Nutrients } from '@/types/nutrition';

/**
 * Prompts and output validation for the AI helper. Pure functions so the domain tests can
 * check that whatever a model returns is clamped into safe, display-ready values.
 */

const CATEGORIES: FoodCategory[] = ['staple', 'protein', 'vegetable', 'fruit', 'dairy', 'mixed', 'snack', 'drink', 'condiment'];
const MEALS: MealType[] = ['breakfast', 'lunch', 'dinner', 'snack'];

export type AiMealItem = {
  nameZh: string;
  nameEn: string;
  grams: number;
  liquid: boolean;
  category: FoodCategory;
  searchTerms: string[];
  per100g: Nutrients;
  note?: string;
  /** per100g is only a stand-in (no model, no catalog match): never log it as data. */
  placeholder?: boolean;
};

export type AiMealResult = { items: AiMealItem[]; meal?: MealType; summary?: string };

export type AiLabelResult = {
  nameZh: string;
  nameEn: string;
  brand?: string;
  servingLabel: string;
  servingGrams: number;
  liquid: boolean;
  category: FoodCategory;
  per100g: Nutrients;
  barcode?: string;
};

export type AiDish = {
  nameZh: string;
  nameEn: string;
  servings: number;
  minutes: number;
  ingredients: { name: string; grams: number }[];
  steps: string[];
  perServingGrams: number;
  per100g: Nutrients;
  why?: string;
  tags: string[];
};

export type AiDishesResult = { dishes: AiDish[] };

const NUTRIENT_JSON = '{"energyKcal":数字,"proteinG":数字,"fatG":数字,"saturatedFatG":数字,"carbsG":数字,"sugarG":数字,"fibreG":数字,"sodiumMg":数字}';

const SHARED_RULES = [
  '你是澳洲华人家庭的营养记录助手，只做一般饮食估算，不做医疗判断。',
  '只输出一个 JSON 对象，不要 markdown，不要解释。',
  '营养数值按每 100 克（液体按每 100 毫升）给出；钠单位 mg，其余 g，能量 kcal。不知道的营养素填 null，不要编造成 0。',
  '份量按澳洲/中国家庭常见份量估计：一碗米饭约 150–200 克，一杯奶茶约 500 毫升，一份外卖盒饭约 450 克。',
].join('\n');

export const MEAL_PARSE_SYSTEM = `${SHARED_RULES}
任务：把用户描述（文字或照片）拆成逐项食物。
- 合菜/一桌菜：按用户说的人数或“我吃了多少”估算**用户本人**实际吃下的克数。
- 奶茶/咖啡要体现糖度和配料（珍珠、奶盖）。
- 带汤/油的家常菜，按家常用油估算。
- searchTerms 给 2–4 个用于在食物库检索的短词（中文和英文各至少一个，如 "米饭","rice"）。
- meal 用 breakfast/lunch/dinner/snack 之一，无法判断填 null。
输出格式：{"meal":..., "summary":"一句话概括", "items":[{"nameZh":"","nameEn":"","grams":数字,"liquid":布尔,"category":"staple|protein|vegetable|fruit|dairy|mixed|snack|drink|condiment","searchTerms":[""],"per100g":${NUTRIENT_JSON},"note":"可选，说明估算依据"}]}`;

export const LABEL_READ_SYSTEM = `${SHARED_RULES}
任务：读取包装食品照片上的营养成分表（Nutrition Information Panel）和包装名称。
- 澳洲标签通常同时有 Per serve 和 Per 100g/100mL：优先取 Per 100g/100mL 一列。只有每份数值时，用每份克数换算成每 100 克。
- 标签能量常写 kJ：请换算为 kcal（kJ ÷ 4.184）。
- 钠通常是 mg；若写 g 请换成 mg。
- nameZh 用简洁中文译名，nameEn 用包装上的英文产品名；brand 为品牌。
- servingLabel 用中文家常单位描述一份（如 "1 包"、"2 片"、"1 杯"），servingGrams 为一份克数或毫升数。
- 看得到条码数字就填 barcode，否则 null。
输出格式：{"nameZh":"","nameEn":"","brand":"","servingLabel":"","servingGrams":数字,"liquid":布尔,"category":"staple|protein|vegetable|fruit|dairy|mixed|snack|drink|condiment","barcode":null,"per100g":${NUTRIENT_JSON}}`;

export const DISHES_SYSTEM = `${SHARED_RULES}
任务：给出可以在普通家庭厨房完成的中式/家常菜方案。
- 优先使用用户已有的食材，缺的只能是常见、澳洲超市或亚超容易买到的东西。
- 每道菜给出食材克数（整道菜用量）、3–6 步简短做法、份数、所需分钟数、每份熟重克数、每 100 克熟食营养估算。
- why 用一句话说明这道菜如何补上用户今天的营养缺口（不夸大、不说治病）。
- tags 从 ["快手","带饭","清淡","高蛋白","多蔬菜","少盐","下饭"] 里选。
输出格式：{"dishes":[{"nameZh":"","nameEn":"","servings":数字,"minutes":数字,"ingredients":[{"name":"","grams":数字}],"steps":[""],"perServingGrams":数字,"per100g":${NUTRIENT_JSON},"why":"","tags":[""]}]}`;

export function mealParsePrompt(text: string, hasPhoto: boolean): string {
  const now = new Date();
  const hour = now.getHours();
  return [
    hasPhoto ? '照片里是我这一餐。' : '',
    text.trim() ? `我的描述：${text.trim()}` : '请根据照片判断。',
    `现在是当地时间 ${hour} 点。`,
  ].filter(Boolean).join('\n');
}

export function dishesPrompt(input: { pantry: string; gaps: string[]; people: number; preference?: string; count?: number }): string {
  return [
    `家里现有：${input.pantry.trim() || '（没说，按常见食材）'}`,
    `吃饭人数：${input.people}`,
    input.gaps.length ? `我今天的营养情况：${input.gaps.join('；')}` : '',
    input.preference?.trim() ? `偏好/限制：${input.preference.trim()}` : '',
    `请给 ${input.count ?? 3} 道菜。`,
  ].filter(Boolean).join('\n');
}

export function recipeFromTextPrompt(text: string): string {
  return `把下面这道菜（可能是一句话，也可能是从小红书/网页复制的菜谱）整理成 1 道菜，保留原来的食材和步骤，补全缺少的克数：\n${text.trim()}`;
}

// ---------- validation ----------

export function extractJsonObject(text: string): unknown {
  if (!text) return null;
  const cleaned = text.replace(/```(?:json)?/gi, '').trim();
  const start = cleaned.indexOf('{');
  const end = cleaned.lastIndexOf('}');
  if (start < 0 || end <= start) return null;
  try {
    return JSON.parse(cleaned.slice(start, end + 1));
  } catch {
    return null;
  }
}

function num(value: unknown): number | null {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value === 'string') {
    const parsed = Number(value.replace(/[^\d.\-]/g, ''));
    return value.trim() && Number.isFinite(parsed) ? parsed : null;
  }
  return null;
}

function clamp(value: number | null, min: number, max: number): number | null {
  if (value == null || value < 0) return null;
  return Math.min(max, Math.max(min, Math.round(value * 10) / 10));
}

function str(value: unknown, max = 60): string {
  return typeof value === 'string' ? value.trim().slice(0, max) : '';
}

export function normalizeNutrients(value: unknown): Nutrients {
  const row = (value && typeof value === 'object' ? value : {}) as Record<string, unknown>;
  let kcal = num(row.energyKcal);
  const kj = num(row.energyKj);
  if (kcal == null && kj != null) kcal = kj / 4.184;
  return {
    energyKcal: clamp(kcal, 0, 950) ?? 0,
    proteinG: clamp(num(row.proteinG), 0, 100),
    fatG: clamp(num(row.fatG), 0, 100),
    saturatedFatG: clamp(num(row.saturatedFatG), 0, 100),
    carbsG: clamp(num(row.carbsG), 0, 100),
    sugarG: clamp(num(row.sugarG), 0, 100),
    fibreG: clamp(num(row.fibreG), 0, 100),
    sodiumMg: clamp(num(row.sodiumMg), 0, 40000),
  };
}

function category(value: unknown, fallback: FoodCategory = 'mixed'): FoodCategory {
  return typeof value === 'string' && (CATEGORIES as string[]).includes(value) ? value as FoodCategory : fallback;
}

export function normalizeMealResult(value: unknown): AiMealResult {
  const row = (value && typeof value === 'object' ? value : {}) as Record<string, unknown>;
  const items = Array.isArray(row.items) ? row.items : [];
  const parsed: AiMealItem[] = [];
  for (const raw of items.slice(0, 12)) {
    if (!raw || typeof raw !== 'object') continue;
    const item = raw as Record<string, unknown>;
    const nameZh = str(item.nameZh) || str(item.nameEn);
    if (!nameZh) continue;
    const grams = clamp(num(item.grams), 1, 3000) ?? 100;
    const terms = Array.isArray(item.searchTerms) ? item.searchTerms.map((term) => str(term, 30)).filter(Boolean).slice(0, 4) : [];
    parsed.push({
      nameZh,
      nameEn: str(item.nameEn) || nameZh,
      grams,
      liquid: item.liquid === true,
      category: category(item.category),
      searchTerms: terms.length ? terms : [nameZh],
      per100g: normalizeNutrients(item.per100g),
      note: str(item.note, 120) || undefined,
    });
  }
  const meal = typeof row.meal === 'string' && (MEALS as string[]).includes(row.meal) ? row.meal as MealType : undefined;
  return { items: parsed, meal, summary: str(row.summary, 80) || undefined };
}

export function normalizeLabelResult(value: unknown): AiLabelResult | null {
  const row = (value && typeof value === 'object' ? value : {}) as Record<string, unknown>;
  const nameZh = str(row.nameZh) || str(row.nameEn);
  const per100g = normalizeNutrients(row.per100g);
  if (!nameZh || per100g.energyKcal <= 0) return null;
  const barcode = str(row.barcode, 20).replace(/\D/g, '');
  return {
    nameZh,
    nameEn: str(row.nameEn) || nameZh,
    brand: str(row.brand) || undefined,
    servingLabel: str(row.servingLabel, 20) || '1 份',
    servingGrams: clamp(num(row.servingGrams), 1, 3000) ?? 100,
    liquid: row.liquid === true,
    category: category(row.category, 'snack'),
    per100g,
    barcode: barcode.length >= 8 ? barcode : undefined,
  };
}

export function normalizeDishes(value: unknown): AiDishesResult {
  const row = (value && typeof value === 'object' ? value : {}) as Record<string, unknown>;
  const dishes = Array.isArray(row.dishes) ? row.dishes : [];
  const parsed: AiDish[] = [];
  for (const raw of dishes.slice(0, 5)) {
    if (!raw || typeof raw !== 'object') continue;
    const dish = raw as Record<string, unknown>;
    const nameZh = str(dish.nameZh) || str(dish.nameEn);
    if (!nameZh) continue;
    const ingredients = Array.isArray(dish.ingredients) ? dish.ingredients.flatMap((item) => {
      if (!item || typeof item !== 'object') return [];
      const ing = item as Record<string, unknown>;
      const name = str(ing.name, 30);
      return name ? [{ name, grams: clamp(num(ing.grams), 1, 5000) ?? 0 }] : [];
    }).slice(0, 20) : [];
    const steps = Array.isArray(dish.steps) ? dish.steps.map((step) => str(step, 160)).filter(Boolean).slice(0, 10) : [];
    parsed.push({
      nameZh,
      nameEn: str(dish.nameEn) || nameZh,
      servings: Math.round(clamp(num(dish.servings), 1, 12) ?? 2),
      minutes: Math.round(clamp(num(dish.minutes), 1, 240) ?? 20),
      ingredients,
      steps,
      perServingGrams: clamp(num(dish.perServingGrams), 20, 2000) ?? 300,
      per100g: normalizeNutrients(dish.per100g),
      why: str(dish.why, 120) || undefined,
      tags: Array.isArray(dish.tags) ? dish.tags.map((tag) => str(tag, 8)).filter(Boolean).slice(0, 4) : [],
    });
  }
  return { dishes: parsed };
}
