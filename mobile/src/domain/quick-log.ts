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
