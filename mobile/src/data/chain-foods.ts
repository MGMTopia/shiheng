import type { IconName } from '@/components/icons';
import { CHAIN_MENUS } from '@/data/generated/chain-menus';
import type { ChainId } from '@/domain/places';
import type { Food, FoodCategory } from '@/types/nutrition';

/** One menu item as the chain publishes it, per serve. */
export type ChainItem = {
  nameEn: string;
  nameZh: string;
  servingGrams: number;
  isDrink?: boolean;
  energyKj: number;
  proteinG: number;
  fatG: number;
  satFatG: number | null;
  carbsG: number;
  sugarsG: number | null;
  fibreG: number | null;
  sodiumMg: number;
  category?: FoodCategory;
  /** The product page the numbers came from, when the chain publishes per item. */
  sourceUrl?: string;
};

export type Chain = {
  id: ChainId;
  labelZh: string;
  labelEn: string;
  icon: IconName;
  sourceUrl: string;
  sourceDate: string;
  items: ChainItem[];
};

export const CHAINS: Chain[] = CHAIN_MENUS;

const KJ_PER_KCAL = 4.184;

function slug(text: string): string {
  return text.toLowerCase().replace(/&/g, 'and').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

function per100(value: number | null, grams: number): number | null {
  return value == null ? null : Math.round((value / grams) * 100 * 100) / 100;
}

export function chainFoodId(chain: ChainId, nameEn: string): string {
  return `chain-${chain}-${slug(nameEn)}`;
}

/** Published energy that disagrees with its own protein, fat and carbs by more than 12%. */
export function chainItemInconsistent(item: Pick<ChainItem, 'energyKj' | 'proteinG' | 'fatG' | 'carbsG'>): boolean {
  const computed = 17 * item.proteinG + 37 * item.fatG + 17 * item.carbsG;
  return computed > 0 && Math.abs(item.energyKj - computed) / computed > 0.12;
}

function chainPrefix(chain: Pick<Chain, 'labelZh'>): string {
  return /[A-Za-z']$/.test(chain.labelZh) ? `${chain.labelZh} ` : chain.labelZh;
}

/** A chain item's name inside that chain's own menu, without repeating the chain. */
export function chainDishName(chain: Pick<Chain, 'labelZh'>, nameZh: string): string {
  const prefix = chainPrefix(chain);
  return nameZh.startsWith(prefix) ? nameZh.slice(prefix.length) : nameZh;
}

export function chainItemToFood(chain: Chain, item: ChainItem): Food {
  const grams = item.servingGrams;
  const inconsistent = chainItemInconsistent(item);
  return {
    id: chainFoodId(chain.id, item.nameEn),
    nameZh: chainPrefix(chain) + item.nameZh,
    nameEn: item.nameEn,
    aliases: [chain.labelZh, chain.labelEn, `${chain.labelZh}${item.nameZh}`],
    category: item.category ?? (item.isDrink ? 'drink' : 'mixed'),
    servingLabel: `1 份（${grams} ${item.isDrink ? 'mL' : 'g'}）`,
    servingGrams: grams,
    brand: chain.labelEn,
    nutrientsPer100g: {
      energyKcal: Math.round(((item.energyKj / KJ_PER_KCAL) / grams) * 100 * 1000) / 1000,
      proteinG: per100(item.proteinG, grams),
      carbsG: per100(item.carbsG, grams),
      fatG: per100(item.fatG, grams),
      fibreG: per100(item.fibreG, grams),
      sodiumMg: per100(item.sodiumMg, grams),
      sugarG: per100(item.sugarsG, grams),
      saturatedFatG: per100(item.satFatG, grams),
    },
    source: {
      type: 'label',
      label: inconsistent
        ? `${chain.labelZh}官方营养表（${chain.sourceDate}）；店家公布的能量和蛋白质、脂肪、碳水对不上，按公布值记`
        : `${chain.labelZh}官方营养表（${chain.sourceDate}）`,
      region: 'AU',
      confidence: inconsistent ? 'medium' : 'high',
      updatedAt: chain.sourceDate,
      dataset: 'chain-official',
      url: item.sourceUrl ?? chain.sourceUrl,
    },
    tags: ['restaurant', 'chain', chain.id],
  };
}

export const chainFoods: Food[] = CHAINS.flatMap((chain) => chain.items.map((item) => chainItemToFood(chain, item)));

export function chainById(id: string | undefined): Chain | undefined {
  return CHAINS.find((chain) => chain.id === id);
}
