import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';
import { useSyncExternalStore } from 'react';
import { nativeSettingsPayload, persistAiSettingsRecord, resolveOnlineBarcodeLookup } from '@/domain/ai-settings-policy';
import { setStoredItem, simulatedSecureStoreFailure } from '@/services/device-storage';

/**
 * AI + online lookup settings. Stored on this device only and deliberately NOT part of the
 * JSON backup, so an exported file never carries the user's API key.
 *
 * Native: the API key lives in the platform secure store. After a verified migration the
 * AsyncStorage copy is removed. Web: SecureStore is unavailable, so the key stays in this
 * browser's AsyncStorage and is still excluded from backups.
 */
export const AI_SETTINGS_KEY = '@shiheng/ai-settings/v1';
export const AI_KEY_SECURE_KEY = 'shiheng.ai.apiKey';

export { NativeKeySaveError as AiSettingsSaveError } from '@/domain/ai-settings-policy';

export { nativeSettingsPayload, resolveOnlineBarcodeLookup } from '@/domain/ai-settings-policy';

export type AiProviderId = 'gemini' | 'openrouter' | 'groq' | 'siliconflow' | 'ollama' | 'custom';

export type AiProviderPreset = {
  id: AiProviderId;
  name: string;
  nameEn: string;
  baseUrl: string;
  model: string;
  visionModel?: string;
  keyUrl: string;
  note: string;
  noteEn: string;
};

export const AI_PROVIDERS: AiProviderPreset[] = [
  {
    id: 'groq', name: 'Groq 免费小模型', nameEn: 'Groq free small model', baseUrl: 'https://api.groq.com/openai/v1',
    model: 'qwen/qwen3.8-27b', keyUrl: 'https://console.groq.com/keys',
    note: '推荐。免费 Key，不用绑卡。27B 小模型足够拆一句话、读营养表。免费档大约每天 1000 次。',
    noteEn: 'Recommended. Free key, no card. The 27B model is enough to split a sentence or read a nutrition panel. The free tier is about 1,000 calls a day.',
  },
  {
    id: 'openrouter', name: 'OpenRouter 免费模型', nameEn: 'OpenRouter free models', baseUrl: 'https://openrouter.ai/api/v1',
    model: 'openrouter/free', keyUrl: 'https://openrouter.ai/keys',
    note: '自动挑选当前可用的免费小模型（含看图）。免费额度有频率限制。',
    noteEn: 'Picks a currently available free small model, including vision. Free quota is rate-limited.',
  },
  {
    id: 'ollama', name: '本机 Ollama', nameEn: 'Local Ollama', baseUrl: 'http://127.0.0.1:11434/v1',
    model: 'qwen2.5vl:3b', keyUrl: 'https://ollama.com/download',
    note: '完全本地，不走云端 API。电脑先运行 ollama pull qwen2.5vl:3b。手机访问时把地址改成电脑的局域网 IP。',
    noteEn: 'Fully local. Run ollama pull qwen2.5vl:3b on the computer first. On a phone, change the address to the computer’s LAN IP.',
  },
  {
    id: 'gemini', name: 'Google Gemini', nameEn: 'Google Gemini', baseUrl: 'https://generativelanguage.googleapis.com/v1beta/openai',
    model: 'gemini-flash-latest', keyUrl: 'https://aistudio.google.com/apikey',
    note: '能看图，但免费档经常 403：项目可能要手机验证，或不在免费资格里。被拒绝时请改用 Groq 或本机模型。',
    noteEn: 'Can read images, but the free tier often returns 403. If it is refused, switch to Groq or a local model.',
  },
  {
    id: 'siliconflow', name: '硅基流动', nameEn: 'SiliconFlow', baseUrl: 'https://api.siliconflow.cn/v1',
    model: 'Qwen/Qwen3-VL-8B-Instruct', keyUrl: 'https://cloud.siliconflow.cn/account/ak',
    note: '国内可用。默认视觉模型目前多为付费；免费档模型名单会变，连不上时请到控制台核对。',
    noteEn: 'Available in mainland China. Default vision models are often paid. If a model is missing, copy a current name from the console.',
  },
  {
    id: 'custom', name: '自定义（OpenAI 兼容）', nameEn: 'Custom (OpenAI-compatible)', baseUrl: '', model: '', keyUrl: '',
    note: '任何兼容 /chat/completions 的服务。',
    noteEn: 'Any service compatible with /chat/completions.',
  },
];

export type AiSettings = {
  provider: AiProviderId;
  baseUrl: string;
  apiKey: string;
  model: string;
  /** Look up unknown barcodes on Open Food Facts (only the barcode number is sent). */
  onlineBarcodeLookup: boolean;
};

export const defaultAiSettings: AiSettings = {
  provider: 'groq',
  baseUrl: AI_PROVIDERS[0].baseUrl,
  apiKey: '',
  model: AI_PROVIDERS[0].model,
  onlineBarcodeLookup: false,
};

let current: AiSettings = defaultAiSettings;
let loaded = false;
const listeners = new Set<() => void>();

function emit() {
  for (const listener of listeners) listener();
}

function nativeSecureStore(): boolean {
  return Platform.OS === 'ios' || Platform.OS === 'android';
}

async function readSecureKey(): Promise<string | null> {
  if (!nativeSecureStore()) return null;
  try {
    return await SecureStore.getItemAsync(AI_KEY_SECURE_KEY);
  } catch {
    return null;
  }
}

async function writeSecureKey(value: string): Promise<boolean> {
  if (!nativeSecureStore()) return false;
  if (await simulatedSecureStoreFailure()) return false;
  try {
    if (value) await SecureStore.setItemAsync(AI_KEY_SECURE_KEY, value);
    else await SecureStore.deleteItemAsync(AI_KEY_SECURE_KEY);
    const verified = value ? await SecureStore.getItemAsync(AI_KEY_SECURE_KEY) : null;
    return value ? verified === value : verified == null;
  } catch {
    return false;
  }
}

export async function clearAiSettings(): Promise<void> {
  current = { ...defaultAiSettings };
  loaded = true;
  emit();
  await AsyncStorage.removeItem(AI_SETTINGS_KEY).catch(() => undefined);
  if (nativeSecureStore()) await SecureStore.deleteItemAsync(AI_KEY_SECURE_KEY).catch(() => undefined);
}

export async function loadAiSettings(): Promise<AiSettings> {
  if (loaded) return current;
  try {
    const raw = await AsyncStorage.getItem(AI_SETTINGS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<AiSettings>;
      current = { ...defaultAiSettings, ...parsed, onlineBarcodeLookup: resolveOnlineBarcodeLookup(parsed) };
    } else {
      current = { ...defaultAiSettings, onlineBarcodeLookup: false };
    }

    const secureKey = await readSecureKey();
    if (secureKey) {
      current = { ...current, apiKey: secureKey };
    } else if (current.apiKey && nativeSecureStore()) {
      const migrated = await writeSecureKey(current.apiKey);
      if (migrated) {
        await setStoredItem(AI_SETTINGS_KEY, JSON.stringify(nativeSettingsPayload(current)));
      }
    }
  } catch {
    current = defaultAiSettings;
  }
  loaded = true;
  emit();
  return current;
}

export async function saveAiSettings(next: AiSettings): Promise<void> {
  current = { ...next, baseUrl: next.baseUrl.trim().replace(/\/+$/, ''), apiKey: next.apiKey.trim(), model: next.model.trim() };
  emit();
  await persistAiSettingsRecord({
    settings: current,
    native: nativeSecureStore(),
    writeSecureKey: writeSecureKey,
    writeStoredSettings: (payload) => setStoredItem(AI_SETTINGS_KEY, payload),
  });
}

export function getAiSettings(): AiSettings {
  return current;
}

export function aiConfigured(settings: AiSettings = current): boolean {
  const local = settings.provider === 'ollama' || /localhost|127\.0\.0\.1|192\.168\.|10\./.test(settings.baseUrl);
  return Boolean(settings.baseUrl && settings.model && (settings.apiKey || local));
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  if (!loaded) void loadAiSettings();
  return () => listeners.delete(listener);
}

export function useAiSettings(): AiSettings {
  return useSyncExternalStore(subscribe, getAiSettings, getAiSettings);
}
