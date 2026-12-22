/// <reference types="jest" />
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Pressable, Text } from 'react-native';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { StorageRecoveryBanner } from '@/components/storage-recovery-banner';
import {
  CORRUPT_STORAGE_KEY,
  DIARY_STORAGE_KEY,
  KITCHEN_STORAGE_KEY,
  PERSONAL_FOODS_STORAGE_KEY,
  PROFILE_STORAGE_KEY,
  RECIPES_STORAGE_KEY,
  SLICE_STORAGE_KEYS,
} from '@/domain/persisted-state';
import { NutritionProvider, useDiary, useSession } from '@/store/nutrition-store';

const ALL_SLICES = [
  DIARY_STORAGE_KEY,
  PROFILE_STORAGE_KEY,
  PERSONAL_FOODS_STORAGE_KEY,
  RECIPES_STORAGE_KEY,
  KITCHEN_STORAGE_KEY,
];

let clearResult: boolean | null = null;

/** Minimal screen: shows load state and diary, and exposes the store actions as buttons. */
function Probe() {
  const { loadState, loadError, clearAllPersonalData } = useSession();
  const { entries, addEntry } = useDiary();
  return <>
    <Text testID="state">{loadState}:{loadError ?? 'none'}</Text>
    <Text testID="entries">{entries.map((entry) => `${entry.foodId}x${entry.servings}@${entry.meal}`).join(',')}</Text>
    <Pressable testID="add" onPress={() => { addEntry({ foodId: 'test-apple', servings: 2, meal: 'lunch' }); }}><Text>add</Text></Pressable>
    <Pressable testID="clear" onPress={() => { void clearAllPersonalData().then((ok) => { clearResult = ok; }); }}><Text>clear</Text></Pressable>
    <StorageRecoveryBanner />
  </>;
}

async function launchApp() {
  const view = await render(<NutritionProvider><Probe /></NutritionProvider>);
  await until(async () => !stateText().startsWith('loading'), 'first load');
  return view;
}

function stateText() {
  return screen.getByTestId('state').props.children.join('');
}

function entriesText() {
  return String(screen.getByTestId('entries').props.children);
}

/** Lets pending storage writes settle, then checks storage. Avoids async callbacks inside waitFor (overlapping act). */
async function until(check: () => Promise<boolean>, label: string) {
  for (let attempt = 0; attempt < 100; attempt += 1) {
    await act(async () => { await new Promise((resolve) => setTimeout(resolve, 20)); });
    if (await check()) return;
  }
  throw new Error(`timed out waiting for ${label}`);
}

async function waitForStoredDiary(match: string) {
  await until(async () => ((await AsyncStorage.getItem(DIARY_STORAGE_KEY)) ?? '').includes(match), `diary to contain ${match}`);
}

/** Logs one meal in a fresh app and returns the five stored slices as a normal device would have them. */
async function seedHealthyStorage(): Promise<Record<string, string>> {
  const view = await launchApp();
  await fireEvent.press(screen.getByTestId('add'));
  await waitForStoredDiary('test-apple');
  await until(async () => (await AsyncStorage.multiGet(ALL_SLICES)).every(([, value]) => Boolean(value)), 'all slices');
  await view.unmount();
  const stored = Object.fromEntries(await AsyncStorage.multiGet(ALL_SLICES)) as Record<string, string>;
  return stored;
}

beforeEach(async () => {
  clearResult = null;
  await AsyncStorage.clear();
});

test('a logged meal is written to storage and is still there after a restart', async () => {
  const first = await launchApp();
  expect(stateText()).toBe('ready:none');
  await fireEvent.press(screen.getByTestId('add'));
  expect(entriesText()).toBe('test-applex2@lunch');
  await waitForStoredDiary('test-apple');
  await first.unmount();

  await launchApp();
  expect(stateText()).toBe('ready:none');
  expect(entriesText()).toBe('test-applex2@lunch');
});

test.each(SLICE_STORAGE_KEYS.map((key) => [key]))(
  'when %s is damaged, the banner resets only that part and keeps the raw text',
  async (damagedKey) => {
    await seedHealthyStorage();
    const raw = '{"broken": ';
    await AsyncStorage.setItem(damagedKey, raw);

    await launchApp();
    expect(stateText()).toBe('failed:invalid-json');
    // Nothing is written while the failure banner is up.
    expect(await AsyncStorage.getItem(damagedKey)).toBe(raw);

    await fireEvent.press(screen.getByText(/^(只重置损坏部分|Reset damaged part only)$/));
    await until(async () => stateText() === 'ready:none', 'ready');

    const archive = JSON.parse((await AsyncStorage.getItem(CORRUPT_STORAGE_KEY)) ?? 'null');
    expect(archive.version).toBe(2);
    expect(archive.records).toHaveLength(1);
    expect(archive.records[0].parts).toEqual([
      expect.objectContaining({ key: damagedKey, raw, error: 'invalid-json' }),
    ]);

    if (damagedKey === DIARY_STORAGE_KEY) {
      expect(entriesText()).toBe('');
    } else {
      expect(entriesText()).toBe('test-applex2@lunch');
    }

    // After the reset the damaged slice is rewritten with valid data and the app loads cleanly.
    await until(async () => (await AsyncStorage.getItem(damagedKey)) !== raw, 'damaged slice rewrite');
    await screen.unmount();
    await launchApp();
    expect(stateText()).toBe('ready:none');
  },
);

test('retry read recovers when the damaged part has been repaired', async () => {
  const stored = await seedHealthyStorage();
  await AsyncStorage.setItem(PROFILE_STORAGE_KEY, '[]');
  await launchApp();
  expect(stateText()).toBe('failed:not-object');

  await AsyncStorage.setItem(PROFILE_STORAGE_KEY, stored[PROFILE_STORAGE_KEY]);
  await fireEvent.press(screen.getByText(/^(重试读取|Retry read)$/));
  await until(async () => stateText() === 'ready:none', 'ready');
  expect(entriesText()).toBe('test-applex2@lunch');
  expect(await AsyncStorage.getItem(CORRUPT_STORAGE_KEY)).toBeNull();
});

test('clear all removes the damaged copy', async () => {
  await seedHealthyStorage();
  await AsyncStorage.setItem(RECIPES_STORAGE_KEY, 'not json');
  await launchApp();
  await fireEvent.press(screen.getByText(/^(只重置损坏部分|Reset damaged part only)$/));
  await until(async () => stateText() === 'ready:none', 'ready');
  expect(await AsyncStorage.getItem(CORRUPT_STORAGE_KEY)).not.toBeNull();

  await fireEvent.press(screen.getByTestId('clear'));
  await until(async () => clearResult !== null, 'clear all');
  expect(clearResult).toBe(true);
  expect(await AsyncStorage.getItem(CORRUPT_STORAGE_KEY)).toBeNull();
  expect(entriesText()).toBe('');
});

test('clear all reports failure when the damaged copy cannot be deleted', async () => {
  await AsyncStorage.setItem(CORRUPT_STORAGE_KEY, '{"version":2,"records":[]}');
  await launchApp();
  // The storage mock's removeItem is already a jest.fn; keep its real implementation to restore it.
  const removeItem = AsyncStorage.removeItem as jest.Mock;
  const realRemove = removeItem.getMockImplementation()!;
  removeItem.mockImplementation((key: string) => (
    key === CORRUPT_STORAGE_KEY ? Promise.reject(new Error('disk')) : realRemove(key)
  ));

  await fireEvent.press(screen.getByTestId('clear'));
  await until(async () => clearResult !== null, 'clear all');
  expect(clearResult).toBe(false);
  removeItem.mockImplementation(realRemove);
  expect(await AsyncStorage.getItem(CORRUPT_STORAGE_KEY)).not.toBeNull();
});
