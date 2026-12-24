import { entryNutrients, nutrientNumber, snapshotFood } from '@/domain/nutrition';
import type { Food, FoodLogEntry } from '@/types/nutrition';

export type SodiumSource = {
  foodId: string;
  nameZh: string;
  sodiumMg: number;
  share: number;
};

export function sodiumBreakdown(entries: FoodLogEntry[], foodsById: Record<string, Food>): {
  totalMg: number;
  sources: SodiumSource[];
  tips: string[];
} {
  const totals = new Map<string, SodiumSource>();
  let totalMg = 0;
  for (const entry of entries) {
    const food = foodsById[entry.foodId] ?? snapshotFood(entry);
    const intake = entryNutrients(entry, food);
    if (!food || !intake) continue;
    const sodiumMg = nutrientNumber(intake.sodiumMg);
    if (sodiumMg <= 0) continue;
    totalMg += sodiumMg;
    const current = totals.get(food.id);
    if (current) current.sodiumMg += sodiumMg;
    else totals.set(food.id, { foodId: food.id, nameZh: food.nameZh, sodiumMg, share: 0 });
  }
  const sources = [...totals.values()]
    .map((item) => ({ ...item, share: totalMg > 0 ? item.sodiumMg / totalMg : 0 }))
    .sort((a, b) => b.sodiumMg - a.sodiumMg);

  const tips: string[] = [];
  const top = sources[0];
  if (top && top.share >= 0.25) tips.push(`「${top.nameZh}」约占这段时间钠的 ${Math.round(top.share * 100)}%，可以先从它下手。`);
  if (sources.some((item) => /酱油|蚝油|豆瓣|咸|腌|方便面|酱/.test(item.nameZh))) {
    tips.push('酱料、腌菜和方便面往往比菜本身更咸。同样一道菜少放约两成酱油，味道通常还在。');
  }
  if (sources.some((item) => /面包|芝士|奶酪|火腿|香肠/.test(item.nameZh))) {
    tips.push('包装面包、奶酪和加工肉也常贡献不少钠，买的时候可以对比营养表。');
  }
  if (!tips.length && totalMg > 0) tips.push('钠来源比较分散。下一餐少一道加工食品或少一勺酱，通常就能往下走一点。');
  return { totalMg, sources: sources.slice(0, 8), tips };
}
