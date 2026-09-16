import type { Food, FoodCategory } from '@/types/nutrition';

const tomatoEgg = require('../../assets/foods/tomato-egg.jpg');
const bokChoy = require('../../assets/foods/bok-choy-stir-fry.jpg');
const rice = require('../../assets/foods/white-rice-cooked.jpg');
const egg = require('../../assets/foods/egg-boiled.jpg');
const apple = require('../../assets/foods/apple.jpg');
const tofu = require('../../assets/foods/tofu-firm.jpg');
const bowl = require('../../assets/foods/custom-bowl.jpg');

export const FOOD_PHOTOS: Record<string, number> = {
  'tomato-egg': tomatoEgg,
  'bok-choy-stir-fry': bokChoy,
  'egg-fried-rice': require('../../assets/foods/egg-fried-rice.jpg'),
  'dumplings-boiled': require('../../assets/foods/dumplings-boiled.jpg'),
  'mapo-tofu': require('../../assets/foods/mapo-tofu.jpg'),
  'steamed-fish': require('../../assets/foods/steamed-fish.jpg'),
  'white-rice-cooked': rice,
  'kung-pao-chicken': require('../../assets/foods/kung-pao-chicken.jpg'),
  'hainan-chicken-rice': require('../../assets/foods/hainan-chicken-rice.jpg'),
  'egg-boiled': egg,
  'tofu-firm': tofu,
  'garlic-broccoli': require('../../assets/foods/garlic-broccoli.jpg'),
  'red-braised-pork': require('../../assets/foods/red-braised-pork.jpg'),
  'wonton-noodles': require('../../assets/foods/wonton-noodles.jpg'),
  'sweet-sour-pork': require('../../assets/foods/sweet-sour-pork.jpg'),
  apple,
};

export const CATEGORY_PHOTOS: Record<FoodCategory, number> = {
  staple: rice,
  protein: egg,
  vegetable: bokChoy,
  fruit: apple,
  dairy: bowl,
  mixed: tomatoEgg,
  snack: bowl,
  drink: bowl,
  condiment: bowl,
};

export const EMPTY_STATE_PHOTO = require('../../assets/foods/empty-bok-choy.jpg');
export const CUSTOM_FOOD_PHOTO = bowl;

export const FEATURED_PHOTO_IDS = [
  'tomato-egg', 'bok-choy-stir-fry', 'steamed-fish', 'egg-fried-rice',
  'dumplings-boiled', 'mapo-tofu', 'kung-pao-chicken', 'white-rice-cooked',
] as const;

export function foodPhoto(food: Pick<Food, 'id' | 'category'>): number {
  return FOOD_PHOTOS[food.id] ?? CATEGORY_PHOTOS[food.category] ?? bowl;
}

export function hasDishPhoto(foodId: string): boolean {
  return Boolean(FOOD_PHOTOS[foodId]);
}
