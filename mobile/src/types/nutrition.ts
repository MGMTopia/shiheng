export type MealType = 'breakfast' | 'lunch' | 'dinner' | 'snack';
export type FoodCategory = 'staple' | 'protein' | 'vegetable' | 'fruit' | 'dairy' | 'mixed' | 'snack' | 'drink' | 'condiment';
export type EnergyUnit = 'kj' | 'kcal';
export type OilLevel = 'light' | 'normal' | 'restaurant';

/** `null` means the source did not provide this nutrient. Do not display null as 0. */
export type NutrientValue = number | null;

export type Nutrients = {
  energyKcal: number;
  proteinG: NutrientValue;
  carbsG: NutrientValue;
  fatG: NutrientValue;
  fibreG: NutrientValue;
  sodiumMg: NutrientValue;
  saturatedFatG: NutrientValue;
  sugarG: NutrientValue;
};

export type PortionMemory = {
  servings: number;
  meal: MealType;
  oilLevel?: OilLevel;
  sharedWith?: number;
  portionShare?: number;
};

export type CatalogStatus = 'unseen' | 'logged' | 'verified';
export type FoodSourceDataset = 'seed-pending-afcd' | 'recipe-estimate' | 'user-entry' | 'open-food-facts' | 'fsanz-afcd' | 'fsanz-ausnut' | 'usda-fdc' | 'ai-estimate' | 'chain-official';
export type Supermarket = 'woolworths' | 'coles';

export type FoodSource = {
  type: 'official' | 'label' | 'recipe' | 'demo'; label: string; region: 'AU' | 'CN' | 'AU/CN' | 'US';
  confidence: 'high' | 'medium' | 'estimate'; updatedAt: string;
  dataset?: FoodSourceDataset; externalId?: string;
  /** Where a published table lives, for chain menus. */
  url?: string;
};

export type OverseasReference = {
  dataset: 'usda-fdc'; nameEn: string; externalId: string; label: string; nutrientsPer100g: Nutrients;
};

/** One ingredient in a mixed-dish composition. Resolved against the catalog at estimate time. */
export type DishIngredient = {
  foodId: string;
  grams: number;
  /** What a cook calls it (鸡蛋), when the catalog name says more than needed (鸡蛋（生）). */
  label?: string;
};

/** Home-style mixed dish: ingredients, oil (as an ingredient), and cooked yield. Not a multi-dish 套餐. */
export type DishComposition = {
  ingredients: DishIngredient[];
  yieldGrams: number;
  note?: string;
};

export type CatalogSourceFilter = 'common' | 'all' | 'logged' | 'supermarket' | 'official' | 'overseas';

export type AlternateSource = {
  foodId: string;
  nameZh: string;
  nameEn: string;
  source: FoodSource;
  servingLabel: string;
  servingGrams: number;
  nutrientsPer100g: Nutrients;
  brand?: string;
  barcode?: string;
  stores?: Supermarket[];
};

export type Food = {
  id: string; nameZh: string; nameEn: string; aliases: string[]; category: FoodCategory;
  servingLabel: string; servingGrams: number; nutrientsPer100g: Nutrients; source: FoodSource; tags: string[];
  barcode?: string; brand?: string; stores?: Supermarket[]; overseasReference?: OverseasReference;
  composition?: DishComposition;
  alternateSources?: AlternateSource[];
  /** Saved pack shot URL from the computer-side map. Not fetched from Open Food Facts at runtime. */
  imageUrl?: string;
};

/** A single catalog item the user typed in. Not a multi-dish recipe. */
export type CustomFoodDraft = Omit<Food, 'id' | 'source'>;
export type CustomFood = Food & { custom: true; createdAt: string };

/**
 * What one diary entry counted when it was logged: final amounts after servings, oil and the
 * person's share. Later catalog updates, personal corrections, a removed pack or a deleted custom
 * food do not change it; the person can choose to apply newer values from the food's page.
 */
export type EntrySnapshot = {
  nutrients: Nutrients;
  groups: FoodGroupTotals;
  nameZh: string;
  nameEn: string;
  category: FoodCategory;
  dataset?: FoodSourceDataset;
  takenAt: string;
};

export type FoodLogEntry = {
  id: string;
  foodId: string;
  servings: number;
  meal: MealType;
  recordedAt: string;
  oilLevel?: OilLevel;
  sharedWith?: number;
  portionShare?: number;
  mealGroupId?: string;
  recipeId?: string;
  /** Missing on entries from older versions until the app fills it in. */
  snapshot?: EntrySnapshot;
};

export type RecipeItem = {
  foodId: string;
  servings: number;
  oilLevel?: OilLevel;
};

/** Persistent meal template. Distinct from CustomFood: a recipe points at foods, it is not itself a Food. */
export type Recipe = {
  id: string;
  nameZh: string;
  nameEn: string;
  items: RecipeItem[];
  prepMinutes?: number;
  createdAt: string;
  loggedCount: number;
  source: FoodSource;
  kind: 'household';
  defaultSharedWith?: number;
  defaultPortionShare?: number;
  /** Cooking steps (AI-drafted or pasted recipes). */
  steps?: string[];
  /** Whole-dish ingredient list as text, e.g. "鸡蛋 120g". */
  ingredientLines?: string[];
  /** How many people the whole dish feeds. */
  serves?: number;
  tags?: string[];
  /** A preset the user removed from their list; kept so it does not come back. */
  hidden?: boolean;
  /** A preset the user edited; "restore" drops this copy. */
  edited?: boolean;
};

export type NutritionTargets = {
  energyKcal: number;
  proteinG: number;
  fibreG: number;
  sodiumMg: number;
  vegetableServes: number;
  grainServes: number;
  proteinServes: number;
};

export type AppLanguage = 'zh' | 'en';

export type UserProfile = {
  firstName: string;
  targets: NutritionTargets;
  energyUnit: EnergyUnit;
  language: AppLanguage;
};

/** User correction of a catalog food. Official values stay in the catalog and can be restored. */
export type FoodOverlay = {
  foodId: string;
  nameZh?: string;
  nameEn?: string;
  servingLabel?: string;
  servingGrams?: number;
  nutrientsPer100g?: Partial<Nutrients>;
  note?: string;
  updatedAt: string;
};

export type Weekday = 0 | 1 | 2 | 3 | 4 | 5 | 6;

export type MealPlanSlot = {
  weekday: Weekday;
  meal: MealType;
  recipeId?: string;
  foodId?: string;
  label: string;
};

export type PlanAvoid = 'beef' | 'pork' | 'chicken' | 'lamb' | 'seafood' | 'spicy';

export type WeekPlan = {
  slots: MealPlanSlot[];
  /** How many people the shopping list cooks for. */
  people?: number;
  /** Things this household does not eat; auto-fill skips them. */
  avoid?: PlanAvoid[];
};

/** A restaurant the user logged food at, keyed by its OpenStreetMap id. No coordinates are kept. */
export type PlaceVisit = {
  placeId: string;
  name: string;
  cuisineId?: string;
  chainId?: string;
  count: number;
  lastAt: string;
  foods: { foodId: string; servings: number; count: number }[];
};

export type MealPrepBatch = {
  id: string;
  nameZh: string;
  foodId: string;
  boxesTotal: number;
  boxesLeft: number;
  createdAt: string;
};

export type FoodGroupTotals = {
  vegetableServes: number;
  grainServes: number;
  proteinServes: number;
  fruitServes: number;
};

export type MealCard = {
  id: string;
  meal: MealType;
  recordedAt: string;
  entries: FoodLogEntry[];
  recipeId?: string;
};
