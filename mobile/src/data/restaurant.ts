import type { IconName } from '@/components/icons';

/**
 * Eating out, by cuisine. Each dish points at a catalog food and says how much a restaurant usually serves.
 * Home-style dishes are logged with the "restaurant" oil level (more oil and salt than at home).
 */
export type RestaurantDish = { foodId: string; grams: number; label?: string };
export type Cuisine = { id: string; label: string; icon: IconName; tint: { fg: string; bg: string }; dishes: RestaurantDish[] };

const warm = { fg: '#A8482E', bg: '#F9E6DE' };
const spicy = { fg: '#B6463A', bg: '#FBE6E3' };
const noodle = { fg: '#8A6A1E', bg: '#F6EDD3' };
const sea = { fg: '#2E668C', bg: '#E3EFF7' };
const green = { fg: '#2E7D5B', bg: '#E4F1E8' };
const amber = { fg: '#B66A12', bg: '#FFF1D8' };
const plum = { fg: '#7A55A8', bg: '#EFE8F7' };

export const CUISINES: Cuisine[] = [
  { id: 'cantonese', label: '粤式茶餐厅', icon: 'pot', tint: warm, dishes: [
    { foodId: 'char-siu-rice', grams: 500 }, { foodId: 'roast-duck-rice', grams: 500 }, { foodId: 'beef-ho-fun', grams: 450 },
    { foodId: 'wonton-noodles', grams: 500 }, { foodId: 'hainan-chicken-rice', grams: 520 }, { foodId: 'claypot-rice', grams: 550 },
    { foodId: 'yangzhou-fried-rice', grams: 450 }, { foodId: 'rice-roll', grams: 250 }, { foodId: 'siu-mai', grams: 120, label: '烧卖（4 个）' },
    { foodId: 'spring-roll', grams: 80, label: '春卷（2 条）' },
  ] },
  { id: 'sichuan', label: '川湘家常', icon: 'flame', tint: spicy, dishes: [
    { foodId: 'mapo-tofu', grams: 350 }, { foodId: 'kung-pao-chicken', grams: 320 }, { foodId: 'yuxiang-pork', grams: 320 },
    { foodId: 'twice-cooked-pork', grams: 300 }, { foodId: 'sweet-sour-pork', grams: 300 }, { foodId: 'di-san-xian', grams: 320 },
    { foodId: 'red-braised-pork', grams: 220 }, { foodId: 'tomato-beef-brisket', grams: 380 }, { foodId: 'white-rice-cooked', grams: 220, label: '米饭（一碗）' },
  ] },
  { id: 'noodles', label: '面馆粉店', icon: 'bowl', tint: noodle, dishes: [
    { foodId: 'zhajiang-noodles', grams: 450 }, { foodId: 'dandan-noodles', grams: 400 }, { foodId: 'tomato-egg-noodles', grams: 500 },
    { foodId: 'pho-beef', grams: 650 }, { foodId: 'usda-2709154', grams: 550, label: '日式拉面' }, { foodId: 'ausnut-21601008', grams: 600, label: '叻沙' },
  ] },
  { id: 'dumplings', label: '饺子早点', icon: 'sun', tint: amber, dishes: [
    { foodId: 'dumplings-boiled', grams: 300, label: '水饺（15 个）' }, { foodId: 'xiaolongbao', grams: 180, label: '小笼包（6 个）' },
    { foodId: 'youtiao', grams: 70 }, { foodId: 'soy-milk-fresh', grams: 300 }, { foodId: 'congee-pork-egg', grams: 400 },
  ] },
  { id: 'japanese', label: '日料', icon: 'leaf', tint: sea, dishes: [
    { foodId: 'ausnut-13513013', grams: 160, label: '三文鱼握寿司（4 贯）' }, { foodId: 'ausnut-13513005', grams: 130, label: '稻荷寿司（4 个）' },
    { foodId: 'usda-2709154', grams: 550, label: '拉面' }, { foodId: 'usda-2710065', grams: 120, label: '天妇罗拼盘' },
    { foodId: 'salmon-rice-bowl', grams: 450, label: '三文鱼饭' },
  ] },
  { id: 'korean-sea', label: '韩餐东南亚', icon: 'sparkle', tint: plum, dishes: [
    { foodId: 'bibimbap', grams: 480, label: '石锅拌饭' }, { foodId: 'ausnut-18906002', grams: 300, label: '炸鸡' },
    { foodId: 'usda-2708806', grams: 400, label: '泰式炒河粉' }, { foodId: 'ausnut-21601007', grams: 400, label: '冬阴功汤' },
    { foodId: 'ausnut-18902005', grams: 300, label: '椰奶咖喱鸡' }, { foodId: 'white-rice-cooked', grams: 220, label: '米饭（一碗）' },
  ] },
  { id: 'fastfood', label: '西式快餐', icon: 'store', tint: warm, dishes: [
    { foodId: 'ausnut-13506020', grams: 260, label: '汉堡' }, { foodId: 'usda-170721', grams: 117, label: '中薯条' },
    { foodId: 'ausnut-18906002', grams: 135, label: '炸鸡块' }, { foodId: 'ausnut-13502009', grams: 280, label: '披萨（4 片）' },
    { foodId: 'ausnut-13504009', grams: 350, label: '烤肉卷饼' }, { foodId: 'meat-pie', grams: 180 }, { foodId: 'ausnut-15502001', grams: 180, label: '炸鱼' },
  ] },
  { id: 'cafe', label: '咖啡简餐', icon: 'cup', tint: green, dishes: [
    { foodId: 'flat-white', grams: 220 }, { foodId: 'milk-tea', grams: 500 }, { foodId: 'avocado-toast', grams: 180, label: '牛油果吐司' },
    { foodId: 'chicken-salad', grams: 320 }, { foodId: 'tuna-sandwich', grams: 200 },
  ] },
];

/** A restaurant plate is not a home plate: how many catalog servings the usual restaurant portion is. */
export function restaurantServings(dish: RestaurantDish, servingGrams: number): number {
  if (!servingGrams || servingGrams <= 0) return 1;
  return Math.round((dish.grams / servingGrams) * 4) / 4 || 0.25;
}

export const RESTAURANT_SIZES = [
  { id: 'small', label: '小份', factor: 0.75 },
  { id: 'normal', label: '正常', factor: 1 },
  { id: 'large', label: '大份', factor: 1.35 },
] as const;
