import type { FoodCategory, Nutrients } from '@/types/nutrition';

export type DrinkTemplate = {
  id: string;
  nameZh: string;
  nameEn: string;
  aliases: string[];
  category: FoodCategory;
  servingLabel: string;
  servingMl: number;
  /** Unsweetened base per 100 ml. Sugar and toppings are added by the adjuster. */
  unsweetenedPer100ml: Nutrients;
};

const n = (energyKcal: number, proteinG: number, carbsG: number, fatG: number, sugarG: number, sodiumMg: number, fibreG = 0): Nutrients => ({
  energyKcal, proteinG, carbsG, fatG, fibreG, sodiumMg, saturatedFatG: fatG * 0.6, sugarG,
});

/** Everyday Australian-Chinese drink estimates. Not lab values. */
export const DRINK_TEMPLATES: DrinkTemplate[] = [
  { id: 'drink-pearl-milk-tea', nameZh: '珍珠奶茶', nameEn: 'Pearl milk tea', aliases: ['奶茶', 'bubble tea', 'boba'], category: 'drink', servingLabel: '1 杯', servingMl: 500, unsweetenedPer100ml: n(36, 1.2, 4.2, 1.4, 3.8, 28) },
  { id: 'drink-fruit-tea', nameZh: '水果茶', nameEn: 'Fruit tea', aliases: ['水果茶', 'fruit tea'], category: 'drink', servingLabel: '1 杯', servingMl: 500, unsweetenedPer100ml: n(18, 0.2, 4.4, 0.1, 4.0, 8) },
  { id: 'drink-latte', nameZh: '拿铁', nameEn: 'Cafe latte', aliases: ['咖啡', 'latte', 'flat white'], category: 'drink', servingLabel: '1 杯', servingMl: 280, unsweetenedPer100ml: n(42, 2.4, 3.6, 1.8, 3.6, 32) },
  { id: 'drink-soy-milk', nameZh: '豆浆', nameEn: 'Soy milk drink', aliases: ['豆浆', 'soy milk'], category: 'drink', servingLabel: '1 杯', servingMl: 350, unsweetenedPer100ml: n(33, 2.8, 1.8, 1.6, 1.2, 36, 0.4) },
];

export const SUGAR_LEVELS = [
  { id: '0', label: '不另加糖', labelEn: 'No added sugar', ratio: 0 },
  { id: '30', label: '三分糖', labelEn: '30% sugar', ratio: 0.3 },
  { id: '50', label: '五分糖', labelEn: '50% sugar', ratio: 0.5 },
  { id: '70', label: '七分糖', labelEn: '70% sugar', ratio: 0.7 },
  { id: '100', label: '全糖', labelEn: 'Full sugar', ratio: 1 },
] as const;

export const DRINK_TOPPINGS = [
  { id: 'pearls', label: '珍珠', labelEn: 'Pearls', grams: 50, nutrients: n(140, 0.2, 34, 0.1, 12, 8) },
  { id: 'pudding', label: '布丁', labelEn: 'Pudding', grams: 40, nutrients: n(90, 1.6, 14, 2.8, 12, 30) },
  { id: 'coconut', label: '椰果', labelEn: 'Coconut jelly', grams: 40, nutrients: n(28, 0.1, 7, 0, 6, 10) },
  { id: 'cheese-foam', label: '奶盖', labelEn: 'Cheese foam', grams: 40, nutrients: n(120, 1.4, 6, 10, 5, 40) },
] as const;
