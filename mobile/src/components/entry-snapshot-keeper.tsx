import { useEffect } from 'react';
import { useFoodRepository } from '@/data/food-repository-context';
import { buildEntrySnapshot } from '@/domain/nutrition';
import { useDiary, usePersonalFoods, useSession } from '@/store/nutrition-store';
import type { EntrySnapshot } from '@/types/nutrition';

/**
 * Saves what each diary entry counted, right after it is logged or its amount changes, and once
 * for entries from older versions. Entries whose food cannot be found (a pack still loading, a
 * deleted custom food) are left alone and tried again when the catalog changes.
 */
export function EntrySnapshotKeeper() {
  const { hydrated } = useSession();
  const { entries, setEntrySnapshots } = useDiary();
  const { customFoods } = usePersonalFoods();
  const foods = useFoodRepository();

  useEffect(() => {
    if (!hydrated) return;
    const missing = entries.filter((entry) => !entry.snapshot);
    if (!missing.length) return;
    const index = foods.getByIds([...new Set(missing.map((entry) => entry.foodId))], customFoods);
    const takenAt = new Date().toISOString();
    const updates: Record<string, EntrySnapshot> = {};
    for (const entry of missing) {
      const food = index[entry.foodId];
      if (food) updates[entry.id] = buildEntrySnapshot(food, entry, takenAt);
    }
    setEntrySnapshots(updates);
  }, [customFoods, entries, foods, hydrated, setEntrySnapshots]);

  return null;
}
