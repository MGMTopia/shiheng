import { createContext, PropsWithChildren, useCallback, useContext, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { openDatabaseSync, type SQLiteDatabase } from 'expo-sqlite';
import { AVAILABLE_FOOD_PACKS } from '@/data/available-food-packs';
import {
  getFoodPackInstallSnapshot,
  reloadFoodPackInstallSnapshot,
  subscribeFoodPackInstall,
} from '@/data/food-pack-install-store';
import { FoodRepositoryContext, useFoodRepository } from '@/data/food-repository-context';
import { createMergedFoodRepository } from '@/data/merged-food-repository';
import { createSqliteFoodRepository, type SqlQuery } from '@/data/sqlite-food-repository';
import type { FoodPackInstallRecord } from '@/domain/food-pack';
import {
  disableFoodPack,
  downloadAndInstallFoodPack,
  enableFoodPack,
  checkFoodPackRemoteUpdate,
  installedPackDatabaseName,
  packDbFile,
  safeFileExists,
  uninstallFoodPack,
  type FoodPackRemoteResult,
} from '@/services/food-pack-install';

type FoodPackContextValue = {
  state: ReturnType<typeof getFoodPackInstallSnapshot>;
  available: typeof AVAILABLE_FOOD_PACKS;
  busy: boolean;
  message: string;
  remote: Record<string, FoodPackRemoteResult>;
  refresh: () => Promise<void>;
  checkRemote: () => Promise<void>;
  download: (packId: string) => Promise<boolean>;
  enable: (packId: string) => Promise<boolean>;
  disable: (packId: string) => Promise<void>;
  uninstall: (packId: string) => Promise<void>;
};

const FoodPackContext = createContext<FoodPackContextValue | null>(null);

function sqlFromDb(db: SQLiteDatabase): SqlQuery {
  return {
    all: (sql, params = []) => (params.length ? db.getAllSync(sql, params) : db.getAllSync(sql)),
    first: (sql, params = []) => (params.length ? db.getFirstSync(sql, params) : db.getFirstSync(sql)) ?? undefined,
  };
}

function openEnabledPackRepositories(records: FoodPackInstallRecord[]) {
  const opened: { id: string; db: SQLiteDatabase }[] = [];
  const repositories = [];
  for (const record of records.filter((pack) => pack.enabled)) {
    const file = packDbFile(record);
    if (!safeFileExists(file)) continue;
    try {
      const db = openDatabaseSync(installedPackDatabaseName(record), { useNewConnection: true });
      opened.push({ id: record.id, db });
      repositories.push(createSqliteFoodRepository(sqlFromDb(db)));
    } catch {
      // Corrupt / unreadable pack DBs are skipped; user can re-download.
    }
  }
  return { repositories, opened };
}

export function FoodPackProvider({ children }: PropsWithChildren) {
  const main = useFoodRepository();
  const state = useSyncExternalStore(subscribeFoodPackInstall, getFoodPackInstallSnapshot, getFoodPackInstallSnapshot);
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false);
  const [message, setMessage] = useState('');
  const [remote, setRemote] = useState<Record<string, FoodPackRemoteResult>>({});

  useEffect(() => {
    void reloadFoodPackInstallSnapshot();
  }, []);

  const refresh = useCallback(async () => {
    await reloadFoodPackInstallSnapshot();
  }, []);

  const { repository, opened } = useMemo(() => {
    const result = openEnabledPackRepositories(state.packs);
    return {
      repository: result.repositories.length ? createMergedFoodRepository(main, result.repositories) : main,
      opened: result.opened,
    };
  }, [main, state.packs]);

  useEffect(() => () => {
    for (const item of opened) {
      try { item.db.closeSync(); } catch { /* ignore */ }
    }
  }, [opened]);

  const runBusy = useCallback(async <T,>(run: () => Promise<T>, fallback: T): Promise<T> => {
    if (busyRef.current) return fallback;
    busyRef.current = true;
    setBusy(true);
    setMessage('');
    try {
      return await run();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : '未能完成资料包操作。');
      return fallback;
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  }, []);

  const checkRemote = useCallback(() => runBusy(async () => {
    const next: Record<string, FoodPackRemoteResult> = {};
    let updates = 0;
    for (const pack of AVAILABLE_FOOD_PACKS) {
      const result = await checkFoodPackRemoteUpdate(pack.id);
      next[pack.id] = result;
      if (result.status === 'update' || result.status === 'replaced') {
        const installed = state.packs.some((row) => row.id === pack.id);
        if (installed) updates += 1;
      }
    }
    setRemote(next);
    setMessage(updates ? `发现 ${updates} 个可更新资料包。请连接 Wi‑Fi 后下载。` : '资料包已是远程清单中的版本。');
  }, undefined), [runBusy, state.packs]);

  const download = useCallback((packId: string) => runBusy(async () => {
    const result = await downloadAndInstallFoodPack(packId);
    if (!result.ok) {
      setMessage(result.error);
      return false;
    }
    setMessage(`已安装并启用「${result.record.title}」（${result.record.foodCount} 条 · v${result.record.version}）。`);
    setRemote((current) => {
      const next = { ...current };
      delete next[packId];
      return next;
    });
    return true;
  }, false), [runBusy]);

  const enable = useCallback((packId: string) => runBusy(async () => {
    const result = await enableFoodPack(packId);
    if (!result.ok) {
      setMessage(result.error);
      return false;
    }
    setMessage(`已启用「${result.record.title}」。`);
    return true;
  }, false), [runBusy]);

  const disable = useCallback((packId: string) => runBusy(async () => {
    await disableFoodPack(packId);
    setMessage('已停用资料包。日记记录仍保留。');
  }, undefined), [runBusy]);

  const uninstall = useCallback((packId: string) => runBusy(async () => {
    await uninstallFoodPack(packId);
    setMessage('已卸载资料包。日记记录不会删除。');
  }, undefined), [runBusy]);

  const value = useMemo<FoodPackContextValue>(() => ({
    state,
    available: AVAILABLE_FOOD_PACKS,
    busy,
    message,
    remote,
    refresh,
    checkRemote,
    download,
    enable,
    disable,
    uninstall,
  }), [state, busy, message, remote, refresh, checkRemote, download, enable, disable, uninstall]);

  return (
    <FoodPackContext.Provider value={value}>
      <FoodRepositoryContext.Provider value={repository}>
        {children}
      </FoodRepositoryContext.Provider>
    </FoodPackContext.Provider>
  );
}

export function useFoodPacks(): FoodPackContextValue {
  const value = useContext(FoodPackContext);
  if (!value) throw new Error('useFoodPacks must be used within FoodPackProvider');
  return value;
}
