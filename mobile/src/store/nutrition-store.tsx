import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, PropsWithChildren, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type { CustomFood, CustomFoodDraft, EntrySnapshot, FoodLogEntry, FoodOverlay, FoodSource, MealPrepBatch, MealPlanSlot, MealType, OilLevel, PlaceVisit, PortionMemory, Recipe, UserProfile, WeekPlan } from '@/types/nutrition';
import { emptyWeekPlan, upsertPlanSlot } from '@/domain/shopping';
import { recordVisit } from '@/domain/places';
import { findRecipe, removeRecipe, resetPresetRecipe as resetPreset, restoreHiddenPresets as restoreHidden, upsertRecipe } from '@/data/recipes';
import { dateKeyToRecordedAt, entryAmountChanged, entryPortionShare, localDateKey } from '@/domain/nutrition';
import {
  CORRUPT_STORAGE_KEY,
  DIARY_STORAGE_KEY,
  LAST_BACKUP_KEY,
  KITCHEN_STORAGE_KEY,
  MIGRATION_COMPLETE_KEY,
  PERSONAL_FOODS_STORAGE_KEY,
  PROFILE_STORAGE_KEY,
  RECIPES_STORAGE_KEY,
  SLICE_STORAGE_KEYS,
  STORAGE_KEY,
  createKeyedSerialWriter,
  createSliceWriteStatus,
  defaultProfile,
  emptySnapshot,
  parseSplitPersistedState,
  planFreshStart,
  serializePersistedSlices,
  type PersistedSnapshot,
  type RestoreError,
} from '@/domain/persisted-state';
import { defaultFirstName, deviceAppLanguage, rememberAppLanguage } from '@/i18n/locale';
import { clearAiSettings } from '@/services/ai-settings';
import { setStoredItem } from '@/services/device-storage';
import { confirmTap } from '@/services/haptics';
import { clearLocalMetrics, incrementLocalMetric } from '@/services/local-metrics';

export { defaultProfile };

const UNDO_MS = 8000;

export type AddEntryInput = {
  foodId: string;
  servings: number;
  meal: MealType;
  oilLevel?: OilLevel;
  sharedWith?: number;
  portionShare?: number;
  mealGroupId?: string;
  recipeId?: string;
  recordedAt?: string;
  dateKey?: string;
};

export type EntryPatch = Partial<Pick<FoodLogEntry, 'foodId' | 'servings' | 'meal' | 'recordedAt' | 'oilLevel' | 'sharedWith' | 'portionShare'>>;

export type LoadState = 'loading' | 'ready' | 'failed';

export type SessionStore = {
  hydrated: boolean;
  loadState: LoadState;
  loadError: RestoreError | 'read-failed' | null;
  lastBackupAt: string | null;
  writeError: boolean;
  replaceSnapshot: (snapshot: PersistedSnapshot) => void;
  currentSnapshot: () => PersistedSnapshot;
  markBackupSaved: (exportedAt: string) => void;
  startFreshAfterFailure: () => Promise<void>;
  retryLoad: () => void;
  retryPersist: () => void;
  /** Resolves false when any stored item could not be deleted, so the UI can tell the user. */
  clearAllPersonalData: () => Promise<boolean>;
};

export type DiaryStore = {
  entries: FoodLogEntry[];
  portionMemory: Record<string, PortionMemory>;
  undoLabel: string | null;
  addEntry: (input: AddEntryInput) => string;
  updateEntry: (id: string, patch: EntryPatch) => void;
  deleteEntry: (id: string) => void;
  undoDelete: () => void;
  copyEntry: (id: string, dateKey?: string) => void;
  copyMeal: (meal: MealType, fromDateKey?: string, toDateKey?: string) => string[];
  clearEntries: () => void;
  /** Saves what entries counted. A null value removes the snapshot so it is taken again from current data. */
  setEntrySnapshots: (updates: Record<string, EntrySnapshot | null>) => void;
};

export type ProfileStore = {
  profile: UserProfile;
  updateProfile: (profile: UserProfile) => void;
};

export type PersonalFoodsStore = {
  customFoods: CustomFood[];
  favouriteFoodIds: string[];
  verifiedFoodIds: string[];
  createCustomFood: (draft: CustomFoodDraft, source?: FoodSource) => CustomFood;
  toggleFavourite: (foodId: string) => void;
  toggleVerified: (foodId: string) => void;
};

export type RecipesStore = {
  recipes: Recipe[];
  logRecipe: (recipeId: string, meal: MealType, sharedWith?: number, portionShare?: number, dateKey?: string) => void;
  saveRecipeFromMeal: (meal: MealType, dateKey?: string, nameZh?: string) => Recipe | null;
  addRecipe: (recipe: Omit<Recipe, 'id' | 'createdAt' | 'loggedCount' | 'kind'>) => Recipe;
  deleteRecipe: (recipeId: string) => void;
  /** Save changes to an existing recipe (yours or a preset) under the same id. */
  updateRecipe: (recipe: Recipe) => void;
  resetPresetRecipe: (recipeId: string) => void;
  restoreHiddenPresets: () => void;
};

export type KitchenStore = {
  overlays: FoodOverlay[];
  weekPlan: WeekPlan;
  mealPreps: MealPrepBatch[];
  placeVisits: PlaceVisit[];
  recordPlaceVisit: (place: Pick<PlaceVisit, 'placeId' | 'name' | 'cuisineId' | 'chainId'>, foodId: string, servings: number) => void;
  saveOverlay: (overlay: FoodOverlay) => void;
  clearOverlay: (foodId: string) => void;
  setPlanSlot: (slot: MealPlanSlot) => void;
  clearPlanSlot: (weekday: MealPlanSlot['weekday'], meal: MealType) => void;
  setPlanPrefs: (prefs: Pick<WeekPlan, 'people' | 'avoid'>) => void;
  replacePlanSlots: (slots: MealPlanSlot[]) => void;
  addMealPrep: (batch: MealPrepBatch) => void;
  eatMealPrepBox: (id: string) => MealPrepBatch | null;
  deleteMealPrep: (id: string) => void;
};

const SessionContext = createContext<SessionStore | null>(null);
const DiaryContext = createContext<DiaryStore | null>(null);
const ProfileContext = createContext<ProfileStore | null>(null);
const PersonalFoodsContext = createContext<PersonalFoodsStore | null>(null);
const RecipesContext = createContext<RecipesStore | null>(null);
const KitchenContext = createContext<KitchenStore | null>(null);

function newId(prefix = ''): string {
  return `${prefix}${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function recordedAtFor(input: { recordedAt?: string; dateKey?: string }): string {
  if (input.recordedAt) return input.recordedAt;
  if (input.dateKey) return dateKeyToRecordedAt(input.dateKey);
  return new Date().toISOString();
}

// Read failures reject on purpose: an unreadable key must never be treated as empty.
async function readStoredState() {
  const [legacy, diary, profile, personalFoods, recipes, kitchen, backupAt, migrationComplete] = await Promise.all([
    AsyncStorage.getItem(STORAGE_KEY),
    AsyncStorage.getItem(DIARY_STORAGE_KEY),
    AsyncStorage.getItem(PROFILE_STORAGE_KEY),
    AsyncStorage.getItem(PERSONAL_FOODS_STORAGE_KEY),
    AsyncStorage.getItem(RECIPES_STORAGE_KEY),
    AsyncStorage.getItem(KITCHEN_STORAGE_KEY),
    AsyncStorage.getItem(LAST_BACKUP_KEY),
    AsyncStorage.getItem(MIGRATION_COMPLETE_KEY),
  ]);
  const restored = parseSplitPersistedState({
    legacy, diary, profile, personalFoods, recipes, kitchen,
    migrationComplete: migrationComplete === 'done',
  });
  return { restored, backupAt };
}

function withDeviceLanguage(snapshot: PersistedSnapshot): PersistedSnapshot {
  const language = deviceAppLanguage();
  return { ...snapshot, profile: { ...snapshot.profile, language, firstName: defaultFirstName(language) } };
}

function requireStore<T>(value: T | null, name: string): T {
  if (!value) throw new Error(`${name} must be used within NutritionProvider`);
  return value;
}

export function NutritionProvider({ children }: PropsWithChildren) {
  const [entries, setEntries] = useState<FoodLogEntry[]>([]);
  const [profile, setProfile] = useState<UserProfile>(defaultProfile);
  const [customFoods, setCustomFoods] = useState<CustomFood[]>([]);
  const [favouriteFoodIds, setFavouriteFoodIds] = useState<string[]>([]);
  const [verifiedFoodIds, setVerifiedFoodIds] = useState<string[]>([]);
  const [recipes, setRecipes] = useState<Recipe[]>([]);
  const [portionMemory, setPortionMemory] = useState<Record<string, PortionMemory>>({});
  const [overlays, setOverlays] = useState<FoodOverlay[]>([]);
  const [weekPlan, setWeekPlan] = useState<WeekPlan>(emptyWeekPlan());
  const [mealPreps, setMealPreps] = useState<MealPrepBatch[]>([]);
  const [placeVisits, setPlaceVisits] = useState<PlaceVisit[]>([]);
  const [loadState, setLoadState] = useState<LoadState>('loading');
  const [loadError, setLoadError] = useState<RestoreError | 'read-failed' | null>(null);
  const [lastBackupAt, setLastBackupAt] = useState<string | null>(null);
  const [writeError, setWriteError] = useState(false);
  const [undoLabel, setUndoLabel] = useState<string | null>(null);
  const writable = useRef(false);
  const pendingUndo = useRef<FoodLogEntry[] | null>(null);
  const undoTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const writer = useRef(createKeyedSerialWriter((key, value) => setStoredItem(key, value)));
  const writeStatus = useRef(createSliceWriteStatus());
  const snapshotRef = useRef<PersistedSnapshot>(emptySnapshot());
  const legacyCleared = useRef(false);
  const writtenSlices = useRef(new Set<string>());

  const applySnapshot = useCallback((snapshot: PersistedSnapshot) => {
    rememberAppLanguage(snapshot.profile.language);
    setEntries(snapshot.entries);
    setProfile(snapshot.profile);
    setCustomFoods(snapshot.customFoods);
    setFavouriteFoodIds(snapshot.favouriteFoodIds);
    setVerifiedFoodIds(snapshot.verifiedFoodIds);
    setRecipes(snapshot.recipes);
    setPortionMemory(snapshot.portionMemory ?? {});
    setOverlays(snapshot.overlays ?? []);
    setWeekPlan(snapshot.weekPlan ?? emptyWeekPlan());
    setMealPreps(snapshot.mealPreps ?? []);
    setPlaceVisits(snapshot.placeVisits ?? []);
  }, []);

  useEffect(() => {
    snapshotRef.current = {
      ...emptySnapshot(),
      entries,
      profile,
      customFoods,
      favouriteFoodIds,
      verifiedFoodIds,
      recipes,
      portionMemory,
      overlays,
      weekPlan,
      mealPreps,
      placeVisits,
    };
  }, [entries, profile, customFoods, favouriteFoodIds, verifiedFoodIds, recipes, portionMemory, overlays, weekPlan, mealPreps, placeVisits]);

  const markLoadFailed = useCallback((error: RestoreError | 'read-failed') => {
    writable.current = false;
    setLoadError(error);
    setLoadState('failed');
    incrementLocalMetric('storage_recovery').catch(() => undefined);
  }, []);

  const markReady = useCallback((snapshot: PersistedSnapshot) => {
    applySnapshot(snapshot);
    writable.current = true;
    setLoadError(null);
    setLoadState('ready');
  }, [applySnapshot]);

  // Shared by the first load and "retry read", so both treat damaged data the same way.
  const loadFromStorage = useCallback((isActive: () => boolean) => {
    readStoredState().then(({ restored, backupAt }) => {
      if (!isActive()) return;
      if (!restored.writable) {
        markLoadFailed(restored.error ?? 'read-failed');
        return;
      }
      setLastBackupAt(backupAt);
      markReady(restored.status === 'empty' ? withDeviceLanguage(restored.snapshot) : restored.snapshot);
      if (restored.dropped.entries || restored.dropped.customFoods || restored.dropped.recipes) {
        incrementLocalMetric('storage_recovery').catch(() => undefined);
      }
    }).catch(() => {
      if (isActive()) markLoadFailed('read-failed');
    });
  }, [markLoadFailed, markReady]);

  useEffect(() => {
    let active = true;
    loadFromStorage(() => active);
    return () => { active = false; };
  }, [loadFromStorage]);

  const finishMigrationIfReady = useCallback(async () => {
    if (legacyCleared.current) return;
    if (writtenSlices.current.size < SLICE_STORAGE_KEYS.length) return;
    const reads = await Promise.all(SLICE_STORAGE_KEYS.map((key) => AsyncStorage.getItem(key)));
    if (reads.some((value) => !value)) return;
    await AsyncStorage.setItem(MIGRATION_COMPLETE_KEY, 'done');
    await AsyncStorage.removeItem(STORAGE_KEY);
    legacyCleared.current = true;
  }, []);

  const persistSlice = useCallback((key: string, value: string) => {
    if (loadState !== 'ready' || !writable.current) return;
    writer.current.enqueue(key, value).then(async () => {
      writtenSlices.current.add(key);
      writeStatus.current.markSuccess(key);
      setWriteError(writeStatus.current.hasFailure());
      await finishMigrationIfReady();
    }).catch(() => {
      writeStatus.current.markFailure(key);
      setWriteError(true);
      incrementLocalMetric('storage_write_failed').catch(() => undefined);
    });
  }, [finishMigrationIfReady, loadState]);

  useEffect(() => {
    persistSlice(DIARY_STORAGE_KEY, serializePersistedSlices(snapshotRef.current).diary);
  }, [entries, persistSlice, portionMemory]);

  useEffect(() => {
    persistSlice(PROFILE_STORAGE_KEY, serializePersistedSlices(snapshotRef.current).profile);
  }, [persistSlice, profile]);

  useEffect(() => {
    persistSlice(PERSONAL_FOODS_STORAGE_KEY, serializePersistedSlices(snapshotRef.current).personalFoods);
  }, [customFoods, favouriteFoodIds, persistSlice, verifiedFoodIds]);

  useEffect(() => {
    persistSlice(RECIPES_STORAGE_KEY, serializePersistedSlices(snapshotRef.current).recipes);
  }, [persistSlice, recipes]);

  useEffect(() => {
    persistSlice(KITCHEN_STORAGE_KEY, serializePersistedSlices(snapshotRef.current).kitchen);
  }, [mealPreps, overlays, persistSlice, placeVisits, weekPlan]);

  const rememberPortion = (foodId: string, memory: PortionMemory) => {
    setPortionMemory((current) => ({ ...current, [foodId]: memory }));
  };

  const queueUndo = (removed: FoodLogEntry[]) => {
    pendingUndo.current = removed;
    setUndoLabel(removed.length > 1 ? `已删除 ${removed.length} 条，可撤销` : '已删除，可撤销');
    if (undoTimer.current) clearTimeout(undoTimer.current);
    undoTimer.current = setTimeout(() => {
      pendingUndo.current = null;
      setUndoLabel(null);
    }, UNDO_MS);
  };

  const sessionValue = useMemo<SessionStore>(() => ({
    hydrated: loadState !== 'loading',
    loadState,
    loadError,
    lastBackupAt,
    writeError,
    replaceSnapshot: (snapshot) => {
      applySnapshot(snapshot);
      writable.current = true;
      setLoadError(null);
      setLoadState('ready');
    },
    currentSnapshot: () => snapshotRef.current,
    markBackupSaved: (exportedAt) => {
      setLastBackupAt(exportedAt);
      AsyncStorage.setItem(LAST_BACKUP_KEY, exportedAt).catch(() => undefined);
    },
    startFreshAfterFailure: async () => {
      // Read failures throw here: a key we could not read must never be treated as empty and overwritten.
      let state: Awaited<ReturnType<typeof readStoredState>>;
      try {
        state = await readStoredState();
      } catch {
        markLoadFailed('read-failed');
        return;
      }
      const { restored, backupAt } = state;
      if (restored.writable) {
        // The data became readable again (e.g. a transient read error); nothing needs resetting.
        setLastBackupAt(backupAt);
        markReady(restored.status === 'empty' ? withDeviceLanguage(restored.snapshot) : restored.snapshot);
        return;
      }
      try {
        const existingArchive = await AsyncStorage.getItem(CORRUPT_STORAGE_KEY);
        const plan = planFreshStart(restored, existingArchive, new Date().toISOString());
        if (!plan) {
          markLoadFailed(restored.error ?? 'read-failed');
          return;
        }
        // Archive the damaged raw values before any slice can be rewritten.
        await AsyncStorage.setItem(CORRUPT_STORAGE_KEY, plan.archive);
        setLastBackupAt(backupAt);
        // The profile is still the shared default object only when no readable profile was found.
        markReady(plan.snapshot.profile === defaultProfile ? withDeviceLanguage(plan.snapshot) : plan.snapshot);
      } catch {
        markLoadFailed('read-failed');
      }
    },
    retryLoad: () => {
      setLoadState('loading');
      loadFromStorage(() => true);
    },
    retryPersist: () => {
      if (loadState !== 'ready' || !writable.current) return;
      const slices = serializePersistedSlices(snapshotRef.current);
      persistSlice(DIARY_STORAGE_KEY, slices.diary);
      persistSlice(PROFILE_STORAGE_KEY, slices.profile);
      persistSlice(PERSONAL_FOODS_STORAGE_KEY, slices.personalFoods);
      persistSlice(RECIPES_STORAGE_KEY, slices.recipes);
      persistSlice(KITCHEN_STORAGE_KEY, slices.kitchen);
    },
    clearAllPersonalData: async () => {
      applySnapshot(emptySnapshot());
      setLastBackupAt(null);
      // Slices are overwritten with empty values by the persist effects; everything else is removed here.
      // The corrupt archive can hold damaged diary data, so it is part of "clear all" (docs/PRIVACY.md).
      const results = await Promise.allSettled([
        AsyncStorage.removeItem(CORRUPT_STORAGE_KEY),
        AsyncStorage.removeItem(STORAGE_KEY),
        AsyncStorage.removeItem(LAST_BACKUP_KEY),
        AsyncStorage.removeItem('@shiheng/feedback/v1'),
        AsyncStorage.removeItem('shiheng.nearbyPlace'),
        clearLocalMetrics(),
        clearAiSettings(),
      ]);
      return results.every((result) => result.status === 'fulfilled');
    },
  }), [applySnapshot, loadFromStorage, loadState, loadError, lastBackupAt, markLoadFailed, markReady, persistSlice, writeError]);

  const diaryValue = useMemo<DiaryStore>(() => ({
    entries,
    portionMemory,
    undoLabel,
    addEntry: (input) => {
      confirmTap();
      const recordedAt = recordedAtFor(input);
      const id = newId();
      setEntries((current) => [...current, {
        id,
        foodId: input.foodId,
        servings: input.servings,
        meal: input.meal,
        recordedAt,
        oilLevel: input.oilLevel,
        sharedWith: input.sharedWith,
        portionShare: input.portionShare,
        mealGroupId: input.mealGroupId,
        recipeId: input.recipeId,
      }]);
      rememberPortion(input.foodId, {
        servings: input.servings,
        meal: input.meal,
        oilLevel: input.oilLevel,
        sharedWith: input.sharedWith,
        portionShare: input.portionShare,
      });
      incrementLocalMetric('entry_added').catch(() => undefined);
      return id;
    },
    updateEntry: (id, patch) => {
      setEntries((current) => current.map((entry) => {
        if (entry.id !== id) return entry;
        const next = { ...entry, ...patch };
        // A changed amount or food is counted again from current data; a new date or meal keeps it.
        return entryAmountChanged(entry, next) ? { ...next, snapshot: undefined } : next;
      }));
      incrementLocalMetric('entry_updated').catch(() => undefined);
    },
    deleteEntry: (id) => {
      setEntries((current) => {
        const removed = current.filter((entry) => entry.id === id);
        if (removed.length) queueUndo(removed);
        incrementLocalMetric('entry_deleted').catch(() => undefined);
        return current.filter((entry) => entry.id !== id);
      });
    },
    undoDelete: () => {
      const removed = pendingUndo.current;
      if (!removed?.length) return;
      pendingUndo.current = null;
      setUndoLabel(null);
      if (undoTimer.current) clearTimeout(undoTimer.current);
      setEntries((current) => [...current, ...removed]);
    },
    copyEntry: (id, dateKey) => setEntries((current) => {
      const source = current.find((entry) => entry.id === id);
      if (!source) return current;
      incrementLocalMetric('entry_copied').catch(() => undefined);
      return [...current, {
        ...source,
        id: newId(),
        recordedAt: dateKey ? dateKeyToRecordedAt(dateKey) : new Date().toISOString(),
        mealGroupId: undefined,
        snapshot: undefined,
      }];
    }),
    copyMeal: (meal, fromDateKey = localDateKey(), toDateKey = localDateKey()) => {
      const sourceEntries = entries.filter((entry) => entry.meal === meal && localDateKey(new Date(entry.recordedAt)) === fromDateKey);
      if (!sourceEntries.length) return [];
      const mealGroupId = newId('meal-');
      const recordedAt = dateKeyToRecordedAt(toDateKey);
      const copied = sourceEntries.map((source) => ({
        ...source,
        id: newId(),
        recordedAt,
        mealGroupId,
        snapshot: undefined,
      }));
      incrementLocalMetric('meal_copied', copied.length).catch(() => undefined);
      setEntries((current) => [...current, ...copied]);
      return copied.map((entry) => entry.id);
    },
    clearEntries: () => setEntries([]),
    setEntrySnapshots: (updates) => {
      if (!Object.keys(updates).length) return;
      setEntries((current) => current.map((entry) => {
        if (!(entry.id in updates)) return entry;
        const snapshot = updates[entry.id];
        if (snapshot) return { ...entry, snapshot };
        const { snapshot: _removed, ...rest } = entry;
        return rest;
      }));
    },
  }), [entries, portionMemory, undoLabel]);

  const profileValue = useMemo<ProfileStore>(() => ({
    profile,
    updateProfile: (next) => {
      rememberAppLanguage(next.language);
      setProfile(next);
    },
  }), [profile]);

  const personalFoodsValue = useMemo<PersonalFoodsStore>(() => ({
    customFoods,
    favouriteFoodIds,
    verifiedFoodIds,
    createCustomFood: (draft, source) => {
      if (source?.dataset === 'ai-estimate') {
        const sameEstimate = customFoods.find((food) => food.source.dataset === 'ai-estimate'
          && food.nameZh === draft.nameZh && food.nameEn === draft.nameEn
          && food.servingGrams === draft.servingGrams && food.category === draft.category
          && food.tags.join(',') === draft.tags.join(',')
          && Object.entries(food.nutrientsPer100g).every(([key, value]) => draft.nutrientsPer100g[key as keyof typeof draft.nutrientsPer100g] === value));
        if (sameEstimate) return sameEstimate;
      }
      const existing = customFoods.find((food) => draft.barcode && food.barcode === draft.barcode);
      const created: CustomFood = {
        ...draft,
        id: existing?.id ?? `custom-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        custom: true,
        createdAt: existing?.createdAt ?? new Date().toISOString(),
        source: source ?? {
          type: 'label', label: '用户根据包装或配方录入，尚未独立核验', region: 'AU/CN',
          confidence: 'estimate', updatedAt: new Date().toISOString().slice(0, 10), dataset: 'user-entry',
        },
      };
      setCustomFoods((current) => existing
        ? current.map((food) => food.id === existing.id ? created : food)
        : [...current, created]);
      incrementLocalMetric('custom_food_created').catch(() => undefined);
      return created;
    },
    toggleFavourite: (foodId) => {
      setFavouriteFoodIds((current) => current.includes(foodId) ? current.filter((id) => id !== foodId) : [...current, foodId]);
      incrementLocalMetric('favourite_toggled').catch(() => undefined);
    },
    toggleVerified: (foodId) => {
      setVerifiedFoodIds((current) => {
        const next = current.includes(foodId) ? current.filter((id) => id !== foodId) : [...current, foodId];
        incrementLocalMetric('food_verified').catch(() => undefined);
        return next;
      });
    },
  }), [customFoods, favouriteFoodIds, verifiedFoodIds]);

  const recipesValue = useMemo<RecipesStore>(() => ({
    recipes,
    logRecipe: (recipeId, meal, sharedWith, portionShare, dateKey) => {
      const recipe = findRecipe(recipeId, snapshotRef.current.recipes);
      if (!recipe?.items.length) return;
      confirmTap();
      const people = sharedWith ?? recipe.defaultSharedWith ?? 1;
      const share = portionShare ?? recipe.defaultPortionShare ?? 1;
      const mealGroupId = newId('meal-');
      const recordedAt = dateKey ? dateKeyToRecordedAt(dateKey) : new Date().toISOString();
      setEntries((current) => [
        ...current,
        ...recipe.items.map((item) => ({
          id: newId(),
          foodId: item.foodId,
          servings: item.servings,
          meal,
          recordedAt,
          oilLevel: item.oilLevel,
          sharedWith: people,
          portionShare: share,
          mealGroupId,
          recipeId: recipe.id,
        })),
      ]);
      setRecipes((current) => {
        const existing = current.find((item) => item.id === recipe.id);
        if (existing) {
          return current.map((item) => item.id === recipe.id ? { ...item, loggedCount: item.loggedCount + 1 } : item);
        }
        if (recipe.id.startsWith('recipe-')) {
          return [...current, { ...recipe, loggedCount: 1 }];
        }
        return current;
      });
      incrementLocalMetric('recipe_logged').catch(() => undefined);
    },
    saveRecipeFromMeal: (meal, dateKey = localDateKey(), nameZh) => {
      const sourceEntries = snapshotRef.current.entries.filter((entry) => entry.meal === meal && localDateKey(new Date(entry.recordedAt)) === dateKey);
      if (!sourceEntries.length) return null;
      const firstShare = entryPortionShare(sourceEntries[0]);
      const sameShare = sourceEntries.every((entry) => entryPortionShare(entry) === firstShare);
      const recipe: Recipe = {
        id: newId('household-'),
        nameZh: nameZh?.trim() || `我家的${meal === 'breakfast' ? '早餐' : meal === 'lunch' ? '午餐' : meal === 'dinner' ? '晚餐' : '加餐'}`,
        nameEn: 'Our recipe',
        items: sourceEntries.map((entry) => ({
          foodId: entry.foodId,
          servings: sameShare ? entry.servings : entry.servings * entryPortionShare(entry),
          oilLevel: entry.oilLevel,
        })),
        createdAt: new Date().toISOString(),
        loggedCount: 1,
        kind: 'household',
        defaultSharedWith: sameShare ? sourceEntries[0].sharedWith : undefined,
        defaultPortionShare: sameShare ? firstShare : 1,
        source: {
          type: 'recipe',
          label: '用户保存的家庭菜谱，来自本机记录',
          region: 'AU/CN',
          confidence: 'estimate',
          updatedAt: new Date().toISOString().slice(0, 10),
          dataset: 'recipe-estimate',
        },
      };
      setRecipes((current) => [...current, recipe]);
      incrementLocalMetric('recipe_saved').catch(() => undefined);
      return recipe;
    },
    addRecipe: (input) => {
      const recipe: Recipe = { ...input, id: newId('household-'), createdAt: new Date().toISOString(), loggedCount: 0, kind: 'household' };
      setRecipes((current) => [...current, recipe]);
      incrementLocalMetric('recipe_saved').catch(() => undefined);
      return recipe;
    },
    deleteRecipe: (recipeId) => {
      setRecipes((current) => removeRecipe(current, recipeId));
    },
    updateRecipe: (recipe) => {
      setRecipes((current) => upsertRecipe(current, recipe));
    },
    resetPresetRecipe: (recipeId) => {
      setRecipes((current) => resetPreset(current, recipeId));
    },
    restoreHiddenPresets: () => {
      setRecipes((current) => restoreHidden(current));
    },
  }), [recipes]);

  const kitchenValue = useMemo<KitchenStore>(() => ({
    overlays,
    weekPlan,
    mealPreps,
    placeVisits,
    recordPlaceVisit: (place, foodId, servings) => setPlaceVisits((current) => recordVisit(current, place, foodId, servings, new Date())),
    saveOverlay: (overlay) => setOverlays((current) => [...current.filter((item) => item.foodId !== overlay.foodId), overlay]),
    clearOverlay: (foodId) => setOverlays((current) => current.filter((item) => item.foodId !== foodId)),
    setPlanSlot: (slot) => setWeekPlan((current) => upsertPlanSlot(current, slot)),
    clearPlanSlot: (weekday, meal) => setWeekPlan((current) => ({ ...current, slots: current.slots.filter((item) => !(item.weekday === weekday && item.meal === meal)) })),
    setPlanPrefs: (prefs) => setWeekPlan((current) => ({ ...current, ...prefs })),
    replacePlanSlots: (slots) => setWeekPlan((current) => ({ ...current, slots })),
    addMealPrep: (batch) => setMealPreps((current) => [...current.filter((item) => item.id !== batch.id), batch]),
    eatMealPrepBox: (id) => {
      const current = mealPreps.find((item) => item.id === id);
      if (!current || current.boxesLeft <= 0) return null;
      const next = { ...current, boxesLeft: current.boxesLeft - 1 };
      setMealPreps((items) => items.map((item) => item.id === id ? next : item));
      return next;
    },
    deleteMealPrep: (id) => setMealPreps((current) => current.filter((item) => item.id !== id)),
  }), [mealPreps, overlays, placeVisits, weekPlan]);

  return (
    <SessionContext.Provider value={sessionValue}>
      <ProfileContext.Provider value={profileValue}>
        <PersonalFoodsContext.Provider value={personalFoodsValue}>
          <RecipesContext.Provider value={recipesValue}>
            <KitchenContext.Provider value={kitchenValue}>
              <DiaryContext.Provider value={diaryValue}>{children}</DiaryContext.Provider>
            </KitchenContext.Provider>
          </RecipesContext.Provider>
        </PersonalFoodsContext.Provider>
      </ProfileContext.Provider>
    </SessionContext.Provider>
  );
}

export function useSession() {
  return requireStore(useContext(SessionContext), 'useSession');
}

export function useDiary() {
  return requireStore(useContext(DiaryContext), 'useDiary');
}

export function useProfile() {
  return requireStore(useContext(ProfileContext), 'useProfile');
}

export function usePersonalFoods() {
  return requireStore(useContext(PersonalFoodsContext), 'usePersonalFoods');
}

export function useRecipes() {
  return requireStore(useContext(RecipesContext), 'useRecipes');
}

export function useKitchen() {
  return requireStore(useContext(KitchenContext), 'useKitchen');
}
