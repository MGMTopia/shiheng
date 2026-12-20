import type { Food, FoodCategory } from '@/types/nutrition';

export const FOOD_CATEGORY_ORDER: FoodCategory[] = [
  'mixed', 'staple', 'protein', 'vegetable', 'fruit', 'dairy', 'drink', 'condiment', 'snack',
];

const RULES: { category: FoodCategory; pattern: RegExp }[] = [
  { category: 'drink', pattern: /\b(juice|drink|beverage|water|cola|soda|cordial|coffee|tea|smoothie|beer|wine|cider|kombucha|milkshake|soft drink|mineral water|coconut water)\b|饮料|果汁|汽水|咖啡|茶饮/i },
  { category: 'condiment', pattern: /\b(sauce|ketchup|mustard|mayo|mayonnaise|dressing|seasoning|vinegar|honey|jam|spread|vegemite|marmite|chutney|pesto|gravy|stock|bouillon|oil|ghee|relish|syrup|paste)\b|酱油|酱|醋|蜂蜜|调味/i },
  { category: 'dairy', pattern: /\b(yoghurt|yogurt|cheese|cream|butter|milk|custard|kefir)\b|牛奶|酸奶|奶酪|黄油/i },
  { category: 'fruit', pattern: /\b(fruit|apple|banana|orange|berry|grape|mango|pear|peach|plum|melon)\b|水果|苹果|香蕉|橙子/i },
  { category: 'vegetable', pattern: /\b(vegetable|salad|broccoli|spinach|carrot|tomato|lettuce|cabbage|cucumber|pumpkin|pea|bean sprout)\b|蔬菜|青菜|沙拉/i },
  { category: 'protein', pattern: /\b(chicken|beef|pork|lamb|meat|tuna|salmon|fish|tofu|egg|prawn|shrimp|ham|bacon|sausage|protein)\b|鸡肉|牛肉|猪肉|鱼|豆腐|鸡蛋/i },
  { category: 'staple', pattern: /\b(bread|rice|pasta|noodle|cereal|oat|grain|flour|wrap|tortilla|couscous|quinoa|porridge)\b|米饭|面包|面条|燕麦|主食/i },
];

export function compareFoodBrowseOrder(a: Pick<Food, 'category' | 'nameZh'>, b: Pick<Food, 'category' | 'nameZh'>): number {
  const left = FOOD_CATEGORY_ORDER.indexOf(a.category);
  const right = FOOD_CATEGORY_ORDER.indexOf(b.category);
  const categoryDelta = (left < 0 ? 99 : left) - (right < 0 ? 99 : right);
  return categoryDelta !== 0 ? categoryDelta : a.nameZh.localeCompare(b.nameZh, 'zh');
}

// Australian food classification (AUSNUT survey id / AFCD classification): the first three digits
// name the food group, which is far more reliable than guessing from the English name.
const DISH_WORDS = /\b(casserole(?! meat)|curry|stir[- ]?fr(y|ied) with|soup|stew|pie|pizza|burger|sandwich|wrap|salad|dish|with (sauce|gravy|cheese|meat|rice|pasta|noodles|vegetables)|risotto|lasagne|fried rice|dumpling|sushi|bowl|quiche|frittata|meatball|rissole|spring roll|dim sim|satay|laksa|kebab|nachos|taco|burrito|bake\b|mornay|stroganoff|bolognese|carbonara|omelette)/i;
const GROUP_CATEGORY: [RegExp, FoodCategory][] = [
  [/^1[01]/, 'drink'],
  [/^12[1-6]/, 'staple'], [/^13[1-3]/, 'snack'], [/^134/, 'snack'], [/^135/, 'mixed'], [/^136/, 'staple'],
  [/^14/, 'condiment'],
  [/^15/, 'protein'],
  [/^169/, 'snack'], [/^16/, 'fruit'],
  [/^17/, 'protein'],
  [/^18[0-6]/, 'protein'], [/^18[7-9]/, 'mixed'],
  [/^19[1-4]/, 'dairy'], [/^195/, 'snack'], [/^196/, 'dairy'], [/^197/, 'snack'], [/^198/, 'drink'],
  [/^20[12]/, 'drink'], [/^203/, 'dairy'], [/^204/, 'snack'], [/^205/, 'dairy'], [/^206/, 'protein'],
  [/^21/, 'mixed'],
  [/^22/, 'snack'],
  [/^23/, 'condiment'],
  [/^241/, 'staple'], [/^249/, 'mixed'], [/^24/, 'vegetable'],
  [/^251/, 'vegetable'], [/^252/, 'mixed'],
  [/^26/, 'snack'],
  [/^27[12]/, 'condiment'], [/^273/, 'snack'],
  [/^28/, 'snack'],
  [/^29/, 'drink'],
  [/^30/, 'drink'],
  [/^3[14]/, 'condiment'],
  [/^33/, 'protein'],
];

/** Official group code for AUSNUT / AFCD foods: AUSNUT ids carry it, AFCD keeps it as a 5-digit alias. */
export function officialGroupCode(food: Pick<Food, 'id' | 'aliases'>): string | null {
  const ausnut = food.id.match(/^ausnut-(\d{5,8})$/);
  if (ausnut) return ausnut[1];
  if (food.id.startsWith('afcd-')) return food.aliases.find((alias) => /^\d{5}$/.test(alias)) ?? null;
  return null;
}

export function categoryFromGroupCode(code: string, nameEn: string): FoodCategory | null {
  const match = GROUP_CATEGORY.find(([pattern]) => pattern.test(code));
  if (!match) return null;
  const category = match[1];
  // Within meat, fish, vegetable, legume and noodle groups, a named dish is a mixed dish.
  if (['protein', 'vegetable', 'staple'].includes(category) && /^(1[5-8]|2[45]|206|124)/.test(code) && DISH_WORDS.test(nameEn)) return 'mixed';
  if (/^30/.test(code) && /\bbar\b/i.test(nameEn)) return 'snack';
  if (/^134/.test(code) && /\b(meat|beef|chicken|pork|lamb|sausage|vegetable|cheese|spinach|egg)\b/i.test(nameEn)) return 'mixed';
  return category;
}

export function classifyFoodCategory(food: Pick<Food, 'id' | 'aliases' | 'nameEn' | 'nameZh' | 'category' | 'tags' | 'composition'>): FoodCategory {
  if (food.composition) return food.category;
  const code = officialGroupCode(food);
  const fromCode = code ? categoryFromGroupCode(code, food.nameEn) : null;
  if (fromCode) return fromCode;
  if (food.category === 'mixed') return food.category;
  const hay = `${food.nameEn} ${food.nameZh} ${(food.tags ?? []).join(' ')}`.replace(/\b(canned )?in (spring )?water\b|\bin brine\b/gi, '');
  if (/\b(ice cream|lolly|chocolate|cookie|biscuit|chip|crisp|lollies|candy|confection)\b/i.test(hay)) return 'snack';
  if (/\b(juice|drink|beverage|cordial|cola|soda)\b/i.test(hay) && !/\b(powder|mix|concentrate for cooking)\b/i.test(hay)) return 'drink';
  for (const rule of RULES) {
    if (rule.pattern.test(hay)) return rule.category;
  }
  return food.category;
}
