import { createContext, type PropsWithChildren, useCallback, useContext, useMemo, useState } from 'react';
import { AVAILABLE_FOOD_PACKS } from '@/data/available-food-packs';
import { emptyFoodPackInstallState, type PackRemoteCheck } from '@/domain/food-pack';

const webUnavailable = '食品资料包仅支持手机应用。网页使用随包底库。';

type FoodPackContextValue = {
  state: ReturnType<typeof emptyFoodPackInstallState>;
  available: typeof AVAILABLE_FOOD_PACKS;
  busy: boolean;
  message: string;
  remote: Record<string, PackRemoteCheck | { status: 'missing'; error: string }>;
  refresh: () => Promise<void>;
  checkRemote: () => Promise<void>;
  download: (packId: string) => Promise<boolean>;
  enable: (packId: string) => Promise<boolean>;
  disable: (packId: string) => Promise<void>;
  uninstall: (packId: string) => Promise<void>;
};

const FoodPackContext = createContext<FoodPackContextValue | null>(null);

export function FoodPackProvider({ children }: PropsWithChildren) {
  const [message, setMessage] = useState('');
  const refresh = useCallback(async () => undefined, []);
  const checkRemote = useCallback(async () => { setMessage(webUnavailable); }, []);
  const download = useCallback(async () => {
    setMessage(webUnavailable);
    return false;
  }, []);
  const enable = useCallback(async () => {
    setMessage(webUnavailable);
    return false;
  }, []);
  const disable = useCallback(async () => { setMessage(webUnavailable); }, []);
  const uninstall = useCallback(async () => { setMessage(webUnavailable); }, []);
  const value = useMemo<FoodPackContextValue>(() => ({
    state: emptyFoodPackInstallState(),
    available: AVAILABLE_FOOD_PACKS,
    busy: false,
    message,
    remote: {},
    refresh,
    checkRemote,
    download,
    enable,
    disable,
    uninstall,
  }), [disable, download, enable, message, refresh, checkRemote, uninstall]);
  return <FoodPackContext.Provider value={value}>{children}</FoodPackContext.Provider>;
}

export function useFoodPacks(): FoodPackContextValue {
  const value = useContext(FoodPackContext);
  if (!value) throw new Error('useFoodPacks must be used within FoodPackProvider');
  return value;
}
