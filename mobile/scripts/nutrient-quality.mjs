/** Shared nutrient screening for OFF import, pack build and catalog checks. Keep in sync with src/domain/nutrient-quality.ts. */

export const SODIUM_MG_MAX = 40000;
export const MACRO_EACH_MAX = 100;
export const MACRO_SUM_MAX = 105;
export const ENERGY_KCAL_MAX = 1000;

function finite(value) {
  return typeof value === 'number' && Number.isFinite(value);
}

export function assessNutrients(input, { packaged = false } = {}) {
  const nutrients = { ...input };
  const issues = [];
  let reject = false;

  const markUnknown = (field, reason) => {
    issues.push({ field, reason, original: finite(nutrients[field]) ? nutrients[field] : null, action: 'unknown' });
    if (field !== 'energyKcal') nutrients[field] = null;
  };

  for (const field of ['energyKcal', 'proteinG', 'carbsG', 'fatG', 'fibreG', 'sodiumMg', 'saturatedFatG', 'sugarG']) {
    const value = nutrients[field];
    if (value == null) continue;
    if (!finite(value) || value < 0) {
      markUnknown(field, 'negative-or-invalid');
      if (field === 'energyKcal') reject = true;
    }
  }

  if (finite(nutrients.energyKcal) && (nutrients.energyKcal <= 0 || nutrients.energyKcal > ENERGY_KCAL_MAX)) {
    issues.push({ field: 'energyKcal', reason: 'energy-out-of-range', original: nutrients.energyKcal, action: 'reject' });
    reject = true;
  }

  for (const field of ['proteinG', 'carbsG', 'fatG', 'fibreG']) {
    const value = nutrients[field];
    if (finite(value) && value > MACRO_EACH_MAX) {
      issues.push({ field, reason: 'macro-over-100g', original: value, action: 'reject' });
      reject = true;
    }
  }

  const { proteinG: protein, carbsG: carbs, fatG: fat } = nutrients;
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

  if (packaged && finite(protein) && finite(carbs) && finite(fat) && finite(nutrients.energyKcal)) {
    const fromMacros = 4 * protein + 4 * carbs + 9 * fat + 2 * (nutrients.fibreG ?? 0);
    if (Math.abs(nutrients.energyKcal - fromMacros) > 25 + 0.25 * Math.max(nutrients.energyKcal, fromMacros)) {
      issues.push({ field: 'energyKcal', reason: 'energy-macro-mismatch', original: nutrients.energyKcal, action: 'reject' });
      reject = true;
    }
  }

  return { nutrients, issues, reject };
}

export function sanitizePackagedNutrients(input) {
  return assessNutrients(input, { packaged: true });
}
