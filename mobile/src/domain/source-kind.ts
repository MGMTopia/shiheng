import type { Food } from '@/types/nutrition';

export type SourceKind = 'official' | 'packaged' | 'mine' | 'estimate' | 'restaurant';

export const sourceKindLabels: Record<SourceKind, string> = {
  official: '官方数据', packaged: '标签数据', mine: '我录入', estimate: '估算', restaurant: '餐馆',
};

/** One short answer to "where do these numbers come from", for a list mark. Details stay on the food page. */
export function sourceKind(food: Pick<Food, 'source' | 'tags' | 'barcode'> & { custom?: boolean }): SourceKind {
  if (food.source.dataset === 'chain-official') return 'packaged';
  if (food.tags.includes('restaurant')) return 'restaurant';
  const dataset = food.source.dataset;
  if (dataset === 'open-food-facts' || food.tags.includes('off-bulk') || (food.barcode && !food.custom)) return 'packaged';
  if (food.custom) return food.barcode ? 'packaged' : 'mine';
  if (dataset === 'user-entry') return 'mine';
  if (dataset === 'fsanz-ausnut' || dataset === 'fsanz-afcd' || dataset === 'usda-fdc') return 'official';
  if (dataset === 'ai-estimate' || dataset === 'recipe-estimate' || dataset === 'seed-pending-afcd' || food.source.confidence === 'estimate') return 'estimate';
  return 'official';
}
