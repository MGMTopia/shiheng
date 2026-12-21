import type { Nutrients } from '@/types/nutrition';

/** Screening thresholds. Outliers are isolated or marked unknown; they are never scaled by guesswork. */
export const SODIUM_MG_MAX = 40_000;
export const MACRO_EACH_MAX = 100;
export const MACRO_SUM_MAX = 105;
export const ENERGY_KCAL_MAX = 1_000;

export type NutrientIssue = {
  field: keyof Nutrients | 'macros';
  reason: string;
  original: number | null;
  action: 'unknown' | 'reject';
};

export type NutrientAssessment = {
  nutrients: Nutrients;
  issues: NutrientIssue[];
  reject: boolean;
};

function finite(value: number | null | undefined): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

export function assessNutrients(input: Nutrients, options: { packaged?: boolean } = {}): NutrientAssessment {
  const nutrients: Nutrients = { ...input };
  const issues: NutrientIssue[] = [];
  let reject = false;

  const markUnknown = (field: keyof Nutrients, reason: string) => {
    issues.push({ field, reason, original: finite(nutrients[field]) ? nutrients[field] : null, action: 'unknown' });
    if (field !== 'energyKcal') nutrients[field] = null;
  };

  (['energyKcal', 'proteinG', 'carbsG', 'fatG', 'fibreG', 'sodiumMg', 'saturatedFatG', 'sugarG'] as const).forEach((field) => {
    const value = nutrients[field];
    if (value == null) return;
    if (!finite(value) || value < 0) {
      markUnknown(field, 'negative-or-invalid');
      if (field === 'energyKcal') reject = true;
    }
  });

  if (finite(nutrients.energyKcal) && (nutrients.energyKcal <= 0 || nutrients.energyKcal > ENERGY_KCAL_MAX)) {
    issues.push({ field: 'energyKcal', reason: 'energy-out-of-range', original: nutrients.energyKcal, action: 'reject' });
    reject = true;
  }

  (['proteinG', 'carbsG', 'fatG', 'fibreG'] as const).forEach((field) => {
    const value = nutrients[field];
    if (finite(value) && value > MACRO_EACH_MAX) {
      issues.push({ field, reason: 'macro-over-100g', original: value, action: 'reject' });
      reject = true;
    }
  });

  const protein = nutrients.proteinG;
  const carbs = nutrients.carbsG;
  const fat = nutrients.fatG;
  if (finite(protein) && finite(carbs) && finite(fat) && protein + carbs + fat > MACRO_SUM_MAX) {
    issues.push({ field: 'macros', reason: 'macro-sum-over-105g', original: protein + carbs + fat, action: 'reject' });
    reject = true;
  }

  if (finite(nutrients.sodiumMg) && nutrients.sodiumMg > SODIUM_MG_MAX) {
    markUnknown('sodiumMg', 'sodium-over-40000mg');
  }

  if (finite(nutrients.sugarG) && finite(nutrients.carbsG) && nutrients.sugarG > nutrients.carbsG + 0.6) {
    markUnknown('sugarG', 'sugar-exceeds-carbs');
  }

  if (finite(nutrients.saturatedFatG) && finite(nutrients.fatG) && nutrients.saturatedFatG > nutrients.fatG + 0.6) {
    markUnknown('saturatedFatG', 'satfat-exceeds-fat');
  }

  if (options.packaged && finite(protein) && finite(carbs) && finite(fat) && finite(nutrients.energyKcal)) {
    const fromMacros = 4 * protein + 4 * carbs + 9 * fat + 2 * (nutrients.fibreG ?? 0);
    if (Math.abs(nutrients.energyKcal - fromMacros) > 25 + 0.25 * Math.max(nutrients.energyKcal, fromMacros)) {
      issues.push({ field: 'energyKcal', reason: 'energy-macro-mismatch', original: nutrients.energyKcal, action: 'reject' });
      reject = true;
    }
  }

  return { nutrients, issues, reject };
}

export function sanitizePackagedNutrients(input: Nutrients): NutrientAssessment {
  return assessNutrients(input, { packaged: true });
}
