/**
 * Short state labels read from an official English food name ("生", "熟", "罐头"…). They sit
 * next to the Chinese name so the name itself can stay short and idiomatic.
 */
const RULES: [RegExp, string, string][] = [
  [/\b(raw|uncooked|unprepared|fresh,? raw)\b/i, '生', 'raw'],
  [/\b(deep[- ]fried)\b/i, '油炸', 'deep-fried'],
  [/\b(stir[- ]fried|sauteed|sautéed|pan[- ]fried|fried)\b/i, '煎炒', 'fried'],
  [/\b(grilled|broiled|bbq'?d|barbecued|roasted|baked|toasted)\b/i, '烤', 'baked'],
  [/\b(boiled|steamed|poached|simmered|stewed|braised|microwaved)\b/i, '煮蒸', 'cooked'],
  [/\b(cooked|heated|prepared)\b/i, '熟', 'cooked'],
  [/\b(canned|tinned)\b/i, '罐头', 'canned'],
  [/\b(frozen)\b/i, '冷冻', 'frozen'],
  [/\b(dried|dehydrated|dry mix|powder(ed)?)\b/i, '干', 'dried'],
  [/\b(drained)\b/i, '沥干', 'drained'],
  [/\b(no added fat|without (added )?fat)\b/i, '无油', 'no added fat'],
  [/\b(added fat)\b/i, '加油', 'added fat'],
];

/** At most three labels, in a fixed order; "熟" is dropped when a cooking method already says it. */
export function foodStateTags(nameEn: string, language: 'zh' | 'en' = 'zh'): string[] {
  const text = nameEn.replace(/\bno added fat\b/i, ' no added fat ');
  const tags: string[] = [];
  for (const [pattern, zh, en] of RULES) {
    const tag = language === 'en' ? en : zh;
    if ((zh === '加油') && /no added fat/i.test(text)) continue;
    if (pattern.test(text) && !tags.includes(tag)) tags.push(tag);
  }
  const methods = language === 'en' ? ['deep-fried', 'fried', 'baked', 'cooked'] : ['油炸', '煎炒', '烤', '煮蒸'];
  const cooked = language === 'en' ? 'cooked' : '熟';
  const raw = language === 'en' ? 'raw' : '生';
  const found = tags.filter((tag) => methods.includes(tag));
  // "baked, roasted, fried or grilled" means any method: just say cooked.
  if (found.length > 1) {
    const rest = tags.filter((tag) => !methods.includes(tag) && tag !== cooked && tag !== raw);
    return [cooked, ...rest].slice(0, 3);
  }
  return tags.filter((tag) => !((tag === cooked || tag === raw) && found.length)).slice(0, 3);
}

/** Labels worth showing next to a Chinese name: anything the name already says is left out. */
export function visibleStateTags(food: { nameZh: string; nameEn: string }, language: 'zh' | 'en' = 'zh'): string[] {
  if (language === 'en') return foodStateTags(food.nameEn, 'en');
  if (!/[\u4e00-\u9fff]/.test(food.nameZh)) return [];
  return foodStateTags(food.nameEn, 'zh').filter((tag) => ![...tag].some((char) => food.nameZh.includes(char)));
}
