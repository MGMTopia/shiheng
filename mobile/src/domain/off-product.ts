import type { CustomFoodDraft, FoodCategory, Nutrients } from '@/types/nutrition';
import { digitsOnly } from '@/domain/gtin';
import { sanitizePackagedNutrients } from '@/domain/nutrient-quality';

/** Converts an Open Food Facts v2 product payload into a custom-food draft. Pure. */

type OffNutriments = Record<string, unknown>;
export type OffProduct = {
  product_name?: string;
  product_name_en?: string;
  product_name_zh?: string;
  generic_name?: string;
  brands?: string;
  serving_size?: string;
  serving_quantity?: number | string;
  quantity?: string;
  categories_tags?: string[];
  nutriments?: OffNutriments;
  image_front_small_url?: string;
};

function n(value: unknown): number | null {
  const parsed = typeof value === 'string' ? Number(value) : value;
  return typeof parsed === 'number' && Number.isFinite(parsed) && parsed >= 0 ? Math.round(parsed * 100) / 100 : null;
}

export function offNutrients(nutriments: OffNutriments = {}): Nutrients | null {
  let kcal = n(nutriments['energy-kcal_100g']);
  const kj = n(nutriments['energy-kj_100g']) ?? n(nutriments.energy_100g);
  if (kcal == null && kj != null) kcal = Math.round((kj / 4.184) * 10) / 10;
  if (kcal == null) return null;
  const sodiumG = n(nutriments.sodium_100g) ?? (n(nutriments.salt_100g) != null ? (n(nutriments.salt_100g) as number) / 2.5 : null);
  return {
    energyKcal: kcal,
    proteinG: n(nutriments.proteins_100g),
    carbsG: n(nutriments.carbohydrates_100g),
    fatG: n(nutriments.fat_100g),
    saturatedFatG: n(nutriments['saturated-fat_100g']),
    sugarG: n(nutriments.sugars_100g),
    fibreG: n(nutriments.fiber_100g),
    sodiumMg: sodiumG == null ? null : Math.round(sodiumG * 1000),
  };
}

function guessCategory(tags: string[] = [], liquid: boolean): FoodCategory {
  const text = tags.join(' ');
  if (liquid || /beverages|drinks/.test(text)) return 'drink';
  if (/dairies|milks|yogurts|cheeses/.test(text)) return 'dairy';
  if (/snacks|sweets|biscuits|chocolates|chips/.test(text)) return 'snack';
  if (/sauces|condiments|spreads/.test(text)) return 'condiment';
  if (/breads|cereals|pastas|noodles|rices/.test(text)) return 'staple';
  if (/meats|fishes|eggs|tofu/.test(text)) return 'protein';
  if (/fruits/.test(text)) return 'fruit';
  if (/vegetables/.test(text)) return 'vegetable';
  return 'snack';
}

export function offProductToDraft(barcode: string, product: OffProduct): CustomFoodDraft | null {
  const nutrients = offNutrients(product.nutriments);
  const nameEn = (product.product_name_en || product.product_name || product.generic_name || '').trim();
  const nameZh = (product.product_name_zh || '').trim();
  if (!nutrients || !(nameEn || nameZh)) return null;
  const assessed = sanitizePackagedNutrients(nutrients);
  if (assessed.reject) return null;
  const servingText = product.serving_size ?? '';
  const liquid = /ml|l\b/i.test(servingText || product.quantity || '');
  const servingGrams = n(product.serving_quantity) ?? (Number((servingText.match(/(\d+(?:\.\d+)?)\s*(g|ml)/i) ?? [])[1]) || 100);
  const brand = product.brands?.split(',')[0]?.trim() || undefined;
  return {
    nameZh: nameZh || nameEn,
    nameEn: nameEn || nameZh,
    aliases: [digitsOnly(barcode), ...(brand ? [brand] : [])],
    category: guessCategory(product.categories_tags, liquid),
    servingLabel: servingText ? '1 份' : '100 g',
    servingGrams: servingGrams > 0 && servingGrams < 3000 ? servingGrams : 100,
    nutrientsPer100g: assessed.nutrients,
    tags: ['custom', 'supermarket', 'online-lookup', ...(liquid ? ['drink'] : [])],
    barcode: digitsOnly(barcode),
    brand,
    imageUrl: product.image_front_small_url,
  };
}
