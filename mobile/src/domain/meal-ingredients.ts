type Ingredient = {
  zh: string;
  en: string;
  names: string;
  references?: readonly string[];
  keepSpokenName?: true;
  uncertain?: true;
};

const ingredients: readonly Ingredient[] = [
  { zh: '火锅', en: 'Hot pot', names: '(?:(?:中式|川味|四川|麻辣|清汤|鸳鸯|重庆)\\s*)?火锅|(?:(?:chinese|sichuan|spicy)\\s+)?(?:hot[\\s-]*pot|shabu[\\s-]+shabu)' },
  { zh: '肥牛', en: 'Fatty beef', names: '肥牛片?|fatty beef', references: ['ausnut-18101040', 'ausnut-18101036'] },
  { zh: '牛排', en: 'Steak', names: '牛排|steak|beef steak', references: ['ausnut-18101034', 'ausnut-18101038'] },
  { zh: '牛肉', en: 'Beef', names: '涮?牛肉片?|beef slices?|sliced beef|beef', references: ['ausnut-18101036', 'ausnut-18101040'] },
  { zh: '羊肉', en: 'Lamb', names: '涮?羊肉片?|羊肉卷|lamb slices?|sliced lamb|lamb', references: ['ausnut-18102004', 'ausnut-18102022'] },
  { zh: '毛肚', en: 'Beef tripe', names: '毛肚|牛百叶|牛肚|beef tripe|tripe', references: ['ausnut-18403008'] },
  { zh: '虾', en: 'Prawns', names: '鲜虾|大虾|虾仁|虾|prawns?|shrimps?', references: ['ausnut-15201016'] },
  { zh: 'prong', en: 'prong', names: 'prongs?', references: ['ausnut-15201016'], uncertain: true },
  { zh: '鸡肉', en: 'Chicken', names: '鸡肉片?|chicken slices?|sliced chicken|chicken', references: ['ausnut-18301038', 'ausnut-18301012', 'ausnut-18301025'] },
  { zh: '猪肉', en: 'Pork', names: '猪肉片?|pork slices?|sliced pork|pork', references: ['ausnut-18103041', 'ausnut-18103045'] },
  { zh: '鸡蛋', en: 'Egg', names: '鸡蛋|eggs?', references: ['ausnut-17101003'], keepSpokenName: true },
  { zh: '白米饭', en: 'Cooked white rice', names: '白米饭|(?:cooked\s+)?white rice', references: ['ausnut-12102003'] },
  { zh: '豆腐', en: 'Tofu', names: '豆腐|tofu' },
  { zh: '金针菇', en: 'Enoki mushrooms', names: '金针菇|enoki mushrooms?|enoki' },
  { zh: '牛奶', en: 'Milk', names: '(?:full[ -]cream|low[ -]fat|reduced[ -]fat|skim(?:med)?|lactose[ -]free)\\s+milk' },
  { zh: '小白菜', en: 'Bok choy', names: '小白菜|bok choy|pak choi' },
  { zh: '娃娃菜', en: 'Baby Chinese cabbage', names: '娃娃菜|baby (?:napa|chinese) cabbage' },
];

/**
 * Everyday generic names people say on their own. The catalog stores most English foods as
 * "Cake, sponge", so a bare "cake" is not a catalog term. Used only to find word boundaries;
 * each part is still matched against the catalog, and ambiguous parts still show candidates.
 */
export const SPOKEN_FOOD_WORDS: readonly string[] = [
  'cake', 'sandwich', 'sandwiches', 'coffee', 'toast', 'bread', 'burger', 'hamburger', 'noodles', 'salad', 'pizza',
  'chips', 'fries', 'banana', 'apple', 'orange', 'yoghurt', 'yogurt', 'dumplings', 'dumpling', 'pie', 'sushi', 'soup',
  'rice', 'pasta', 'cereal', 'porridge', 'oats', 'juice', 'wrap', 'kebab', 'curry', 'muffin', 'croissant', 'biscuits',
  '蛋糕', '三明治', '咖啡', '吐司', '面包', '汉堡', '面条', '沙拉', '披萨', '薯条', '香蕉', '苹果', '橙子', '酸奶',
  '饺子', '包子', '馒头', '粥', '寿司', '米饭', '果汁', '饼干', '油条', '豆浆',
];

const ingredientPatterns = ingredients.map((food) => ({
  food,
  exact: new RegExp(`^(?:${food.names}|${food.zh}|${food.en})$`, 'i'),
  prefix: new RegExp(`^(?:${food.names})(?![a-z])`, 'i'),
}));

export function findMealIngredient(name: string): Ingredient | undefined {
  return ingredientPatterns.find(({ exact }) => exact.test(name.trim()))?.food;
}

const amountPrefix = /^(?:(?:整盘|整道菜|总共|whole dish|whole plate)\s*)?(?:\d+(?:\.\d+)?(?:\s*\/\s*\d+)?\s*(?:毫升|公斤|千克|克|斤|[片个份碗杯瓶罐]|millilitres?\b|kilograms?\b|grams?\b|kg\b|ml\b|g\b)|[一二两三四五六七八九十半]\s*[片个份碗杯瓶罐斤克])\s*(?:of\b\s*)?/i;

/** Prefer a complete segmentation by actual names. A partial hit inside an unknown dish is insufficient. */
function splitCatalogList(phrase: string, catalogTerms: readonly string[]): string[] | undefined {
  if (phrase.length > 700) return undefined;
  const terms = [...new Set([...catalogTerms, ...SPOKEN_FOOD_WORDS].map((term) => term.trim().toLowerCase()))].filter((term) => (
    /[a-z\u3400-\u9fff]/.test(term) && !/^(?:usda|fsanz|afcd|ausnut|fndds|澳洲|澳大利亚|美国|中国|进口|超市)$/i.test(term)
  ));
  const memo = new Map<string, string[] | undefined>();
  const segment = (rest: string): string[] | undefined => {
    if (!rest) return [];
    if (memo.has(rest)) return memo.get(rest);
    const quantity = rest.match(amountPrefix)?.[0] ?? '';
    const nameText = rest.slice(quantity.length);
    const lower = nameText.toLowerCase();
    const matches = new Set(terms.filter((term) => lower.startsWith(term) && !(/[a-z]$/.test(term) && /^[a-z]/.test(lower.slice(term.length)))));
    for (const { prefix } of ingredientPatterns) {
      const match = nameText.match(prefix)?.[0];
      if (match) matches.add(match.toLowerCase());
    }
    for (const term of [...matches].sort((a, b) => b.length - a.length)) {
      if (!term) continue;
      const name = nameText.slice(0, term.length);
      const tail = nameText.slice(term.length);
      // "chicken sandwich" is one dish; "latte sandwich" is two foods. Only fillings and proteins join the next word.
      if (/[a-z]$/i.test(name) && /^\s+(?:fried rice|noodles|soup|sandwich|salad|curry)\b/i.test(tail)
        && (findMealIngredient(name) || /^(?:ham|tuna|salmon|cheese|bacon|turkey|fish|veg(?:gie|etable)?|egg|prawn|tofu|vegemite)$/i.test(name.trim()))) continue;
      const after = tail.trimStart().match(amountPrefix)?.[0] ?? '';
      const suffix = !quantity && findMealIngredient(name)?.zh !== '火锅' && after
        && ((/^[\u3400-\u9fff]/.test(name) && !/^\s/.test(tail)) || !tail.trimStart().slice(after.length).trim()) ? after : '';
      const next = suffix ? tail.trimStart().slice(suffix.length) : tail;
      const remainder = segment(next.trimStart().replace(/^(?:some|a bit of)\s+/i, ''));
      if (remainder) {
        const result = [`${quantity}${name}${suffix ? ' ' + suffix : ''}`.trim(), ...remainder];
        memo.set(rest, result);
        return result;
      }
    }
    memo.set(rest, undefined);
    return undefined;
  };
  return segment(phrase) ?? scanCatalogList(phrase, terms);
}

const COMPOUND_TAIL = /^\s+(?:fried rice|noodles|soup|sandwich|salad|curry|teriyaki|schnitzel|parmi|parmigiana|burger|wrap|pie|roll|katsu|toast|skewers?)\b/i;
const FILLING = /^(?:ham|tuna|salmon|cheese|bacon|turkey|fish|veg(?:gie|etable)?|egg|prawn|tofu|vegemite)$/i;
const joinsNext = (name: string) => Boolean(findMealIngredient(name) || FILLING.test(name.trim()));

// Words that are not food: verbs, pronouns, particles, places and vague amounts. Dropped between foods.
const ZH_FILLER = /[二两俩三四五六七八九十\d]+个?人(?!份)|抹上|抹了|夹着|蘸着|[一二两三四五六七八九十几\d]*个?人分|分着吃|一起吃|下午茶|孩子|小孩|朋友|老公|老婆|妈妈|爸爸|他们|她们|我们|我|你|他|她|吃了|喝了|吃|喝|点了|买了|叫了|打了|来了|整了|搞了|弄了|随便|顺便|垫了垫|垫了|一顿|还有|然后|另外|外加|再加|加了|加|和|跟|与|以及|就是|大概|大约|左右|一些|一点|一下|十几|几|多|嗯|那个|这个|食堂|外卖|今天|昨天|只|就|还|也|又|再|了|的|个|吧|呢|啊|吗|点/g;
const ZH_COUNT = /(?:\d+\s*\/\s*\d+\s*[碗杯盘份块片瓶罐袋包根条个只串]|\d+(?:\.\d+)?\s*(?:毫升|公斤|千克|克|斤|kg|ml|g)|[一二两俩三四五六七八九十半\d]+\s*(?:个(?!人)|[碗杯盘份块片瓶罐袋包根条只串两斤克])|俩)/i;
const ZH_UNIT = /^[碗杯盘份块片瓶罐袋包根条个只串斤克]$/;
const EN_QUANTITY = /^(?:a|an|one|two|three|four|five|six|seven|eight|nine|ten|half|\d+(?:\.\d+)?(?:\/\d+)?(?:g|ml|kg)?|g|kg|grams?|ml|millilitres?|bowls?|cups?|bottles?|slices?|serves?|servings?|packs?|glass(?:es)?|cans?|pieces?|of)$/i;
const EN_FILLER = /^(?:grabbed|grab|ordered|snacked|smashed|devoured|myself|couple|few|kinda|sorta|like|yummy|brekkie|brunch|arvo|tea-time|going|gonna|get|got|but|just|then|was|were|ended|up|having|there|some|really|maybe|about|around|a|an|the|some|of|and|with|plus|then|also|had|have|ate|eat|drank|drink|got|i|my|me|was|were|is|for|to|just|bit|handful|piece|pieces|cup|cups|bowl|bowls|plate|large|small|medium|size|serve|serving|pack|bottle|can|glass|slice|slices|one|two|three|half|lots|lot|little)$/i;

// One cooking verb between two foods. After a raw ingredient it makes one dish (番茄炒鸡蛋); after a
// ready food it starts the next dish (蛋糕 + 炒鸡蛋).
const ZH_COOK = /^[炒煮蒸炸烤拌煎卤焖炖烧爆熘烩焗涮]$/;
const ZH_RAW = /^(?:番茄|西红柿|青椒|辣椒|尖椒|土豆|洋葱|韭菜|黄瓜|木耳|芹菜|蒜苔|蒜薹|蒜苗|豆角|四季豆|茄子|白菜|包菜|卷心菜|西兰花|花菜|菜花|胡萝卜|莴笋|菠菜|生菜|油麦菜|空心菜|苦瓜|丝瓜|秋葵|蘑菇|香菇|金针菇|豆腐|豆芽|鸡蛋|蛋|牛肉|猪肉|羊肉|鸡肉|肉丝|肉片|肉末|虾仁|腊肉|火腿|香肠|鱿鱼|丝瓜|山药|藕|莲藕)$/;

type Gap = { count: string; before: string; standalone: string[]; after: string };

/**
 * Sort out the text between two known foods. Chinese: fillers and counts split it into chunks.
 * A single character stuck to the previous food is its suffix (云莓冻), up to two characters stuck to the
 * next food are its modifier (酸辣土豆丝), and any longer leftover is its own item. English: one word stuck
 * to the next food is a modifier (spicy chicken); other non-filler words form one item.
 */
function readGap(gap: string): Gap {
  const empty: Gap = { count: '', before: '', standalone: [], after: '' };
  if (!gap.trim()) return empty;
  if (/[\u3400-\u9fff]/.test(gap)) {
    const raw = gap.match(ZH_COUNT)?.[0] ?? '';
    const count = raw === '俩' ? '两个' : raw.replace('俩', '两');
    const marked = gap.replace(ZH_COUNT, '|').replace(ZH_FILLER, '|').replace(/[\s\d.]+/g, '|');
    const chunks = marked.split('|');
    const result: Gap = { ...empty, count };
    chunks.forEach((chunk, index) => {
      if (!chunk || ZH_UNIT.test(chunk)) return;
      const length = [...chunk].length;
      if (ZH_COOK.test(chunk) && index === chunks.length - 1) result.after = chunk;
      else if (chunks.length === 1 && length === 2) result.after = chunk;
      else if (index === 0 && length === 1) result.before = chunk;
      else if (index === chunks.length - 1 && length <= 2) result.after = chunk;
      else if (length >= 2) result.standalone.push(chunk);
    });
    return result;
  }
  const words = gap.trim().split(/\s+/);
  // Quantity words said right before the next food ("two", "a bowl of", "90 g") travel with it.
  const quantity: string[] = [];
  for (let n = words.length - 1; n >= 0 && EN_QUANTITY.test(words[n]); n -= 1) quantity.unshift(words[n]);
  const trailing = quantity.some((word) => !/^(?:a|an|of)$/i.test(word)) ? quantity.join(' ') : '';
  // The words already moved into `count` must not also stay as a modifier ("four four eggs").
  let spoken = trailing ? words.slice(0, words.length - quantity.length) : words;
  let count = trailing;
  if (!count) {
    // "200 g raw chicken": an amount followed by a modifier still belongs to the food after it.
    const at = words.findIndex((word) => /^\d/.test(word));
    if (at >= 0) {
      const unit = /^(?:g|kg|grams?|ml|millilitres?)$/i.test(words[at + 1] ?? '') ? words[at + 1] : '';
      count = [words[at], unit].filter(Boolean).join(' ');
      spoken = words.filter((_, index) => index !== at && !(unit && index === at + 1));
    }
  }
  const kept = spoken.filter((word) => !EN_FILLER.test(word) && !/^\d/.test(word) && !/^(?:g|kg|grams?|ml)$/i.test(word));
  const stuck = kept.length && spoken.at(-1) === kept.at(-1) ? kept.at(-1)! : '';
  const rest = (stuck ? kept.slice(0, -1) : kept).join(' ');
  return { count, before: '', standalone: rest.length >= 3 ? [rest] : [], after: stuck };
}

/** True when a part holds no food words at all (for example "large size" or "就这样"). */
export function isFillerOnly(part: string): boolean {
  const text = part.trim();
  if (!text) return true;
  if (/[\u3400-\u9fff]/.test(text)) return !text.replace(ZH_COUNT, '').replace(ZH_FILLER, '').replace(/[\s\d.]+/g, '');
  return text.split(/\s+/).every((word) => EN_FILLER.test(word) || /^\d/.test(word));
}

/**
 * Fallback when the phrase cannot be tiled by known names: pick every known food (longest first),
 * drop filler words and keep any other leftover text, so nothing said is silently lost.
 * Leftovers are searched like any item; the confirm screen marks ones the library does not have.
 */
function scanCatalogList(phrase: string, terms: readonly string[]): string[] | undefined {
  const lower = phrase.toLowerCase();
  const isLatin = (char: string | undefined) => Boolean(char && /[a-z]/i.test(char));
  const parts: string[] = [];
  let gap = '';
  let found = false;
  let i = 0;
  const settle = (text: string, nextFood: string) => {
    const { count, before, standalone, after } = readGap(text);
    // 抹 / 夹 / 蘸 after a food say how the next food is eaten (吐司抹花生酱); they are not part of the name.
    if (before && parts.length) { if (!/^[抹夹蘸]$/.test(before)) parts[parts.length - 1] += before; }
    else if (before) return settle(text.replace(before, ''), `${before}${nextFood}`);
    parts.push(...standalone);
    if (!nextFood) {
      if (after) parts.push(after);
      if (count && parts.length) parts[parts.length - 1] = `${parts.at(-1)} ${count}`;
      return;
    }
    // A count said right after a food (牛排120克) belongs to it; otherwise to the next food.
    const trailing = count && parts.length && !standalone.length && text.trimStart().startsWith(count) && !/^\s/.test(text);
    if (trailing) parts[parts.length - 1] = `${parts.at(-1)} ${count}`;
    parts.push(`${count && !trailing ? `${count} ` : ''}${after}${after && !/[\u3400-\u9fff]/.test(after) ? ' ' : ''}${nextFood}`);
  };
  while (i < phrase.length) {
    let best = '';
    if (!isLatin(phrase[i - 1]) || !isLatin(phrase[i])) {
      for (const term of terms) {
        if (term.length > best.length && lower.startsWith(term, i)
          && !(isLatin(term.at(-1)) && isLatin(phrase[i + term.length]))) best = phrase.slice(i, i + term.length);
      }
      for (const { prefix } of ingredientPatterns) {
        const match = phrase.slice(i).match(prefix)?.[0];
        if (match && match.length > best.length) best = match;
      }
    }
    if (!best) { gap += phrase[i]; i += 1; continue; }
    found = true;
    let name = best;
    let end = i + best.length;
    const compound = phrase.slice(end).match(COMPOUND_TAIL)?.[0];
    if (compound && joinsNext(name)) { name += compound; end += compound.length; }
    if (ZH_COOK.test(gap) && ZH_RAW.test(parts.at(-1) ?? '')) parts[parts.length - 1] += `${gap}${name}`;
    else settle(gap, name);
    gap = '';
    i = end;
  }
  if (!found) return undefined;
  settle(gap, '');
  return parts;
}

/** Split a list even when speech recognition returned neither commas nor conjunctions. */
export function splitMealIngredientList(phrase: string, catalogTerms: readonly string[] = []): string[] {
  // "一碗牛肉火锅" / "a bowl of beef hot pot" is one hot pot, not beef plus hot pot.
  const beefHotPot = phrase.match(/牛肉火锅|火锅牛肉|beef hot[\s-]*pot|hot[\s-]*pot beef/i);
  if (beefHotPot && isFillerOnly(phrase.replace(beefHotPot[0], ' ').replace(amountPrefix, ' '))) return [phrase];
  // "beans on toast" / "smashed avo on toast" is one dish.
  const onToast = phrase.match(/\b[a-z]+(?:\s+[a-z]+)?\s+on\s+(?:sourdough\s+)?toast\b/i);
  if (onToast && isFillerOnly(phrase.replace(onToast[0], ' ').replace(amountPrefix, ' '))) return [phrase];
  const catalogParts = splitCatalogList(phrase, catalogTerms);
  if (catalogParts) return catalogParts;
  const parts: string[] = [];
  let remaining = phrase;
  let hotPot = false;
  while (remaining) {
    const quantity = remaining.match(amountPrefix)?.[0] ?? '';
    const nameText = remaining.slice(quantity.length);
    const token = ingredientPatterns
      .flatMap(({ food, prefix }) => {
        const match = nameText.match(prefix);
        return match ? [{ food, name: match[0] }] : [];
      })
      .sort((a, b) => b.name.length - a.name.length)[0];
    if (!token) return hotPot && !quantity ? [...parts, remaining] : [phrase];
    let tail = nameText.slice(token.name.length);
    hotPot ||= token.food.zh === '火锅';
    let suffix = '';
    if (!quantity && token.food.zh !== '火锅') {
      const after = tail.trimStart().match(amountPrefix)?.[0] ?? '';
      if (after && (/^[\u3400-\u9fff]/.test(token.name) && !/^\s/.test(tail) || !tail.trimStart().slice(after.length).trim())) {
        suffix = after;
        tail = tail.trimStart().slice(after.length);
      }
    }
    parts.push(`${quantity}${token.name}${suffix ? ' ' + suffix : ''}`.trim());
    remaining = tail.trimStart().replace(/^(?:some|a bit of)\s+/i, '');
  }
  return parts.length > 1 ? parts : [phrase];
}
