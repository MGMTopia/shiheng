import { shortSourceTitle } from '@/domain/catalog-groups';
import { entryPortionShare } from '@/domain/nutrition';
import { describeServing } from '@/domain/units';
import type { AppLanguage, Food, FoodLogEntry } from '@/types/nutrition';

export function localizedShortSource(food: Food, language: AppLanguage): string {
  if (language !== 'en') return shortSourceTitle(food);
  switch (food.source.dataset) {
    case 'fsanz-ausnut': return 'Australian official AUSNUT';
    case 'fsanz-afcd': return 'Australian official AFCD';
    case 'usda-fdc': return 'United States USDA comparison';
    case 'open-food-facts': return food.brand ? `Pack label · ${food.brand}` : 'Pack label';
    case 'chain-official': return food.brand ? `Restaurant official · ${food.brand}` : 'Restaurant official';
    case 'user-entry': return 'Entered by you';
    case 'recipe-estimate': return 'Home-recipe estimate';
    case 'ai-estimate': return 'AI estimate';
    case 'seed-pending-afcd': return 'Common reference';
    default:
      return /[\u4e00-\u9fff]/.test(food.source.label) ? 'Source listed with this food' : food.source.label;
  }
}

export function describeLoggedSource(
  food: Food | undefined,
  entry: Pick<FoodLogEntry, 'servings' | 'portionShare' | 'sharedWith' | 'oilLevel'>,
  language: AppLanguage,
): string {
  if (!food) {
    return language === 'en'
      ? 'This food is missing from the library. Choose it again before logging.'
      : '这项食品已不在库中，记入前需要重新选择。';
  }
  if (food.tags.includes('snapshot')) {
    return language === 'en'
      ? 'No longer in the library. Counted with the values saved when you logged it.'
      : '已不在食物库，按记录时保存的数值计入。';
  }
  const share = entryPortionShare(entry);
  const parts = [localizedShortSource(food, language), describeServing(food, entry.servings * share, language).metric];
  if (share < 0.99) {
    parts.push(language === 'en' ? `your share ${Math.round(share * 100)}%` : `你选了约 ${Math.round(share * 100)}%`);
  } else if ((entry.sharedWith ?? 1) > 1) {
    parts.push(language === 'en' ? 'just yours' : '自己吃');
  }
  if (entry.oilLevel && entry.oilLevel !== 'normal') {
    parts.push(language === 'en' ? 'oil adjusted' : '用油已调整');
  }
  return parts.join(' · ');
}
