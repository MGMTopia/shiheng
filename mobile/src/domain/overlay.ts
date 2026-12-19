import type { Food, FoodOverlay, Nutrients } from '@/types/nutrition';

export function applyOverlay(food: Food, overlay?: FoodOverlay | null): Food {
  if (!overlay || overlay.foodId !== food.id) return food;
  const nutrients: Nutrients = { ...food.nutrientsPer100g, ...cleanNutrients(overlay.nutrientsPer100g) };
  return {
    ...food,
    nameZh: overlay.nameZh?.trim() || food.nameZh,
    nameEn: overlay.nameEn?.trim() || food.nameEn,
    servingLabel: overlay.servingLabel?.trim() || food.servingLabel,
    servingGrams: overlay.servingGrams && overlay.servingGrams > 0 ? overlay.servingGrams : food.servingGrams,
    nutrientsPer100g: nutrients,
    source: {
      ...food.source,
      label: overlay.note?.trim()
        ? `本机改正：${overlay.note.trim()}。官方原值仍保留，可切回。`
        : '本机改正过的条目。官方原值仍保留，可切回。',
      confidence: 'estimate',
      updatedAt: overlay.updatedAt.slice(0, 10),
    },
  };
}

export function overlayMap(overlays: FoodOverlay[] = []): Record<string, FoodOverlay> {
  return Object.fromEntries(overlays.map((item) => [item.foodId, item]));
}

function cleanNutrients(input?: Partial<Nutrients>): Partial<Nutrients> {
  if (!input) return {};
  const next: Partial<Nutrients> = {};
  for (const key of ['energyKcal', 'proteinG', 'carbsG', 'fatG', 'fibreG', 'sodiumMg', 'saturatedFatG', 'sugarG'] as const) {
    const value = input[key];
    if (typeof value === 'number' && Number.isFinite(value) && value >= 0) next[key] = value;
  }
  return next;
}
