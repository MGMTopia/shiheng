import type { AiDish, AiLabelResult, AiMealItem } from '@/domain/ai-schema';
import { displayFoodName } from '@/domain/nutrition';
import { isUnspecifiedHotPot } from '@/domain/local-meal';
import { findMealIngredient } from '@/domain/meal-ingredients';
import type { CustomFoodDraft, Food, FoodSource } from '@/types/nutrition';

/** Links AI-described items to catalog foods, and turns AI output into custom-food drafts. */

function norm(text: string): string {
  return text.toLowerCase().replace(/[\s,，。.、()（）\-_/]+/g, '');
}

export type CatalogMatch = { best?: Food; candidates: Food[]; ambiguous?: true };

export function matchQuickLogFood(
  item: AiMealItem,
  search: (query: string) => Food[],
  lookup: (id: string) => Food | undefined,
): CatalogMatch & { reference?: true; ingredientsNeeded?: true; uncertainTranscript?: true } {
  if (item.placeholder && isUnspecifiedHotPot(item.nameZh)) return { candidates: [], ingredientsNeeded: true };
  const ingredient = item.placeholder ? findMealIngredient(item.nameZh) : undefined;
  if (ingredient?.references) {
    const candidates = ingredient.references.map(lookup).filter((food): food is Food => Boolean(food));
    return { best: ingredient.uncertain ? undefined : candidates[0], candidates, reference: true, uncertainTranscript: ingredient.uncertain };
  }
  // In Australia "chips" is both hot chips and crisps: offer both, pick neither.
  if (/^(?:hot\s+)?chips$/i.test(item.nameEn.trim()) || /^(?:hot\s+)?chips$/i.test(item.nameZh.trim())) {
    const both = [...search('薯条').slice(0, 2), ...search('薯片').slice(0, 2)];
    const candidates = both.filter((food, index) => both.findIndex((other) => other.id === food.id) === index);
    if (candidates.length > 1) return { candidates, ambiguous: true };
  }
  return matchCatalog(item, search);
}

/**
 * `search` is the repository search. A catalog hit is only auto-selected when its name is
 * essentially the same dish; otherwise the AI estimate stays selected and the hits are
 * offered as alternatives, so "咖喱鸡饭" never silently becomes "咖喱粉".
 */
export function matchCatalog(item: AiMealItem, search: (query: string) => Food[]): CatalogMatch {
  const seen = new Set<string>();
  const candidates: Food[] = [];
  const queries = new Set([item.nameZh, ...item.searchTerms, item.nameEn].map((term) => term.trim()).filter(Boolean));
  for (const term of queries) {
    for (const food of search(term).slice(0, 4)) {
      if (seen.has(food.id)) continue;
      seen.add(food.id);
      candidates.push(food);
    }
    if (candidates.length >= 6) break;
  }
  const names = new Set([item.nameZh, item.nameEn].map(norm).filter(Boolean));
  if (item.placeholder) {
    const primary = candidates.filter((food) => [food.nameZh, food.nameEn].some((name) => names.has(norm(name))));
    const exact = primary.length ? primary : candidates.filter((food) => food.aliases.some((alias) => names.has(norm(alias))));
    const ordered = [...exact, ...candidates.filter((food) => !exact.includes(food))].slice(0, 5);
    const menus = primary.filter((food) => food.source.dataset === 'chain-official');
    // The chain's menu takes precedence over overseas references for the same named product.
    if (menus.length === 1 && primary.every((food) => norm(food.nameZh) === norm(menus[0].nameZh))) {
      return { best: menus[0], candidates: ordered };
    }
    return exact.length > 1 ? { candidates: ordered, ambiguous: true } : { best: exact[0], candidates: ordered };
  }

  const targets = new Set([...names, ...item.searchTerms.filter(Boolean).map(norm)]);
  const best = candidates.find((food) => {
    const names = [displayFoodName(food), food.nameZh, food.nameEn, ...food.aliases].map(norm);
    return names.some((name) => name.length > 0 && targets.has(name));
  });
  return { best, candidates: best ? [best, ...candidates.filter((food) => food.id !== best.id)].slice(0, 5) : candidates.slice(0, 5) };
}

export function aiSource(label = 'AI 按描述或照片估算'): FoodSource {
  return {
    type: 'recipe',
    label,
    region: 'AU/CN',
    confidence: 'estimate',
    updatedAt: new Date().toISOString().slice(0, 10),
    dataset: 'ai-estimate',
  };
}

export function draftFromAiItem(item: AiMealItem, grams = item.grams): CustomFoodDraft {
  return {
    nameZh: item.nameZh,
    nameEn: item.nameEn,
    aliases: item.searchTerms,
    category: item.category,
    servingLabel: '1 份',
    servingGrams: Math.max(1, Math.round(grams)),
    nutrientsPer100g: item.per100g,
    tags: ['custom', 'ai', ...(item.liquid ? ['drink'] : [])],
  };
}

/** A dish the library does not know: the user types the energy of the amount they ate. Other nutrients stay unknown (null), never 0. */
export function draftFromManualEnergy(item: AiMealItem, grams: number, kcal: number): CustomFoodDraft {
  const g = Math.max(1, Math.round(grams));
  return {
    nameZh: item.nameZh,
    nameEn: item.nameEn,
    aliases: item.searchTerms,
    category: item.category,
    servingLabel: '1 份',
    servingGrams: g,
    nutrientsPer100g: {
      energyKcal: Math.round((kcal / g) * 100 * 10) / 10,
      proteinG: null, carbsG: null, fatG: null, fibreG: null, sodiumMg: null, saturatedFatG: null, sugarG: null,
    },
    tags: ['custom', 'manual', ...(item.liquid ? ['drink'] : [])],
  };
}

export function manualEnergySource(label = '你填写的热量'): FoodSource {
  return { type: 'recipe', label, region: 'AU/CN', confidence: 'estimate', updatedAt: new Date().toISOString().slice(0, 10), dataset: 'user-entry' };
}

export function draftFromLabel(label: AiLabelResult, barcode?: string): CustomFoodDraft {
  const code = barcode || label.barcode;
  return {
    nameZh: label.nameZh,
    nameEn: label.nameEn,
    aliases: [label.nameEn, ...(label.brand ? [label.brand] : []), ...(code ? [code] : [])].filter(Boolean),
    category: label.category,
    servingLabel: label.servingLabel,
    servingGrams: label.servingGrams,
    nutrientsPer100g: label.per100g,
    tags: ['custom', 'label-photo', ...(label.liquid ? ['drink'] : [])],
    brand: label.brand,
    barcode: code,
  };
}

export function draftFromDish(dish: AiDish): CustomFoodDraft {
  return {
    nameZh: dish.nameZh,
    nameEn: dish.nameEn,
    aliases: [dish.nameEn],
    category: 'mixed',
    servingLabel: '1 人份',
    servingGrams: Math.round(dish.perServingGrams),
    nutrientsPer100g: dish.per100g,
    tags: ['custom', 'ai', 'ai-recipe', ...dish.tags],
  };
}

export function servingsForGrams(food: Food, grams: number): number {
  if (food.servingGrams <= 0) return 1;
  return Math.min(20, Math.max(0.05, Math.round((grams / food.servingGrams) * 100) / 100));
}
