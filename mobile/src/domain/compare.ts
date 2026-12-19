import { formatEnergy, nutrientsForServing } from '@/domain/nutrition';
import type { EnergyUnit, Food } from '@/types/nutrition';

export function compareFoods(a: Food, b: Food, unit: EnergyUnit) {
  const left = nutrientsForServing(a, 1);
  const right = nutrientsForServing(b, 1);
  const energyDelta = left.energyKcal - right.energyKcal;
  const proteinDelta = (left.proteinG ?? 0) - (right.proteinG ?? 0);
  const sodiumDelta = (left.sodiumMg ?? 0) - (right.sodiumMg ?? 0);
  const lines = [
    `${a.nameZh} 一份 ${formatEnergy(left.energyKcal, unit)}，${b.nameZh} 一份 ${formatEnergy(right.energyKcal, unit)}。`,
    energyDelta === 0 ? '两份能量差不多。' : energyDelta > 0 ? `${a.nameZh} 一份大约多 ${formatEnergy(Math.abs(energyDelta), unit)}。` : `${b.nameZh} 一份大约多 ${formatEnergy(Math.abs(energyDelta), unit)}。`,
    proteinDelta === 0 ? '蛋白质接近。' : proteinDelta > 0 ? `${a.nameZh} 蛋白质更多。` : `${b.nameZh} 蛋白质更多。`,
    sodiumDelta === 0 ? '钠接近。' : sodiumDelta > 0 ? `${a.nameZh} 钠更高。` : `${b.nameZh} 钠更高。`,
  ];
  return { left, right, lines };
}
