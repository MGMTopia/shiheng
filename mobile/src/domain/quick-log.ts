import { clampPortionShare } from '@/domain/nutrition';
import type { Food, OilLevel } from '@/types/nutrition';

export function quickLogPortion(food: Food, grams: number, share: number, sharedWith: number, oilLevel?: OilLevel) {
  const portionShare = clampPortionShare(share);
  return {
    foodId: food.id,
    servings: grams / food.servingGrams,
    portionShare,
    sharedWith: portionShare < 1 ? sharedWith : 1,
    oilLevel,
  };
}

const PEOPLE_WORDS: Record<string, number> = {
  二: 2, 两: 2, 俩: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9, 十: 10,
  two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10,
};

/** How many people ate together, when the sentence says so ("四个人吃…", "we were 4 people", "dinner for three"). 1 when it does not. */
export function sharedPeopleFromText(text: string): number {
  const t = text.normalize('NFKC').toLowerCase();
  const zh = t.match(/([二两俩三四五六七八九十]|\d{1,2})\s*个?人(?:一起|分|吃|聚|共|用餐|的)/);
  const en = t.match(/\b(?:(\d{1,2}|two|three|four|five|six|seven|eight|nine|ten)\s+(?:of us|people|persons|guests)|(?:for|with)\s+(\d{1,2}|two|three|four|five|six|seven|eight|nine|ten)\s+(?:of us|people))\b/);
  const token = zh?.[1] ?? en?.[1] ?? en?.[2];
  const count = token ? (/^\d+$/.test(token) ? Number(token) : PEOPLE_WORDS[token] ?? 1) : 1;
  return count >= 2 && count <= 12 ? count : 1;
}

const isCjk = (char: string | undefined) => Boolean(char && /[\u3400-\u9fff]/.test(char));

/** Join two item names the user merged: Chinese runs together, other text keeps a space. */
export function joinItemNames(first: string, second: string): string {
  const a = first.trim();
  const b = second.trim();
  if (!a || !b) return a || b;
  return isCjk(a.at(-1)) && isCjk(b[0]) ? `${a}${b}` : `${a} ${b}`;
}

/**
 * Every place an item name can be cut in two: between Chinese characters, and at spaces between
 * words. A run of Latin letters or digits is never cut in the middle.
 */
export function splitItemChoices(name: string): [string, string][] {
  const chars = [...name.trim()];
  const choices: [string, string][] = [];
  for (let index = 1; index < chars.length; index += 1) {
    const before = chars[index - 1];
    const after = chars[index];
    if (/\s/.test(after)) continue;
    const boundary = /\s/.test(before) || isCjk(before) || isCjk(after);
    if (!boundary) continue;
    const left = chars.slice(0, index).join('').trim();
    const right = chars.slice(index).join('').trim();
    if (left && right) choices.push([left, right]);
  }
  return choices;
}
