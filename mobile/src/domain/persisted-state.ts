import type {
  CustomFood, FoodCategory, FoodLogEntry, FoodOverlay, FoodSource, MealPrepBatch, MealType, Nutrients, OilLevel, PlaceVisit, PortionMemory, Recipe, UserProfile, WeekPlan, PlanAvoid } from '@/types/nutrition';
import { emptyWeekPlan } from '@/domain/shopping';

export const STORAGE_KEY = '@shiheng/state/v1';
export const DIARY_STORAGE_KEY = '@shiheng/diary/v1';
export const PROFILE_STORAGE_KEY = '@shiheng/profile/v1';
export const PERSONAL_FOODS_STORAGE_KEY = '@shiheng/personal-foods/v1';
export const RECIPES_STORAGE_KEY = '@shiheng/recipes/v1';
export const KITCHEN_STORAGE_KEY = '@shiheng/kitchen/v1';
export const CORRUPT_STORAGE_KEY = '@shiheng/state/corrupt-v1';
export const LAST_BACKUP_KEY = '@shiheng/last-backup-at';
export const CATALOG_DB_NAME_KEY = '@shiheng/catalog-db-name';
export const MIGRATION_COMPLETE_KEY = '@shiheng/migration-complete/v1';
export const STATE_VERSION = 6;
export const SLICE_STORAGE_KEYS = [
  DIARY_STORAGE_KEY,
  PROFILE_STORAGE_KEY,
  PERSONAL_FOODS_STORAGE_KEY,
  RECIPES_STORAGE_KEY,
  KITCHEN_STORAGE_KEY,
] as const;

export const defaultProfile: UserProfile = {
  firstName: '朋友',
  energyUnit: 'kj',
  language: 'zh',
  targets: { energyKcal: 2000, proteinG: 90, fibreG: 30, sodiumMg: 2000, vegetableServes: 5, grainServes: 6, proteinServes: 3 },
};

export type PersistedSnapshot = {
  stateVersion: number;
  entries: FoodLogEntry[];
  profile: UserProfile;
  customFoods: CustomFood[];
  favouriteFoodIds: string[];
  verifiedFoodIds: string[];
  recipes: Recipe[];
  portionMemory: Record<string, PortionMemory>;
  overlays: FoodOverlay[];
  weekPlan: WeekPlan;
  mealPreps: MealPrepBatch[];
  placeVisits: PlaceVisit[];
};

export type RestoreError = 'invalid-json' | 'not-object';
export type RestoreStatus = 'empty' | 'ok' | 'error';

export type SliceName = 'diary' | 'profile' | 'personalFoods' | 'recipes' | 'kitchen';

/** One stored value that could not be parsed. `raw` is kept verbatim so a later recovery can inspect it. */
export type CorruptPart = {
  part: SliceName | 'legacy';
  key: string;
  error: RestoreError;
  raw: string;
};

export type RestoreResult = {
  status: RestoreStatus;
  snapshot: PersistedSnapshot;
  migratedFrom: number | null;
  dropped: { entries: number; customFoods: number; recipes: number; ids: number };
  error?: RestoreError;
  writable: boolean;
  /**
   * Present when some stored values were unreadable. `snapshot` then holds every readable
   * slice, with defaults only where a slice was damaged.
   */
  corrupt?: CorruptPart[];
};

const SLICE_KEY_BY_NAME: Record<SliceName, string> = {
  diary: DIARY_STORAGE_KEY,
  profile: PROFILE_STORAGE_KEY,
  personalFoods: PERSONAL_FOODS_STORAGE_KEY,
  recipes: RECIPES_STORAGE_KEY,
  kitchen: KITCHEN_STORAGE_KEY,
};

type UnknownRecord = Record<string, unknown>;

const MEALS: readonly MealType[] = ['breakfast', 'lunch', 'dinner', 'snack'];
const OIL_LEVELS: readonly OilLevel[] = ['light', 'normal', 'restaurant'];
const FOOD_CATEGORIES: readonly FoodCategory[] = ['staple', 'protein', 'vegetable', 'fruit', 'dairy', 'mixed', 'snack', 'drink', 'condiment'];
const SOURCE_TYPES: readonly FoodSource['type'][] = ['official', 'label', 'recipe', 'demo'];
const SOURCE_REGIONS: readonly FoodSource['region'][] = ['AU', 'CN', 'AU/CN', 'US'];
const SOURCE_CONFIDENCE: readonly FoodSource['confidence'][] = ['high', 'medium', 'estimate'];

export function emptySnapshot(): PersistedSnapshot {
  return {
    stateVersion: STATE_VERSION,
    entries: [],
    profile: defaultProfile,
    customFoods: [],
    favouriteFoodIds: [],
    verifiedFoodIds: [],
    recipes: [],
    portionMemory: {},
    overlays: [],
    weekPlan: emptyWeekPlan(),
    mealPreps: [],
    placeVisits: [],
  };
}

export function serializePersistedState(snapshot: PersistedSnapshot): string {
  return JSON.stringify({
    ...snapshot,
    stateVersion: STATE_VERSION,
  });
}

export type PersistedSlices = {
  diary: string;
  profile: string;
  personalFoods: string;
  recipes: string;
  kitchen: string;
};

export function serializePersistedSlices(snapshot: PersistedSnapshot): PersistedSlices {
  return {
    diary: JSON.stringify({
      stateVersion: STATE_VERSION,
      entries: snapshot.entries,
      portionMemory: snapshot.portionMemory,
    }),
    profile: JSON.stringify({
      stateVersion: STATE_VERSION,
      profile: snapshot.profile,
    }),
    personalFoods: JSON.stringify({
      stateVersion: STATE_VERSION,
      customFoods: snapshot.customFoods,
      favouriteFoodIds: snapshot.favouriteFoodIds,
      verifiedFoodIds: snapshot.verifiedFoodIds,
    }),
    recipes: JSON.stringify({
      stateVersion: STATE_VERSION,
      recipes: snapshot.recipes,
    }),
    kitchen: JSON.stringify({
      stateVersion: STATE_VERSION,
      overlays: snapshot.overlays,
      weekPlan: snapshot.weekPlan,
      mealPreps: snapshot.mealPreps,
      placeVisits: snapshot.placeVisits,
    }),
  };
}

export function parseSplitPersistedState(parts: {
  legacy?: string | null;
  diary?: string | null;
  profile?: string | null;
  personalFoods?: string | null;
  recipes?: string | null;
  kitchen?: string | null;
  migrationComplete?: boolean;
}): RestoreResult {
  const hasSlices = Boolean(parts.diary || parts.profile || parts.personalFoods || parts.recipes || parts.kitchen);
  const sliceCount = [parts.diary, parts.profile, parts.personalFoods, parts.recipes, parts.kitchen].filter(Boolean).length;
  const legacyInUse = Boolean(parts.legacy) && (!hasSlices || (!parts.migrationComplete && sliceCount < SLICE_STORAGE_KEYS.length));
  const corrupt: CorruptPart[] = [];
  if (legacyInUse) {
    const legacy = parsePersistedState(parts.legacy);
    // Interrupted migrations keep the legacy snapshot until every slice is written and marked complete.
    if (legacy.writable) return legacy;
    corrupt.push({ part: 'legacy', key: STORAGE_KEY, error: legacy.error ?? 'invalid-json', raw: parts.legacy as string });
    // A damaged legacy value must not hide slices that were already migrated from it.
    if (!hasSlices) return { ...legacy, corrupt };
  }
  if (!hasSlices) return parsePersistedState(parts.legacy);

  const readSlice = (name: SliceName): RestoreResult | null => {
    const raw = parts[name];
    if (!raw) return null;
    const slice = parsePersistedState(raw);
    if (slice.writable) return slice;
    corrupt.push({ part: name, key: SLICE_KEY_BY_NAME[name], error: slice.error ?? 'invalid-json', raw });
    return null;
  };
  const diary = readSlice('diary');
  const profile = readSlice('profile');
  const personal = readSlice('personalFoods');
  const recipes = readSlice('recipes');
  const kitchen = readSlice('kitchen');

  const snapshot = emptySnapshot();
  const dropped = emptyDropped();
  const addDropped = (slice: RestoreResult | null) => {
    if (!slice || slice.status === 'empty') return;
    dropped.entries += slice.dropped.entries;
    dropped.customFoods += slice.dropped.customFoods;
    dropped.recipes += slice.dropped.recipes;
    dropped.ids += slice.dropped.ids;
  };
  if (diary) {
    snapshot.entries = diary.snapshot.entries;
    snapshot.portionMemory = diary.snapshot.portionMemory;
    addDropped(diary);
  }
  if (profile) {
    snapshot.profile = profile.snapshot.profile;
    addDropped(profile);
  }
  if (personal) {
    snapshot.customFoods = personal.snapshot.customFoods;
    snapshot.favouriteFoodIds = personal.snapshot.favouriteFoodIds;
    snapshot.verifiedFoodIds = personal.snapshot.verifiedFoodIds;
    addDropped(personal);
  }
  if (recipes) {
    snapshot.recipes = recipes.snapshot.recipes;
    addDropped(recipes);
  }
  if (kitchen) {
    snapshot.overlays = kitchen.snapshot.overlays;
    snapshot.weekPlan = kitchen.snapshot.weekPlan;
    snapshot.mealPreps = kitchen.snapshot.mealPreps;
    snapshot.placeVisits = kitchen.snapshot.placeVisits;
    addDropped(kitchen);
  }

  if (corrupt.length) {
    // Auto-save stays paused until the user retries or explicitly resets only the damaged parts.
    return {
      status: 'error',
      snapshot,
      migratedFrom: STATE_VERSION,
      dropped,
      error: corrupt[0].error,
      writable: false,
      corrupt,
    };
  }

  return {
    status: 'ok',
    snapshot,
    migratedFrom: STATE_VERSION,
    dropped,
    writable: true,
  };
}

export type CorruptArchiveRecord = {
  savedAt: string | null;
  parts: { part: CorruptPart['part'] | 'previous'; key: string | null; error: RestoreError | null; raw: string }[];
};

export type CorruptArchive = { version: 2; records: CorruptArchiveRecord[] };

/**
 * Adds the damaged values to the archive kept under CORRUPT_STORAGE_KEY without losing earlier
 * records. Pre-2 archives were a single raw string; they are kept as a "previous" part.
 */
export function appendCorruptArchive(existing: string | null | undefined, parts: CorruptPart[], savedAt: string): string {
  const records: CorruptArchiveRecord[] = [];
  if (existing) {
    let parsed: unknown = null;
    try { parsed = JSON.parse(existing); } catch { parsed = null; }
    const archive = parsed as Partial<CorruptArchive> | null;
    if (archive && archive.version === 2 && Array.isArray(archive.records)) {
      records.push(...archive.records);
    } else {
      records.push({ savedAt: null, parts: [{ part: 'previous', key: null, error: null, raw: existing }] });
    }
  }
  records.push({
    savedAt,
    parts: parts.map(({ part, key, error, raw }) => ({ part, key, error, raw })),
  });
  return JSON.stringify({ version: 2, records } satisfies CorruptArchive);
}

/**
 * What "start a blank record" does after a failed load: keep every readable slice, reset only the
 * damaged ones, and archive their raw values first. Returns null when nothing is damaged.
 */
export function planFreshStart(restored: RestoreResult, existingArchive: string | null | undefined, savedAt: string): {
  snapshot: PersistedSnapshot;
  archive: string;
} | null {
  if (!restored.corrupt?.length) return null;
  return {
    snapshot: restored.snapshot,
    archive: appendCorruptArchive(existingArchive, restored.corrupt, savedAt),
  };
}

export function parsePersistedState(raw: string | null | undefined): RestoreResult {
  if (raw == null || raw === '') {
    return { status: 'empty', snapshot: emptySnapshot(), migratedFrom: null, dropped: emptyDropped(), writable: true };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return { status: 'error', snapshot: emptySnapshot(), migratedFrom: null, dropped: emptyDropped(), error: 'invalid-json', writable: false };
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return { status: 'error', snapshot: emptySnapshot(), migratedFrom: null, dropped: emptyDropped(), error: 'not-object', writable: false };
  }

  const payload = parsed as UnknownRecord;
  const migratedFrom = typeof payload.stateVersion === 'number' && Number.isFinite(payload.stateVersion)
    ? payload.stateVersion
    : 0;
  return normalizePayload(migratePayload(payload, migratedFrom), migratedFrom);
}

function migratePayload(payload: UnknownRecord, version: number): UnknownRecord {
  const next: UnknownRecord = { ...payload };

  if (version < 1) {
    next.entries = Array.isArray(next.entries) ? next.entries : [];
  }
  if (version < 2) {
    next.profile = next.profile && typeof next.profile === 'object' ? next.profile : {};
  }
  if (version < 3) {
    next.customFoods = Array.isArray(next.customFoods) ? next.customFoods : [];
    next.favouriteFoodIds = Array.isArray(next.favouriteFoodIds) ? next.favouriteFoodIds : [];
  }
  if (version < 4) {
    next.verifiedFoodIds = Array.isArray(next.verifiedFoodIds) ? next.verifiedFoodIds : [];
    next.recipes = Array.isArray(next.recipes) ? next.recipes : [];
    if (next.profile && typeof next.profile === 'object' && !Array.isArray(next.profile)) {
      const profile = next.profile as UnknownRecord;
      if (profile.energyUnit !== 'kcal') profile.energyUnit = 'kj';
    }
  }
  if (version < 5) {
    next.portionMemory = next.portionMemory && typeof next.portionMemory === 'object' && !Array.isArray(next.portionMemory)
      ? next.portionMemory
      : {};
    next.customFoods = Array.isArray(next.customFoods) ? next.customFoods.map(normalizeCustomFood) : [];
  }
  if (version < 6) {
    next.overlays = Array.isArray(next.overlays) ? next.overlays : [];
    next.weekPlan = next.weekPlan && typeof next.weekPlan === 'object' ? next.weekPlan : emptyWeekPlan();
    next.mealPreps = Array.isArray(next.mealPreps) ? next.mealPreps : [];
    if (next.profile && typeof next.profile === 'object' && !Array.isArray(next.profile)) {
      const profile = next.profile as UnknownRecord;
      if (profile.language !== 'en') profile.language = 'zh';
    }
  }

  return next;
}

function normalizePayload(payload: UnknownRecord, migratedFrom: number): RestoreResult {
  const dropped = emptyDropped();
  // A damaged snapshot is dropped on its own; the entry stays and is counted again from current data.
  const entries = filterItems(payload.entries, isFoodLogEntry, () => { dropped.entries += 1; }).map(withValidSnapshot);
  const customFoods = filterItems(payload.customFoods, isCustomFood, () => { dropped.customFoods += 1; });
  const recipes = filterItems(payload.recipes, isRecipe, () => { dropped.recipes += 1; });
  const favouriteFoodIds = filterIds(payload.favouriteFoodIds, () => { dropped.ids += 1; });
  const verifiedFoodIds = filterIds(payload.verifiedFoodIds, () => { dropped.ids += 1; });

  return {
    status: 'ok',
    snapshot: {
      stateVersion: STATE_VERSION,
      entries,
      profile: migrateProfile(payload.profile),
      customFoods,
      favouriteFoodIds,
      verifiedFoodIds,
      recipes,
      portionMemory: migratePortionMemory(payload.portionMemory, () => { dropped.ids += 1; }),
      overlays: migrateOverlays(payload.overlays, () => { dropped.ids += 1; }),
      weekPlan: migrateWeekPlan(payload.weekPlan),
      mealPreps: migrateMealPreps(payload.mealPreps, () => { dropped.ids += 1; }),
      placeVisits: migratePlaceVisits(payload.placeVisits),
    },
    migratedFrom: migratedFrom === STATE_VERSION ? STATE_VERSION : migratedFrom,
    dropped,
    writable: true,
  };
}

export function migrateProfile(profile: unknown): UserProfile {
  const input = profile && typeof profile === 'object' && !Array.isArray(profile)
    ? profile as { firstName?: unknown; energyUnit?: unknown; language?: unknown; targets?: Record<string, unknown> }
    : {};
  const targets = input.targets && typeof input.targets === 'object' ? input.targets : {};
  return {
    firstName: typeof input.firstName === 'string' && input.firstName.trim() ? input.firstName.trim() : defaultProfile.firstName,
    energyUnit: input.energyUnit === 'kcal' ? 'kcal' : 'kj',
    language: input.language === 'en' ? 'en' : 'zh',
    targets: {
      energyKcal: finitePositive(targets.energyKcal, defaultProfile.targets.energyKcal),
      proteinG: finitePositive(targets.proteinG, defaultProfile.targets.proteinG),
      fibreG: finitePositive(targets.fibreG, defaultProfile.targets.fibreG),
      sodiumMg: finitePositive(targets.sodiumMg, defaultProfile.targets.sodiumMg),
      vegetableServes: finitePositive(targets.vegetableServes, defaultProfile.targets.vegetableServes),
      grainServes: finitePositive(targets.grainServes, defaultProfile.targets.grainServes),
      proteinServes: finitePositive(targets.proteinServes, defaultProfile.targets.proteinServes),
    },
  };
}

export function createSerialWriter(write: (value: string) => Promise<void>) {
  let chain = Promise.resolve();
  let pending: string | null = null;
  let scheduled = false;

  const flush = async () => {
    scheduled = false;
    while (pending != null) {
      const value = pending;
      pending = null;
      await write(value);
    }
  };

  return {
    enqueue(value: string): Promise<void> {
      pending = value;
      if (!scheduled) {
        scheduled = true;
        chain = chain.then(flush, flush);
      }
      return chain;
    },
  };
}

export function createSliceWriteStatus() {
  const failed = new Set<string>();
  return {
    markSuccess(key: string) {
      failed.delete(key);
    },
    markFailure(key: string) {
      failed.add(key);
    },
    hasFailure() {
      return failed.size > 0;
    },
    failedKeys() {
      return [...failed];
    },
  };
}

export function createKeyedSerialWriter(write: (key: string, value: string) => Promise<void>) {
  let chain = Promise.resolve();
  const pending = new Map<string, string>();
  let scheduled = false;

  const flush = async () => {
    scheduled = false;
    while (pending.size) {
      const batch = [...pending.entries()];
      pending.clear();
      for (const [key, value] of batch) {
        await write(key, value);
      }
    }
  };

  return {
    enqueue(key: string, value: string): Promise<void> {
      pending.set(key, value);
      if (!scheduled) {
        scheduled = true;
        chain = chain.then(flush, flush);
      }
      return chain;
    },
  };
}

function emptyDropped() {
  return { entries: 0, customFoods: 0, recipes: 0, ids: 0 };
}

function filterItems<T>(value: unknown, guard: (item: unknown) => item is T, onDrop: () => void): T[] {
  if (!Array.isArray(value)) return [];
  const kept: T[] = [];
  for (const item of value) {
    if (guard(item)) kept.push(item);
    else onDrop();
  }
  return kept;
}

function filterIds(value: unknown, onDrop: () => void): string[] {
  if (!Array.isArray(value)) return [];
  const kept: string[] = [];
  for (const item of value) {
    if (typeof item === 'string' && item.trim()) kept.push(item);
    else onDrop();
  }
  return kept;
}

function isFoodLogEntry(value: unknown): value is FoodLogEntry {
  if (!value || typeof value !== 'object') return false;
  const entry = value as UnknownRecord;
  return typeof entry.id === 'string' && entry.id.length > 0
    && typeof entry.foodId === 'string' && entry.foodId.length > 0
    && finitePositive(entry.servings, 0) > 0
    && isMeal(entry.meal)
    && typeof entry.recordedAt === 'string'
    && (entry.oilLevel == null || isOilLevel(entry.oilLevel))
    && (entry.sharedWith == null || finitePositive(entry.sharedWith, 0) > 0)
    && (entry.portionShare == null || (typeof entry.portionShare === 'number' && Number.isFinite(entry.portionShare) && entry.portionShare > 0 && entry.portionShare <= 1))
    && (entry.mealGroupId == null || typeof entry.mealGroupId === 'string')
    && (entry.recipeId == null || typeof entry.recipeId === 'string');
}

function isCustomFood(value: unknown): value is CustomFood {
  if (!value || typeof value !== 'object') return false;
  const food = value as UnknownRecord;
  const nutrients = food.nutrientsPer100g;
  const source = food.source;
  return food.custom === true
    && typeof food.id === 'string' && food.id.length > 0
    && typeof food.nameZh === 'string' && food.nameZh.trim().length > 0
    && typeof food.servingLabel === 'string' && food.servingLabel.trim().length > 0
    && finitePositive(food.servingGrams, 0) > 0
    && typeof food.category === 'string' && (FOOD_CATEGORIES as readonly string[]).includes(food.category)
    && Array.isArray(food.tags)
    && food.tags.every((tag) => typeof tag === 'string')
    && !!nutrients && typeof nutrients === 'object' && isNutrients(nutrients)
    && !!source && typeof source === 'object' && isFoodSource(source)
    && typeof food.createdAt === 'string'
    && (food.barcode == null || (typeof food.barcode === 'string' && food.barcode.trim().length > 0))
    && (food.brand == null || typeof food.brand === 'string');
}

function withValidSnapshot(entry: FoodLogEntry): FoodLogEntry {
  if (entry.snapshot == null || isEntrySnapshot(entry.snapshot)) return entry;
  const { snapshot: _invalid, ...rest } = entry;
  return rest;
}

function isEntrySnapshot(value: unknown): boolean {
  if (!value || typeof value !== 'object') return false;
  const snapshot = value as UnknownRecord;
  const groups = snapshot.groups as UnknownRecord | undefined;
  return isNutrients(snapshot.nutrients)
    && !!groups && typeof groups === 'object'
    && (['vegetableServes', 'grainServes', 'proteinServes', 'fruitServes'] as const).every((key) => typeof groups[key] === 'number' && Number.isFinite(groups[key]) && (groups[key] as number) >= 0)
    && typeof snapshot.nameZh === 'string' && typeof snapshot.nameEn === 'string'
    && typeof snapshot.category === 'string' && (FOOD_CATEGORIES as readonly string[]).includes(snapshot.category)
    && (snapshot.dataset == null || typeof snapshot.dataset === 'string')
    && typeof snapshot.takenAt === 'string';
}

function isNutrients(value: unknown): value is Nutrients {
  if (!value || typeof value !== 'object') return false;
  const nutrients = value as UnknownRecord;
  if (!Number.isFinite(nutrients.energyKcal) || (nutrients.energyKcal as number) < 0) return false;
  const optional: (keyof Nutrients)[] = ['proteinG', 'carbsG', 'fatG', 'fibreG', 'sodiumMg', 'saturatedFatG', 'sugarG'];
  return optional.every((key) => nutrients[key] == null || (typeof nutrients[key] === 'number' && Number.isFinite(nutrients[key]) && (nutrients[key] as number) >= 0));
}

function isFoodSource(value: unknown): value is FoodSource {
  if (!value || typeof value !== 'object') return false;
  const source = value as UnknownRecord;
  return typeof source.type === 'string' && (SOURCE_TYPES as readonly string[]).includes(source.type)
    && typeof source.label === 'string' && source.label.trim().length > 0
    && typeof source.region === 'string' && (SOURCE_REGIONS as readonly string[]).includes(source.region)
    && typeof source.confidence === 'string' && (SOURCE_CONFIDENCE as readonly string[]).includes(source.confidence)
    && typeof source.updatedAt === 'string';
}

function isRecipe(value: unknown): value is Recipe {
  if (!value || typeof value !== 'object') return false;
  const recipe = value as UnknownRecord;
  return typeof recipe.id === 'string' && recipe.id.length > 0
    && typeof recipe.nameZh === 'string' && recipe.nameZh.trim().length > 0
    && Array.isArray(recipe.items)
    && recipe.items.every((item) => {
      if (!item || typeof item !== 'object') return false;
      const row = item as UnknownRecord;
      return typeof row.foodId === 'string' && row.foodId.length > 0 && finitePositive(row.servings, 0) > 0;
    })
    && recipe.kind === 'household'
    && (recipe.defaultSharedWith == null || finitePositive(recipe.defaultSharedWith, 0) > 0)
    && (recipe.defaultPortionShare == null || (typeof recipe.defaultPortionShare === 'number' && Number.isFinite(recipe.defaultPortionShare) && recipe.defaultPortionShare > 0 && recipe.defaultPortionShare <= 1));
}

function isMeal(value: unknown): value is MealType {
  return typeof value === 'string' && (MEALS as readonly string[]).includes(value);
}

function isOilLevel(value: unknown): value is OilLevel {
  return typeof value === 'string' && (OIL_LEVELS as readonly string[]).includes(value);
}

function finitePositive(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : fallback;
}

function migratePortionMemory(value: unknown, onDrop: () => void): Record<string, PortionMemory> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return {};
  const result: Record<string, PortionMemory> = {};
  for (const [foodId, item] of Object.entries(value as Record<string, unknown>)) {
    if (!foodId.trim() || !item || typeof item !== 'object') {
      onDrop();
      continue;
    }
    const row = item as UnknownRecord;
    if (!finitePositive(row.servings, 0) || !isMeal(row.meal)) {
      onDrop();
      continue;
    }
    result[foodId] = {
      servings: row.servings as number,
      meal: row.meal,
      oilLevel: isOilLevel(row.oilLevel) ? row.oilLevel : undefined,
      sharedWith: finitePositive(row.sharedWith, 0) || undefined,
      portionShare: typeof row.portionShare === 'number' && Number.isFinite(row.portionShare) && row.portionShare > 0 && row.portionShare <= 1
        ? row.portionShare
        : undefined,
    };
  }
  return result;
}

function normalizeCustomFood(item: unknown): unknown {
  if (!item || typeof item !== 'object') return item;
  const food = item as UnknownRecord;
  return {
    ...food,
    custom: true,
    nameEn: typeof food.nameEn === 'string' ? food.nameEn : '',
    aliases: Array.isArray(food.aliases) ? food.aliases.filter((alias) => typeof alias === 'string') : [],
    category: typeof food.category === 'string' && (FOOD_CATEGORIES as readonly string[]).includes(food.category) ? food.category : 'mixed',
    tags: Array.isArray(food.tags) && food.tags.length ? food.tags.filter((tag) => typeof tag === 'string') : ['custom'],
    createdAt: typeof food.createdAt === 'string' && food.createdAt ? food.createdAt : '2026-01-01T00:00:00.000Z',
    source: isFoodSource(food.source) ? food.source : {
      type: 'label',
      label: '用户根据包装或配方录入，尚未独立核验',
      region: 'AU/CN',
      confidence: 'estimate',
      updatedAt: '2026-01-01',
      dataset: 'user-entry',
    },
  };
}

function migrateOverlays(value: unknown, onDrop: () => void): FoodOverlay[] {
  if (!Array.isArray(value)) return [];
  const result: FoodOverlay[] = [];
  for (const item of value) {
    if (!item || typeof item !== 'object') { onDrop(); continue; }
    const row = item as UnknownRecord;
    if (typeof row.foodId !== 'string' || !row.foodId.trim()) { onDrop(); continue; }
    result.push({
      foodId: row.foodId,
      nameZh: typeof row.nameZh === 'string' ? row.nameZh : undefined,
      nameEn: typeof row.nameEn === 'string' ? row.nameEn : undefined,
      servingLabel: typeof row.servingLabel === 'string' ? row.servingLabel : undefined,
      servingGrams: finitePositive(row.servingGrams, 0) || undefined,
      nutrientsPer100g: row.nutrientsPer100g && typeof row.nutrientsPer100g === 'object' ? row.nutrientsPer100g as FoodOverlay['nutrientsPer100g'] : undefined,
      note: typeof row.note === 'string' ? row.note : undefined,
      updatedAt: typeof row.updatedAt === 'string' ? row.updatedAt : new Date().toISOString(),
    });
  }
  return result;
}

function migrateWeekPlan(value: unknown): WeekPlan {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return emptyWeekPlan();
  const slots = Array.isArray((value as UnknownRecord).slots) ? (value as { slots: unknown[] }).slots : [];
  return {
    slots: slots.flatMap((item) => {
      if (!item || typeof item !== 'object') return [];
      const row = item as UnknownRecord;
      const weekday = typeof row.weekday === 'number' && row.weekday >= 0 && row.weekday <= 6 ? row.weekday as WeekPlan['slots'][number]['weekday'] : null;
      if (weekday == null || !isMeal(row.meal) || typeof row.label !== 'string' || !row.label.trim()) return [];
      return [{
        weekday,
        meal: row.meal,
        recipeId: typeof row.recipeId === 'string' ? row.recipeId : undefined,
        foodId: typeof row.foodId === 'string' ? row.foodId : undefined,
        label: row.label.trim(),
      }];
    }),
    ...(typeof (value as UnknownRecord).people === 'number' && (value as { people: number }).people >= 1 && (value as { people: number }).people <= 12 ? { people: Math.round((value as { people: number }).people) } : {}),
    ...(Array.isArray((value as UnknownRecord).avoid) ? { avoid: ((value as { avoid: unknown[] }).avoid).filter((item): item is PlanAvoid => typeof item === 'string' && PLAN_AVOIDS.includes(item as PlanAvoid)) } : {}),
  };
}

const PLAN_AVOIDS: PlanAvoid[] = ['beef', 'pork', 'chicken', 'lamb', 'seafood', 'spicy'];

function migratePlaceVisits(value: unknown): PlaceVisit[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((item) => {
    if (!item || typeof item !== 'object') return [];
    const row = item as UnknownRecord;
    if (typeof row.placeId !== 'string' || typeof row.name !== 'string') return [];
    const foods = Array.isArray(row.foods) ? row.foods.flatMap((food) => {
      const f = food as UnknownRecord;
      return f && typeof f.foodId === 'string' && typeof f.servings === 'number' && f.servings > 0
        ? [{ foodId: f.foodId, servings: f.servings, count: typeof f.count === 'number' && f.count > 0 ? Math.round(f.count) : 1 }] : [];
    }) : [];
    return [{
      placeId: row.placeId,
      name: row.name,
      cuisineId: typeof row.cuisineId === 'string' ? row.cuisineId : undefined,
      chainId: typeof row.chainId === 'string' ? row.chainId : undefined,
      count: typeof row.count === 'number' && row.count > 0 ? Math.round(row.count) : 1,
      lastAt: typeof row.lastAt === 'string' ? row.lastAt : new Date().toISOString(),
      foods,
    }];
  });
}

function migrateMealPreps(value: unknown, onDrop: () => void): MealPrepBatch[] {
  if (!Array.isArray(value)) return [];
  const result: MealPrepBatch[] = [];
  for (const item of value) {
    if (!item || typeof item !== 'object') { onDrop(); continue; }
    const row = item as UnknownRecord;
    if (typeof row.id !== 'string' || typeof row.foodId !== 'string' || typeof row.nameZh !== 'string') { onDrop(); continue; }
    const boxesTotal = finitePositive(row.boxesTotal, 0);
    const boxesLeft = typeof row.boxesLeft === 'number' && Number.isFinite(row.boxesLeft) ? Math.max(0, row.boxesLeft) : boxesTotal;
    if (!boxesTotal) { onDrop(); continue; }
    result.push({
      id: row.id,
      nameZh: row.nameZh,
      foodId: row.foodId,
      boxesTotal,
      boxesLeft,
      createdAt: typeof row.createdAt === 'string' ? row.createdAt : new Date().toISOString(),
    });
  }
  return result;
}
