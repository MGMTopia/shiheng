type Ingredient = {
  zh: string;
  en: string;
  names: string;
  references?: readonly string[];
  uncertain?: true;
};

const ingredients: readonly Ingredient[] = [
  { zh: '火锅', en: 'Hot pot', names: '(?:(?:中式|川味|四川|麻辣|清汤|鸳鸯|重庆)\\s*)?火锅|(?:(?:chinese|sichuan|spicy)\\s+)?(?:hot[\\s-]*pot|shabu[\\s-]+shabu)' },
  { zh: '肥牛', en: 'Fatty beef', names: '肥牛片?|fatty beef', references: ['ausnut-18101040', 'ausnut-18101036'] },
  { zh: '牛肉', en: 'Beef', names: '涮?牛肉片?|beef slices?|sliced beef|beef', references: ['ausnut-18101036', 'ausnut-18101040'] },
  { zh: '羊肉', en: 'Lamb', names: '涮?羊肉片?|羊肉卷|lamb slices?|sliced lamb|lamb', references: ['ausnut-18102004', 'ausnut-18102022'] },
  { zh: '毛肚', en: 'Beef tripe', names: '毛肚|牛百叶|牛肚|beef tripe|tripe', references: ['ausnut-18403008'] },
  { zh: '虾', en: 'Prawns', names: '鲜虾|大虾|虾仁|虾|prawns?|shrimps?', references: ['ausnut-15201016'] },
  { zh: 'prong', en: 'prong', names: 'prongs?', references: ['ausnut-15201016'], uncertain: true },
  { zh: '鸡肉', en: 'Chicken', names: '鸡肉片?|chicken slices?|sliced chicken|chicken', references: ['ausnut-18301038', 'ausnut-18301012', 'ausnut-18301025'] },
  { zh: '猪肉', en: 'Pork', names: '猪肉片?|pork slices?|sliced pork|pork', references: ['ausnut-18103041', 'ausnut-18103045'] },
  { zh: '鸡蛋', en: 'Egg', names: '鸡蛋|eggs?' },
  { zh: '豆腐', en: 'Tofu', names: '豆腐|tofu' },
  { zh: '金针菇', en: 'Enoki mushrooms', names: '金针菇|enoki mushrooms?|enoki' },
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

/** Split a list even when speech recognition returned neither commas nor conjunctions. */
export function splitMealIngredientList(phrase: string): string[] {
  if (/^(?:牛肉火锅|火锅牛肉|beef hot[\s-]*pot|hot[\s-]*pot beef)$/i.test(phrase.replace(amountPrefix, '').trim())) return [phrase];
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
