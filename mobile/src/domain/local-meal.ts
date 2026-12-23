import type { AiMealItem, AiMealResult } from '@/domain/ai-schema';
import { findMealIngredient, isFillerOnly, splitMealIngredientList } from '@/domain/meal-ingredients';
import type { FoodCategory, MealType, Nutrients } from '@/types/nutrition';

const MEAL_HINTS: { meal: MealType; words: string[] }[] = [
  { meal: 'breakfast', words: ['早餐', '早饭', '早上', 'breakfast', 'brekkie'] },
  { meal: 'lunch', words: ['午餐', '午饭', '中午', 'lunch'] },
  { meal: 'dinner', words: ['晚餐', '晚饭', '晚上', 'dinner'] },
  { meal: 'snack', words: ['加餐', '夜宵', '零食', 'snack', 'supper'] },
];

const UNIT_GRAMS_EN: { pattern: RegExp; grams: number; liquid?: boolean }[] = [
  { pattern: /(\d+(?:\.\d+)?)\s*(g|grams?)\b/i, grams: 1 },
  { pattern: /(\d+(?:\.\d+)?)\s*(ml|millilitres?)\b/i, grams: 1, liquid: true },
  { pattern: /\bhalf\s+(a\s+)?bowl\b/i, grams: 100 },
  { pattern: /\b(a|one|1)\s+bowl\b/i, grams: 200 },
  { pattern: /\b(two|2)\s+bowls\b/i, grams: 400 },
  { pattern: /\bhalf\s+(a\s+)?cup\b/i, grams: 150, liquid: true },
  { pattern: /\b(a|one|1)\s+cup\b/i, grams: 250, liquid: true },
  { pattern: /\b(a|one|1)\s+bottle\b/i, grams: 600, liquid: true },
  { pattern: /\b(a|one|1)\s+(serve|serving|pack)\b/i, grams: 250 },
  { pattern: /\b(two|2)\s+slices?\b/i, grams: 60 },
  { pattern: /\b(a|one|1)\s+slice\b/i, grams: 30 },
  { pattern: /\b(an|a|one|1)\s+egg\b/i, grams: 60 },
  { pattern: /\b(two|2)\s+eggs\b/i, grams: 120 },
  { pattern: /\b(three|3)\s+eggs\b/i, grams: 180 },
];

const UNIT_GRAMS: { pattern: RegExp; grams: number; liquid?: boolean }[] = [
  { pattern: /(\d+(?:\.\d+)?)\s*(克|g\b)/i, grams: 1 },
  { pattern: /(\d+(?:\.\d+)?)\s*(毫升|ml\b)/i, grams: 1, liquid: true },
  { pattern: /半\s*碗/, grams: 100 },
  { pattern: /(?:一|1)\s*碗/, grams: 200 },
  { pattern: /(?:两|2)\s*碗/, grams: 400 },
  { pattern: /半\s*杯/, grams: 150, liquid: true },
  { pattern: /(?:一|1)\s*杯/, grams: 250, liquid: true },
  { pattern: /半\s*瓶/, grams: 300, liquid: true },
  { pattern: /(?:一|1)\s*瓶/, grams: 600, liquid: true },
  { pattern: /(?:一|1)\s*罐/, grams: 330, liquid: true },
  { pattern: /(?:一|1)\s*份/, grams: 250 },
  { pattern: /(?:一|1)\s*个/, grams: 60 },
  { pattern: /(?:两|2)\s*个/, grams: 120 },
  { pattern: /(?:一|1)\s*片/, grams: 30 },
  { pattern: /(?:两|2)\s*片/, grams: 60 },
];

const FALLBACK_PER_100G: Nutrients = {
  energyKcal: 150, proteinG: 6, carbsG: 18, fatG: 6, fibreG: 1.5, sodiumMg: 280, saturatedFatG: 2, sugarG: 3,
};

const HOT_POT = 'hot[\\s-]*pot|shabu[\\s-]+shabu';

export function isUnspecifiedHotPot(name: string): boolean {
  return findMealIngredient(name)?.zh === '火锅';
}

/** Split a spoken meal sentence into catalog-searchable items. No model required. */
export function parseMealLocally(text: string, language: 'zh' | 'en' = 'zh', catalogTerms: readonly string[] = []): AiMealResult {
  const raw = text.normalize('NFKC').trim();
  const meal = MEAL_HINTS.find(({ words }) => words.some((word) => /[a-z]/.test(word)
    ? new RegExp(`\\b${word}\\b`, 'i').test(raw) : raw.includes(word)))?.meal;
  // Drop clauses that say a food was not eaten or was eaten by someone else. Only clause-level, so
  // an unpunctuated sentence keeps everything (the confirm screen lets the user skip extras).
  const eaten = raw
    .split(/(?<=[，,。；;！!？?]|\.(?!\d))/)
    .filter((clause) => !/没(?:吃|喝|动)|不吃|不喝|^\s*(?:孩子|小孩|朋友|老公|老婆|妈妈|爸爸|他们|她们|他|她)(?:吃|喝)|\b(?:skipped|didn'?t (?:eat|have|drink)|did not (?:eat|have|drink)|no)\b|\b(?:the kids?|my (?:son|daughter|partner|wife|husband|friend))\s+(?:had|ate|drank)\b/i.test(clause))
    .join('');
  const cleaned = eaten
    .replace(/今天|昨天|早餐|早饭|午餐|午饭|晚餐|晚饭|加餐|夜宵|早上|中午|晚上/g, ' ')
    .replace(/火锅(?:里面|里)?\s*(?:有|配|放了|加了|涮了|吃了)/g, '火锅，')
    .replace(/火锅(?:里面|里)\s*(?=\S)/g, '火锅，')
    .replace(/(?:我\s*)?(?:吃了|喝了|吃的|涮了|来了|加了|整了|搞了|弄了)/g, ' ')
    .replace(/\b(?:for\s+)?(?:breakfast|lunch|dinner|snack|supper)\b[:：]?/gi, ' ')
    .replace(/\b(?:(?:I\s+)?(?:had|ate|drank|grabbed|ordered|snacked on|smashed|got myself)|today|yesterday)\b/gi, ' ');
  const parts = cleaned
    .split(/[\n,:;，。；：、!?！？]|\.(?!\d)|\s+(?:and|with|plus)\s+|以及|还有|外加|加上|加|(?<=[^\s])和(?!牛(?:\s|\d|[，,。]|$))|\s+和\s+/i)
    .map((part) => part.replace(/^[的了\s]+|[的了\s]+$/g, '')
      .replace(/^(?:(?:some|a bit of|i (?:want to|would like to) (?:log|eat))\s+|(?:里面|里头)有\s*|(?:please\s+)?(?:add|log|record|track)\s+|(?:我\s*)?(?:想要|想|要)(?:吃|喝|记(?:一下)?)\s*|我\s*(?:吃|喝)\s*|(?:我\s*)?点了\s*)/i, '')
      .replace(/^(?:吃|喝)\s*(?=\S)/, (verb, offset, part: string) => (startsWithFoodName(part.slice(verb.length), catalogTerms) ? '' : verb)))
    .filter((part) => part && !/^(and|with|plus|for|我|和|的|了)$/i.test(part) && !isFillerOnly(part))
    .flatMap((part) => splitMealIngredientList(part, catalogTerms));

  const items = parts.slice(0, 12).map((part) => toItem(part));
  return {
    meal,
    summary: items.length
      ? (language === 'en'
        ? `Split on this device into ${items.length} items. Nutrition uses library values only.`
        : `本机拆成 ${items.length} 项，营养只用食物库的数值。`)
      : undefined,
    items,
  };
}

/** A bare 吃/喝 is dropped only when a known food follows, so names such as 吃货套餐 stay whole. */
function startsWithFoodName(rest: string, catalogTerms: readonly string[]): boolean {
  const lower = rest.toLowerCase();
  return catalogTerms.some((term) => term.length >= 2 && lower.startsWith(term.toLowerCase()))
    || splitMealIngredientList(rest, catalogTerms).length > 1
    || Boolean(findMealIngredient(rest.match(/^\S{2,4}/)?.[0] ?? ''));
}

/** One confirm-screen item from text the user merged or split by hand. It is never split again. */
export function mealItemFromText(text: string): AiMealItem | undefined {
  const part = text.normalize('NFKC').trim();
  return part ? toItem(part) : undefined;
}

function toItem(part: string): AiMealItem {
  const language = /[\u3400-\u9fff]/.test(part) ? 'zh' : 'en';
  const portion = readPortion(part, language);
  const wholeMarker = language === 'en' ? /\b(?:whole dish|whole plate|in total)\b/gi : /整盘|整道菜|总共/g;
  const amountScope = part.search(wholeMarker) >= 0 ? 'whole' : undefined;
  const foodText = part.replace(wholeMarker, ' ').trim();
  const spokenName = (language === 'en'
    ? foodText
      .replace(/\b(two|2|three|3)\s+eggs\b/gi, 'eggs')
      .replace(/\b(an|a|one|1)\s+egg\b/gi, 'egg')
      .replace(/\b(\d+(?:\.\d+)?)\s*(g|grams?|ml|millilitres?|bowls?|cups?|bottles?|serves?|servings?|packs?|slices?)\b(?:\s+of)?/gi, ' ')
      .replace(/\b(half|a|an|one|two|three)\s+(bowl|cup|bottle|serve|serving|pack|slice)s?\b(?:\s+of)?/gi, ' ')
      .replace(/\b(for|of)\b\s*$/gi, '')
      .replace(/^\s*(of|for|a|an|the)\s+/i, '')
    : foodText
      .replace(/(\d+(?:\.\d+)?)\s*(克|g|毫升|ml|碗|杯|瓶|罐|盒|份|个|片|块|串|盘)/gi, ' ')
      .replace(/半\s*(碗|杯|瓶)/g, ' ')
      .replace(/[一二两三四五六七八九十]\s*(碗|杯|瓶|罐|盒|份|个|片|块|串|盘)/g, ' '))
    .replace(/\s+/g, ' ')
    .trim() || part;
  const hotPotWithBeef = /^(?:火锅)?涮牛肉(?:片)?$/.test(spokenName)
    || new RegExp(`^(?:${HOT_POT}) beef slices$`, 'i').test(spokenName);
  const ingredient = findMealIngredient(hotPotWithBeef ? '牛肉' : spokenName);
  const canonical = ingredient?.references && !ingredient.keepSpokenName ? ingredient : undefined;
  const unspecifiedHotPot = isUnspecifiedHotPot(spokenName)
    || /^(?:牛肉火锅|火锅牛肉)$/.test(spokenName)
    || new RegExp(`^(?:beef (?:${HOT_POT})|(?:${HOT_POT}) beef)$`, 'i').test(spokenName);
  return {
    nameZh: unspecifiedHotPot ? '火锅' : canonical?.zh ?? spokenName,
    nameEn: unspecifiedHotPot ? 'Hot pot' : canonical?.en ?? spokenName,
    grams: portion.grams,
    estimatedAmount: portion.estimated,
    amountScope,
    liquid: portion.liquid || /奶茶|咖啡|豆浆|可乐|果汁|牛奶|拿铁|milk tea|coffee|latte|juice|cola|milk/i.test(spokenName),
    category: ingredient?.references ? 'protein' : guessCategory(spokenName),
    searchTerms: [spokenName],
    per100g: FALLBACK_PER_100G,
    placeholder: true,
  };
}

function readPortion(part: string, language: 'zh' | 'en'): { grams: number; liquid: boolean; estimated?: true } {
  if (language === 'en') {
    if (/\b(a|one|1)\s+cup\b/i.test(part) && /milk tea|pearl|bubble/i.test(part)) return { grams: 500, liquid: true };
    if (/\b(a|one|1)\s+bowl\b/i.test(part) && /noodle|soup|congee|pho/i.test(part) && !/rice/i.test(part)) return { grams: 450, liquid: false };
    for (const unit of UNIT_GRAMS_EN) {
      const match = part.match(unit.pattern);
      if (!match) continue;
      const amount = match[1] && /^\d/.test(match[1]) ? Number(match[1]) : 1;
      const grams = unit.grams === 1 ? amount : unit.grams * (Number.isFinite(amount) ? amount : 1);
      return { grams: Math.max(5, Math.round(grams)), liquid: Boolean(unit.liquid) };
    }
    if (/\brice\b/i.test(part)) return { grams: 180, liquid: false };
    if (/milk tea|bubble tea/i.test(part)) return { grams: 500, liquid: true };
    if (/coffee|latte|soy milk|milk\b/i.test(part)) return { grams: 300, liquid: true };
    return { grams: 150, liquid: false, estimated: true };
  }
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
  return { grams: 150, liquid: false, estimated: true };
}

function guessCategory(name: string): FoodCategory {
  if (/奶茶|咖啡|豆浆|可乐|果汁|牛奶|拿铁|茶|milk tea|coffee|latte|juice|cola|milk|tea/i.test(name)) return 'drink';
  if (/饭|面|粥|粉|吐司|面包|饺|rice|noodle|bread|toast|dumpling|oat/i.test(name)) return 'staple';
  if (/蛋|鸡|牛|鱼|豆腐|肉|egg|chicken|beef|fish|tofu|pork/i.test(name)) return 'protein';
  if (/菜|青菜|西兰花|白菜|vegetable|broccoli|cabbage|greens/i.test(name)) return 'vegetable';
  if (/苹果|香蕉|橙|莓|apple|banana|orange|berry/i.test(name)) return 'fruit';
  return 'mixed';
}
