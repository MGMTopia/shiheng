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

const ingredientPatterns = ingredients.map((food) => ({
  food,
  exact: new RegExp(`^(?:${food.names}|${food.zh}|${food.en})$`, 'i'),
  prefix: new RegExp(`^(?:${food.names})(?![a-z])`, 'i'),
}));

export function findMealIngredient(name: string): Ingredient | undefined {
  return ingredientPatterns.find(({ exact }) => exact.test(name.trim()))?.food;
}

const amountPrefix = /^(?:(?:整盘|整道菜|总共|whole dish|whole plate)\s*)?(?:\d+(?:\.\d+)?\s*(?:毫升|克|[片个份碗杯]|millilitres?\b|grams?\b|ml\b|g\b)|[一二两三四五六七八九十半]\s*[片个份碗杯])\s*(?:of\b\s*)?/i;

/** Prefer a complete segmentation by actual names. A partial hit inside an unknown dish is insufficient. */
function splitCatalogList(phrase: string, catalogTerms: readonly string[]): string[] | undefined {
  if (!catalogTerms.length || phrase.length > 700) return undefined;
  const terms = [...new Set(catalogTerms.map((term) => term.trim().toLowerCase()))].filter((term) => (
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
      if (/[a-z]$/i.test(name) && /^\s+(?:fried rice|noodles|soup|sandwich|salad|curry)\b/i.test(tail)) continue;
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
  return segment(phrase);
}

/** Split a list even when speech recognition returned neither commas nor conjunctions. */
export function splitMealIngredientList(phrase: string, catalogTerms: readonly string[] = []): string[] {
  if (/^(?:牛肉火锅|火锅牛肉|beef hot[\s-]*pot|hot[\s-]*pot beef)$/i.test(phrase.replace(amountPrefix, '').trim())) return [phrase];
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
