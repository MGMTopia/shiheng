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

export function classifyFoodCategory(food: Pick<Food, 'nameEn' | 'nameZh' | 'category' | 'tags' | 'composition'>): FoodCategory {
  if (food.composition || food.category === 'mixed') return food.category;
  const hay = `${food.nameEn} ${food.nameZh} ${(food.tags ?? []).join(' ')}`;
  if (/\b(ice cream|lolly|chocolate|cookie|biscuit|chip|crisp|lollies|candy|confection)\b/i.test(hay)) return 'snack';
  if (/\b(juice|drink|beverage|cordial|cola|soda)\b/i.test(hay) && !/\b(powder|mix|concentrate for cooking)\b/i.test(hay)) return 'drink';
  for (const rule of RULES) {
    if (rule.pattern.test(hay)) return rule.category;
  }
  return food.category;
}
