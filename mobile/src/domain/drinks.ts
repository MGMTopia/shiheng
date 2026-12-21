import { DRINK_TEMPLATES, DRINK_TOPPINGS, SUGAR_LEVELS, type DrinkTemplate } from '@/data/drink-templates';
import type { CustomFoodDraft, Nutrients } from '@/types/nutrition';

const FULL_SUGAR_G_PER_CUP = 30;

export function findDrinkTemplate(id: string): DrinkTemplate | undefined {
  return DRINK_TEMPLATES.find((item) => item.id === id);
}

export function adjustDrink(template: DrinkTemplate, sugarId: string, toppingIds: string[], sizeMl = template.servingMl): {
  servingMl: number;
  sugarG: number;
  nutrients: Nutrients;
  label: string;
} {
  const sugar = SUGAR_LEVELS.find((item) => item.id === sugarId) ?? SUGAR_LEVELS[2];
  const toppings = DRINK_TOPPINGS.filter((item) => toppingIds.includes(item.id));
  const scale = sizeMl / 100;
  const sugarG = FULL_SUGAR_G_PER_CUP * sugar.ratio * (sizeMl / template.servingMl);
  const nutrients: Nutrients = {
    energyKcal: template.unsweetenedPer100ml.energyKcal * scale + sugarG * 4,
    proteinG: (template.unsweetenedPer100ml.proteinG ?? 0) * scale,
    carbsG: (template.unsweetenedPer100ml.carbsG ?? 0) * scale + sugarG,
    fatG: (template.unsweetenedPer100ml.fatG ?? 0) * scale,
    fibreG: (template.unsweetenedPer100ml.fibreG ?? 0) * scale,
    sodiumMg: (template.unsweetenedPer100ml.sodiumMg ?? 0) * scale,
    saturatedFatG: (template.unsweetenedPer100ml.saturatedFatG ?? 0) * scale,
    sugarG: (template.unsweetenedPer100ml.sugarG ?? 0) * scale + sugarG,
  };
  for (const topping of toppings) {
    nutrients.energyKcal += topping.nutrients.energyKcal;
    nutrients.proteinG = (nutrients.proteinG ?? 0) + (topping.nutrients.proteinG ?? 0);
    nutrients.carbsG = (nutrients.carbsG ?? 0) + (topping.nutrients.carbsG ?? 0);
    nutrients.fatG = (nutrients.fatG ?? 0) + (topping.nutrients.fatG ?? 0);
    nutrients.fibreG = (nutrients.fibreG ?? 0) + (topping.nutrients.fibreG ?? 0);
    nutrients.sodiumMg = (nutrients.sodiumMg ?? 0) + (topping.nutrients.sodiumMg ?? 0);
    nutrients.saturatedFatG = (nutrients.saturatedFatG ?? 0) + (topping.nutrients.saturatedFatG ?? 0);
    nutrients.sugarG = (nutrients.sugarG ?? 0) + (topping.nutrients.sugarG ?? 0);
  }
  const toppingLabel = toppings.map((item) => item.label).join('+');
  return {
    servingMl: sizeMl,
    sugarG,
    nutrients,
    label: `${template.nameZh} · ${sugar.label}${toppingLabel ? ` · ${toppingLabel}` : ''}`,
  };
}

export function drinkDraft(template: DrinkTemplate, sugarId: string, toppingIds: string[], sizeMl = template.servingMl, language: 'zh' | 'en' = 'zh'): CustomFoodDraft {
  const adjusted = adjustDrink(template, sugarId, toppingIds, sizeMl);
  const per100 = sizeMl > 0 ? 100 / sizeMl : 1;
  const sugar = SUGAR_LEVELS.find((item) => item.id === sugarId) ?? SUGAR_LEVELS[2];
  const toppingLabelEn = DRINK_TOPPINGS.filter((item) => toppingIds.includes(item.id)).map((item) => item.labelEn).join(' + ');
  return {
    nameZh: adjusted.label,
    nameEn: `${template.nameEn} · ${sugar.labelEn}${toppingLabelEn ? ` · ${toppingLabelEn}` : ''}`,
    aliases: [...template.aliases, sugarId],
    category: 'drink',
    servingLabel: language === 'en' ? `1 cup (${sizeMl} ml)` : `1 杯（${sizeMl} ml）`,
    servingGrams: sizeMl,
    nutrientsPer100g: {
      energyKcal: adjusted.nutrients.energyKcal * per100,
      proteinG: (adjusted.nutrients.proteinG ?? 0) * per100,
      carbsG: (adjusted.nutrients.carbsG ?? 0) * per100,
      fatG: (adjusted.nutrients.fatG ?? 0) * per100,
      fibreG: (adjusted.nutrients.fibreG ?? 0) * per100,
      sodiumMg: (adjusted.nutrients.sodiumMg ?? 0) * per100,
      saturatedFatG: (adjusted.nutrients.saturatedFatG ?? 0) * per100,
      sugarG: (adjusted.nutrients.sugarG ?? 0) * per100,
    },
    tags: ['drink', 'adjusted-drink'],
  };
}
