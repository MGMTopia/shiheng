import { twFdaReferences } from '@/data/generated/tw-fda-references';
import type { Food } from '@/types/nutrition';

/**
 * Published values for the same kind of dish, used to check a home dish built from its ingredients.
 * Only dishes cooked the same way are listed: a US kung pao with celery or a plain congee is not a
 * reference for ours. Values differ by recipe, so the check is a band (see domain tests), not a match.
 * AUSNUT entries are Australian survey recipes; USDA entries are FNDDS mixed dishes; twfda- entries
 * are Taiwan FDA analysed samples (see generated/tw-fda-references.ts for source and licence).
 */
export const dishReferences: Record<string, string[]> = {
  'tomato-egg': ['ausnut-17201008'],
  'capsicum-egg': ['ausnut-17201008'],
  'egg-fried-rice': ['ausnut-13511001'],
  'yangzhou-fried-rice': ['ausnut-13511002', 'twfda-R0200101'],
  'prawn-fried-rice': ['ausnut-13511002', 'twfda-R0200201'],
  'chow-mein': ['usda-167677'],
  'fried-ho-fun-veg': ['usda-167677', 'twfda-R2100101'],
  'beef-ho-fun': ['ausnut-18703003', 'twfda-R2100101'],
  'beef-broccoli': ['usda-2706738', 'ausnut-18701010'],
  'pepper-pork': ['usda-2706747'],
  'sweet-sour-pork': ['usda-746774', 'twfda-R5900201'],
  'sweet-sour-ribs': ['usda-167854'],
  'red-braised-pork': ['ausnut-18103011'],
  'dumplings-boiled': ['ausnut-13405002', 'twfda-R2201501'],
  'xiaolongbao': ['ausnut-13405001', 'twfda-R2301101'],
  'siu-mai': ['ausnut-13405001', 'twfda-R2900101'],
  'spring-roll': ['ausnut-13406010', 'twfda-R3000201'],
  'curry-chicken': ['ausnut-18901006', 'usda-2706437'],
  'egg-drop-soup': ['usda-174807'],
  'steamed-fish': ['ausnut-15101063'],
  'white-cut-chicken': ['usda-171051'],
  'soy-chicken': ['usda-173618'],
  'hainan-chicken-rice': ['ausnut-18903005'],
  'bok-choy-stir-fry': ['ausnut-24201002'],
  'garlic-broccoli': ['ausnut-24202004'],
  'spinach-garlic': ['ausnut-24803003'],
  'mushroom-greens': ['ausnut-24803003'],
  'oyster-mushrooms': ['ausnut-24703003'],
  'potato-beef-stew': ['usda-173330'],
  'tomato-beef-brisket': ['usda-173330'],
  'char-siu-rice': ['ausnut-18716002'],
  'lamb-rice': ['ausnut-18716002'],
  'congee-pork-egg': ['twfda-R0100101'],
  'steamed-egg': ['twfda-K0150303'],
  'kung-pao-chicken': ['ausnut-18901011'],
  'mu-shu-pork': ['ausnut-18713003'],
  'yuxiang-pork': ['ausnut-18713003'],
  'chicken-mushroom': ['ausnut-18901010'],
  'mapo-tofu': ['ausnut-25202006'],
  'tofu-mushroom': ['ausnut-25202006'],
  'tofu-mince': ['ausnut-25202006', 'ausnut-18720005'],
  'pho-beef': ['ausnut-21601003'],
  'instant-noodles-cooked': ['ausnut-12402006'],
  'prawn-egg': ['ausnut-17201006'],
  'shredded-potato': ['ausnut-24101015'],
  'red-braised-eggplant': ['ausnut-24705024'],
  'mapo-eggplant': ['ausnut-24705024'],
  'garlic-prawns': ['usda-2706458'],
};

/** Energy may differ from the reference average by at most this share. */
export const DISH_REFERENCE_TOLERANCE = 0.35;

/**
 * Sodium is only compared with references that are seasoned (at least this many mg per 100 g):
 * plain cooked vegetables and meat in AUSNUT carry no added salt. Home salting varies a lot,
 * so ours may be half to double the reference.
 */
export const SALTED_REFERENCE_MIN_SODIUM_MG = 200;
export const SODIUM_REFERENCE_RANGE = [0.5, 2] as const;

export type DishReferenceValue = { id: string; nameZh: string; nameEn: string; energyKcal: number; sodiumMg: number | null; source: 'catalog' | 'tw-fda' };

const twFdaById = Object.fromEntries(twFdaReferences.map((item) => [item.id, item]));

/** Per-100 g values of one reference, from the catalog or from the Taiwan FDA extract. */
export function dishReferenceValue(id: string, foodIndex: Record<string, Food | undefined>): DishReferenceValue | null {
  const tw = twFdaById[id];
  if (tw) return { id, nameZh: tw.nameZh, nameEn: tw.nameEn, energyKcal: tw.per100g.energyKcal, sodiumMg: tw.per100g.sodiumMg ?? null, source: 'tw-fda' };
  const food = foodIndex[id];
  if (!food) return null;
  return { id, nameZh: food.nameZh, nameEn: food.nameEn, energyKcal: food.nutrientsPer100g.energyKcal, sodiumMg: food.nutrientsPer100g.sodiumMg ?? null, source: 'catalog' };
}

/** Ids a dish page has to load from the catalog to show its references. */
export function catalogReferenceIds(dishId: string): string[] {
  return (dishReferences[dishId] ?? []).filter((id) => !twFdaById[id]);
}
