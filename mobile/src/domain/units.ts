import type { Food } from '@/types/nutrition';

/**
 * Display-layer serving normalisation. Catalog rows keep their source text (USDA/AUSNUT use
 * oz, cup, fl oz, RACC…); the UI shows Chinese units with a metric amount instead.
 */

export type ServingDisplay = {
  /** Chinese household unit, e.g. "1 杯", "2 片", "1 份". */
  label: string;
  /** Metric amount, e.g. "240 g" or "250 ml". */
  metric: string;
  unit: 'g' | 'ml';
  /** "1 杯（240 g）" */
  full: string;
};

const UNIT_WORDS: [RegExp, string][] = [
  [/\bcups?\b/i, '杯'],
  [/\b(tbsp|tablespoons?)\b/i, '汤匙'],
  [/\b(tsp|teaspoons?)\b/i, '茶匙'],
  [/\bslices?\b/i, '片'],
  [/\bpieces?\b|\bitems?\b|\bunits?\b/i, '个'],
  [/\b(packets?|packages?|pkgs?|sachets?)\b/i, '包'],
  [/\bcans?\b/i, '罐'],
  [/\bbottles?\b/i, '瓶'],
  [/\bjars?\b/i, '罐'],
  [/\bbars?\b/i, '条'],
  [/\bscoops?\b/i, '勺'],
  [/\bbowls?\b/i, '碗'],
  [/\bfillets?\b/i, '块'],
  [/\bsandwich(es)?\b/i, '个'],
  [/\b(cupcakes?|muffins?|cookies?|biscuits?|eggs?|rolls?|buns?)\b/i, '个'],
  [/\bleaf|leaves\b/i, '片'],
  [/\b(stalks?|sticks?)\b/i, '根'],
  [/\b(serves?|servings?|portions?|RACC|NLEA)\b/i, '份'],
];

const CJK = /[\u4e00-\u9fff]/;

export function isLiquidFood(food: Pick<Food, 'tags' | 'servingLabel' | 'category'>): boolean {
  if (food.tags.includes('drink') || food.category === 'drink') return true;
  return /ml|毫升|fl\.? ?oz|\bL\b|升/.test(food.servingLabel);
}

function leadingCount(label: string): number {
  const fraction = label.match(/^\s*(\d+)\s*\/\s*(\d+)/);
  if (fraction) return Number(fraction[1]) / Number(fraction[2]);
  const number = label.match(/^\s*(\d+(?:\.\d+)?)/);
  return number ? Number(number[1]) : 1;
}

function chineseUnit(label: string): string | null {
  const text = label.trim();
  if (!text || /quantity not specified/i.test(text)) return null;
  // Pure metric label such as "100 g" / "250ml": treat as one serve.
  if (/^\s*\d+(\.\d+)?\s*(g|ml|克|毫升)\s*$/i.test(text)) return null;
  if (CJK.test(text)) {
    const match = text.match(/^\s*[\d./]*\s*([\u4e00-\u9fff]{1,3})/);
    return match ? match[1] : '份';
  }
  for (const [pattern, unit] of UNIT_WORDS) if (pattern.test(text)) return unit;
  // Imperial weights ("oz", "8 fl oz") are not household units: show one serve + metric.
  return null;
}

function roundMetric(value: number): number {
  if (value >= 100) return Math.round(value / 5) * 5;
  if (value >= 10) return Math.round(value);
  return Math.round(value * 10) / 10;
}

export function describeServing(food: Pick<Food, 'servingLabel' | 'servingGrams' | 'tags' | 'category'>, servings = 1): ServingDisplay {
  const unit = isLiquidFood(food) ? 'ml' : 'g';
  const count = leadingCount(food.servingLabel);
  const cn = chineseUnit(food.servingLabel);
  const qty = Math.round(count * servings * 100) / 100;
  const label = cn ? `${formatQty(qty)} ${cn}` : `${formatQty(servings)} 份`;
  const metric = `${roundMetric(food.servingGrams * servings)} ${unit}`;
  return { label, metric, unit, full: `${label}（${metric}）` };
}

function formatQty(value: number): string {
  if (Math.abs(value - 0.5) < 0.001) return '半';
  if (Number.isInteger(value)) return String(value);
  return String(Math.round(value * 10) / 10);
}
