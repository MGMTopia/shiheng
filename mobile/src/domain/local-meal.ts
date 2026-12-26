import type { AiMealItem, AiMealResult } from '@/domain/ai-schema';
import { findMealIngredient, isFillerOnly, splitMealIngredientList } from '@/domain/meal-ingredients';
import type { FoodCategory, MealType, Nutrients } from '@/types/nutrition';

const MEAL_HINTS: { meal: MealType; words: string[] }[] = [
  { meal: 'breakfast', words: ['早餐', '早饭', '早上', 'breakfast', 'brekkie'] },
  { meal: 'lunch', words: ['午餐', '午饭', '中午', 'lunch'] },
  { meal: 'dinner', words: ['晚餐', '晚饭', '晚上', 'dinner'] },
  { meal: 'snack', words: ['加餐', '夜宵', '零食', 'snack', 'supper'] },
];

/** What one unit weighs. `half` overrides count × grams for the common "half a …" wording. */
type UnitSpec = { grams: number; liquid?: boolean; half?: number; noHalf?: true };
const EN_UNITS: Record<string, UnitSpec> = {
  bowl: { grams: 200, half: 100 }, cup: { grams: 250, liquid: true, half: 150 }, bottle: { grams: 600, liquid: true, half: 300 },
  serve: { grams: 250 }, serving: { grams: 250 }, pack: { grams: 250 }, slice: { grams: 30 }, egg: { grams: 60, noHalf: true },
};
const ZH_UNITS: Record<string, UnitSpec> = {
  碗: { grams: 200, half: 100 }, 杯: { grams: 250, liquid: true, half: 150 }, 瓶: { grams: 600, liquid: true, half: 300 },
  罐: { grams: 330, liquid: true }, 份: { grams: 250 }, 个: { grams: 60, noHalf: true }, 片: { grams: 30 },
};
const COUNT_WORDS: Record<string, number> = {
  a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10,
  一: 1, 二: 2, 两: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9, 十: 10, 半: 0.5,
};
const NUMBER = String.raw`\d+(?:\.\d+)?(?:\s*\/\s*\d+)?`;
const EN_COUNT = `(?:${NUMBER}|a|an|one|two|three|four|five|six|seven|eight|nine|ten|half(?:\\s+an?)?)`;
const ZH_COUNT = `(?:${NUMBER}|[一二两三四五六七八九十半])`;
const EN_MASS = new RegExp(String.raw`(${NUMBER})\s*(kg|kilograms?|g|grams?|ml|millilitres?)\b`, 'i');
const ZH_MASS = new RegExp(`(${ZH_COUNT})\\s*(公斤|千克|kg|斤|克|g\\b|毫升|ml\\b)`, 'i');
const EN_PHRASE = new RegExp(`\\b(${EN_COUNT})\\s+(bowls?|cups?|bottles?|serves?|servings?|packs?|slices?|eggs?)\\b(?:\\s+of)?`, 'ig');
const ZH_PHRASE = new RegExp(`(${ZH_COUNT})\\s*(碗|杯|瓶|罐|份|个(?!人)|片)`, 'g');
const MASS_FACTOR: Record<string, number> = { kg: 1000, kilogram: 1000, kilograms: 1000, 公斤: 1000, 千克: 1000, 斤: 500 };

function countOf(token: string): number {
  const t = token.toLowerCase().replace(/\s+/g, ' ').trim();
  if (/^half( an?)?$/.test(t)) return 0.5;
  const fraction = t.match(/^(\d+)\s*\/\s*(\d+)$/);
  if (fraction) return Number(fraction[2]) ? Number(fraction[1]) / Number(fraction[2]) : 1;
  if (/^\d+(?:\.\d+)?$/.test(t)) return Number(t);
  return COUNT_WORDS[t] ?? 1;
}

/** "2 bowls" is 2 × a bowl, counted once. Never multiply a table value that already includes the number. */
function unitGrams(spec: UnitSpec, count: number): number | undefined {
  if (count === 0.5) return spec.half ?? (spec.noHalf ? undefined : spec.grams / 2);
  return spec.grams * count;
}

function readMass(part: string, language: 'zh' | 'en'): { grams: number; liquid: boolean } | undefined {
  const match = part.match(language === 'en' ? EN_MASS : ZH_MASS);
  if (!match) return undefined;
  const unit = match[2].toLowerCase();
  const factor = MASS_FACTOR[unit] ?? 1;
  // An explicit amount is kept as typed. Zero means not eaten (the caller drops it); never round up to 5 g.
  const grams = countOf(match[1]) * factor;
  return { grams: grams > 0 ? Math.max(1, Math.round(grams)) : 0, liquid: /^(ml|毫升|millilitres?)$/.test(unit) };
}

function readUnits(part: string, language: 'zh' | 'en'): { grams: number; liquid: boolean } | undefined {
  const pattern = language === 'en' ? EN_PHRASE : ZH_PHRASE;
  pattern.lastIndex = 0;
  for (const match of part.matchAll(pattern)) {
    const key = language === 'en' ? match[2].toLowerCase().replace(/s$/, '') : match[2];
    const spec = (language === 'en' ? EN_UNITS : ZH_UNITS)[key];
    const grams = spec ? unitGrams(spec, countOf(match[1])) : undefined;
    if (spec && grams !== undefined) return { grams: Math.max(1, Math.round(grams)), liquid: Boolean(spec.liquid) };
  }
  return undefined;
}

const FALLBACK_PER_100G: Nutrients = {
  energyKcal: 150, proteinG: 6, carbsG: 18, fatG: 6, fibreG: 1.5, sodiumMg: 280, saturatedFatG: 2, sugarG: 3,
};

const HOT_POT = 'hot[\\s-]*pot|shabu[\\s-]+shabu';

export function isUnspecifiedHotPot(name: string): boolean {
  return findMealIngredient(name)?.zh === '火锅';
}

const MEAL_WORD = new RegExp(MEAL_HINTS.flatMap(({ words }) => words).map((word) => (/[a-z]/.test(word) ? `\\b${word}\\b` : word)).join('|'), 'gi');
const mealOfWord = (word: string) => MEAL_HINTS.find(({ words }) => words.includes(word.toLowerCase()))?.meal;

/** "午餐一碗面，晚餐一碗饭": one part per meal, so each item keeps its own meal. One part when only one meal is named. */
function splitByMeal(raw: string): string[] {
  const starts = [...raw.matchAll(MEAL_WORD)].map((match) => ({ at: match.index ?? 0, meal: mealOfWord(match[0]) }));
  if (new Set(starts.map(({ meal }) => meal)).size < 2) return [raw];
  const cuts = starts.filter((start, index) => index === 0 || start.meal !== starts[index - 1].meal).map(({ at }) => at);
  if (cuts[0] > 0 && !raw.slice(0, cuts[0]).replace(/[\s，,。；;]+/g, '')) cuts[0] = 0;
  return [raw.slice(0, cuts[0]), ...cuts.map((at, index) => raw.slice(at, cuts[index + 1]))].filter((part) => part.trim());
}

// Drink order words are settings of the drink, not foods ("三分糖去冰", "no sugar", "iced").
const DRINK_SETTINGS = /[一二三四五六七八九十]分糖|全糖|半糖|少糖|微糖|去糖|不加糖|多糖|去冰|少冰|多冰|正常冰|常温|\bwith\s+(?=(?:no|less|extra)\s+(?:sugar|ice)\b)|\b(?:no|less|extra|half|light|without)\s+(?:sugar|ice|syrup|cream|foam)\b|\b(?:iced|decaf)\b|\bhot\s+(?=(?:latte|coffee|chocolate|tea|flat white|cappuccino|mocha)\b)/gi;
// Clock times are not food ("夜里十一点", "at 7 pm").
const CLOCK = /(?:凌晨|早上|上午|中午|下午|晚上|夜里|半夜)?\s*[\d一二两三四五六七八九十]{1,3}\s*点(?:半|钟|多|\d{1,2}分?)?(?!点)|\b(?:at\s+)?\d{1,2}(?::\d{2})?\s*(?:am|pm)\b|\bat\s+\d{1,2}:\d{2}\b/gi;

/** Only the food after a negation is dropped: "不吃牛肉只吃鸡肉" keeps 鸡肉, "no rice just chicken" keeps chicken. */
function dropNegatedFoods(clause: string): string {
  return clause
    .replace(/(?:没有?|不)(?:吃|喝|要)[^，,。；;]*?(?=(?:只|就|光|但是?|而是)\s*(?:吃|喝|要|有)?)/g, '')
    .replace(/\b(?:no|not|without)\s+[a-z][a-z\s]*?,?\s*(?=\b(?:just|only|but)\b)/gi, '')
    .replace(/\bdid(?:n'?t| not)\s+(?:eat|have|drink)\s+[^,;.]*?(?=\bbut\b)/gi, '')
    .replace(/(?:只|就|光|但是?|而是)(?=\s*(?:吃|喝|要|有))/g, ' ')
    .replace(/\b(?:just|only|but)\b/gi, ' ');
}

/** Split a spoken meal sentence into catalog-searchable items. No model required. */
export function parseMealLocally(text: string, language: 'zh' | 'en' = 'zh', catalogTerms: readonly string[] = []): AiMealResult {
  const whole = text.normalize('NFKC').trim();
  const meals = splitByMeal(whole);
  if (meals.length > 1) {
    const items = meals.flatMap((part) => {
      const result = parseMealLocally(part, language, catalogTerms);
      return result.items.map((item) => (result.meal ? { ...item, meal: result.meal } : item));
    }).slice(0, 12);
    return {
      meal: items[0]?.meal,
      summary: items.length ? (language === 'en' ? `Split on this device into ${items.length} items across meals.` : `本机拆成 ${items.length} 项，分属不同餐次。`) : undefined,
      items,
    };
  }
  const raw = whole
    .replace(DRINK_SETTINGS, ' ')
    .replace(CLOCK, ' ')
    // "孩子吃了薯条我只吃了个汉堡": what I ate starts its own clause.
    .replace(/(?<=[^\s，,。；;！!？?])(?=我(?:只|就|也|自己)?(?:吃|喝))/g, '，');
  const meal = MEAL_HINTS.find(({ words }) => words.some((word) => /[a-z]/.test(word)
    ? new RegExp(`\\b${word}\\b`, 'i').test(raw) : raw.includes(word)))?.meal;
  // Drop clauses that say a food was not eaten or was eaten by someone else. Only clause-level, so
  // an unpunctuated sentence keeps everything (the confirm screen lets the user skip extras).
  const eaten = raw
    .split(/(?<=[，,。；;！!？?]|\.(?!\d))/)
    .map(dropNegatedFoods)
    .filter((clause) => !/跳过|没(?:吃|喝|动)|不吃|不喝|^\s*(?:孩子|小孩|朋友|老公|老婆|妈妈|爸爸|他们|她们|他|她)(?:吃|喝)|\b(?:skipped|didn'?t (?:eat|have|drink)|did not (?:eat|have|drink)|no)\b|\b(?:the kids?|my (?:son|daughter|partner|wife|husband|friend))\s+(?:had|ate|drank)\b/i.test(clause))
    .join('');
  const cleaned = eaten
    // A spoken correction ("一碗饭，不对，半碗饭" / "100g rice, sorry 50g rice") replaces the clause before it.
    .replace(/[^，,。；;！!？?\n]*[，,]\s*(?=(?:不对|说错了|错了|sorry\b|i mean\b|no,? wait\b))/gi, '')
    .replace(/(?:不对|说错了|错了)[，,]?\s*|\b(?:sorry|i mean|no,? wait)\b[，,]?\s*/gi, '')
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

  const items = parts.slice(0, 12).map((part) => toItem(part)).filter((item) => item.grams > 0);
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
  if (!part) return undefined;
  const item = toItem(part);
  return { ...item, grams: Math.max(1, item.grams) };
}

function toItem(part: string): AiMealItem {
  const language = /[\u3400-\u9fff]/.test(part) ? 'zh' : 'en';
  const portion = readPortion(part, language);
  const wholeMarker = language === 'en' ? /\b(?:whole dish|whole plate|in total)\b/gi : /整盘|整道菜|总共/g;
  const amountScope = part.search(wholeMarker) >= 0 ? 'whole' : undefined;
  const foodText = part.replace(wholeMarker, ' ').trim();
  const spokenName = (language === 'en'
    ? foodText
      .replace(EN_PHRASE, (_all, count: string, unit: string) => (/^eggs?$/i.test(unit) ? (countOf(count) === 1 ? 'egg' : 'eggs') : ' '))
      .replace(new RegExp(String.raw`(${NUMBER})\s*(kg|kilograms?|g|grams?|ml|millilitres?)\b(?:\s+of)?`, 'gi'), ' ')
      .replace(/\b(for|of)\b\s*$/gi, '')
      .replace(/^\s*(of|for|a|an|the)\s+/i, '')
    : foodText
      .replace(new RegExp(`${ZH_COUNT}\\s*(?:公斤|千克|kg|斤|克|g|毫升|ml)`, 'gi'), ' ')
      // 半个 / 半片 keep their words: half of an unknown-size piece cannot be weighed, so the user still sees it.
      .replace(new RegExp(`(?!半\\s*(?:个|片|份|罐))${ZH_COUNT}\\s*(?:碗|杯|瓶|罐|盒|份|个(?!人)|片|块|串|盘)`, 'g'), ' '))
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

/** A spread or condiment with no amount is a spoonful on something else, not a 150 g serve. */
function isSpread(part: string): boolean {
  if (/面|饭|粉|汤|粥|饼|包子|饺/.test(part)) return false;
  return /花生酱|芝麻酱|果酱|蜂蜜|黄油|奶酪酱|沙拉酱|蛋黄酱|番茄酱|辣椒酱|酱油|橄榄油|\b(?:peanut butter|butter|jam|honey|vegemite|nutella|mayo(?:nnaise)?|ketchup|olive oil|margarine|tahini|hummus)\b/i.test(part);
}

function readPortion(part: string, language: 'zh' | 'en'): { grams: number; liquid: boolean; estimated?: true } {
  if (language === 'en') {
    if (/\b(a|one|1)\s+cup\b/i.test(part) && /milk tea|pearl|bubble/i.test(part)) return { grams: 500, liquid: true };
    if (/\b(a|one|1)\s+bowl\b/i.test(part) && /noodle|soup|congee|pho/i.test(part) && !/rice/i.test(part)) return { grams: 450, liquid: false };
    const found = readMass(part, 'en') ?? readUnits(part, 'en');
    if (found) return found;
    if (isSpread(part)) return { grams: 15, liquid: false, estimated: true };
    if (/\brice\b/i.test(part)) return { grams: 180, liquid: false };
    if (/milk tea|bubble tea/i.test(part)) return { grams: 500, liquid: true };
    if (/coffee|latte|soy milk|milk\b/i.test(part)) return { grams: 300, liquid: true };
    return { grams: 150, liquid: false, estimated: true };
  }
  if (/(?:一|1)\s*杯/.test(part) && /奶茶|果茶|珍珠/.test(part)) return { grams: 500, liquid: true };
  if (/(?:一|1)\s*碗/.test(part) && /面|粉|汤|粥/.test(part) && !/米饭/.test(part)) return { grams: 450, liquid: false };
  const found = readMass(part, 'zh') ?? readUnits(part, 'zh');
  if (found) return found;
  if (isSpread(part)) return { grams: 15, liquid: false, estimated: true };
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
