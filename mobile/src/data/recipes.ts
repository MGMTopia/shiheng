import type { Recipe } from '@/types/nutrition';

const UPDATED = '2026-09-04';
const householdSource = {
  type: 'recipe' as const,
  label: '食衡预设菜谱，油量和份量仍为估算',
  region: 'AU/CN' as const,
  confidence: 'estimate' as const,
  updatedAt: UPDATED,
  dataset: 'recipe-estimate' as const,
};

export const starterRecipes: Recipe[] = [
  {
    id: 'recipe-home-dinner',
    nameZh: '家常晚饭',
    nameEn: 'Home-style dinner',
    items: [
      { foodId: 'tomato-egg', servings: 1, oilLevel: 'normal' },
      { foodId: 'white-rice-cooked', servings: 1 },
      { foodId: 'bok-choy-stir-fry', servings: 1, oilLevel: 'light' },
    ],
    prepMinutes: 20,
    createdAt: `${UPDATED}T00:00:00.000Z`,
    loggedCount: 0,
    source: householdSource,
    kind: 'household',
  },
  {
    id: 'recipe-congee-breakfast',
    nameZh: '粥小菜',
    nameEn: 'Congee breakfast',
    items: [
      { foodId: 'congee-plain', servings: 1 },
      { foodId: 'egg-boiled', servings: 1 },
      { foodId: 'cucumber', servings: 0.5 },
    ],
    prepMinutes: 10,
    createdAt: `${UPDATED}T00:00:00.000Z`,
    loggedCount: 0,
    source: householdSource,
    kind: 'household',
  },
  {
    id: 'recipe-braised-pork-dinner',
    nameZh: '红烧肉晚饭',
    nameEn: 'Red-braised pork dinner',
    items: [
      { foodId: 'red-braised-pork', servings: 1, oilLevel: 'normal' },
      { foodId: 'white-rice-cooked', servings: 1 },
      { foodId: 'garlic-broccoli', servings: 1, oilLevel: 'light' },
    ],
    prepMinutes: 35,
    createdAt: `${UPDATED}T00:00:00.000Z`,
    loggedCount: 0,
    source: householdSource,
    kind: 'household',
  },
  {
    id: 'recipe-mapo-dinner',
    nameZh: '麻婆豆腐晚饭',
    nameEn: 'Mapo tofu dinner',
    items: [
      { foodId: 'mapo-tofu', servings: 1, oilLevel: 'normal' },
      { foodId: 'white-rice-cooked', servings: 1 },
      { foodId: 'bok-choy-stir-fry', servings: 1, oilLevel: 'light' },
    ],
    prepMinutes: 25,
    createdAt: `${UPDATED}T00:00:00.000Z`,
    loggedCount: 0,
    source: householdSource,
    kind: 'household',
  },
  {
    id: 'recipe-dumpling-dinner',
    nameZh: '水饺晚饭',
    nameEn: 'Dumpling dinner',
    items: [
      { foodId: 'dumplings-boiled', servings: 1 },
      { foodId: 'garlic-broccoli', servings: 1, oilLevel: 'light' },
    ],
    prepMinutes: 20,
    createdAt: `${UPDATED}T00:00:00.000Z`,
    loggedCount: 0,
    source: householdSource,
    kind: 'household',
  },
];

export const starterRecipesById = Object.fromEntries(starterRecipes.map((recipe) => [recipe.id, recipe])) as Record<string, Recipe>;

/** Presets and the user's own recipes in one list. A saved copy with a preset's id replaces it; hidden presets are left out. */
export function mergedRecipes(userRecipes: Recipe[] = []): Recipe[] {
  const overrides = new Set(userRecipes.map((recipe) => recipe.id));
  return [...userRecipes, ...starterRecipes.filter((recipe) => !overrides.has(recipe.id))].filter((recipe) => !recipe.hidden);
}

export function findRecipe(id: string, userRecipes: Recipe[] = []): Recipe | undefined {
  return mergedRecipes(userRecipes).find((recipe) => recipe.id === id);
}

export function isPresetRecipe(id: string): boolean {
  return id in starterRecipesById;
}

/** Presets the user removed, which "restore presets" brings back. */
export function hiddenPresetCount(userRecipes: Recipe[] = []): number {
  return userRecipes.filter((recipe) => recipe.hidden && isPresetRecipe(recipe.id)).length;
}

/** Save an edit in place. Editing a preset stores a copy under the preset's id. */
export function upsertRecipe(current: Recipe[], recipe: Recipe): Recipe[] {
  const saved: Recipe = isPresetRecipe(recipe.id) ? { ...recipe, edited: true, hidden: undefined } : recipe;
  return current.some((item) => item.id === recipe.id) ? current.map((item) => (item.id === recipe.id ? saved : item)) : [...current, saved];
}

/** Delete the user's own recipe; a preset is hidden instead so it stays gone. */
export function removeRecipe(current: Recipe[], recipeId: string): Recipe[] {
  const preset = starterRecipesById[recipeId];
  if (!preset) return current.filter((recipe) => recipe.id !== recipeId);
  const existing = current.find((recipe) => recipe.id === recipeId);
  return upsertHidden(current, { ...(existing ?? preset), hidden: true });
}

function upsertHidden(current: Recipe[], recipe: Recipe): Recipe[] {
  return current.some((item) => item.id === recipe.id) ? current.map((item) => (item.id === recipe.id ? recipe : item)) : [...current, recipe];
}

/** Undo edits to one preset, keeping how often it was logged. */
export function resetPresetRecipe(current: Recipe[], recipeId: string): Recipe[] {
  const existing = current.find((recipe) => recipe.id === recipeId);
  const preset = starterRecipesById[recipeId];
  if (!preset || !existing) return current;
  return existing.loggedCount ? current.map((recipe) => (recipe.id === recipeId ? { ...preset, loggedCount: existing.loggedCount } : recipe)) : current.filter((recipe) => recipe.id !== recipeId);
}

/** Bring back every removed preset. */
export function restoreHiddenPresets(current: Recipe[]): Recipe[] {
  return current.flatMap((recipe) => {
    if (!recipe.hidden || !isPresetRecipe(recipe.id)) return [recipe];
    const { hidden: _hidden, ...rest } = recipe;
    return rest.edited || rest.loggedCount ? [rest] : [];
  });
}
