import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSyncExternalStore } from 'react';

/**
 * AI + online lookup settings. Stored on this device only and deliberately NOT part of the
 * JSON backup, so an exported file never carries the user's API key.
 */
export const AI_SETTINGS_KEY = '@shiheng/ai-settings/v1';

export type AiProviderId = 'gemini' | 'openrouter' | 'groq' | 'siliconflow' | 'custom';

export type AiProviderPreset = {
  id: AiProviderId;
  name: string;
  baseUrl: string;
  model: string;
  visionModel?: string;
  keyUrl: string;
  note: string;
};

export const AI_PROVIDERS: AiProviderPreset[] = [
  {
    id: 'gemini', name: 'Google Gemini', baseUrl: 'https://generativelanguage.googleapis.com/v1beta/openai',
    model: 'gemini-flash-latest', keyUrl: 'https://aistudio.google.com/apikey',
    note: '推荐。AI Studio 免费 Key，能看图，中文好。免费档的内容可能被用于改进 Google 产品。',
  },
  {
    id: 'openrouter', name: 'OpenRouter 免费模型', baseUrl: 'https://openrouter.ai/api/v1',
    model: 'openrouter/free', keyUrl: 'https://openrouter.ai/keys',
    note: '自动挑选当前可用的免费模型（含看图）。免费额度有频率限制。',
  },
  {
    id: 'groq', name: 'Groq', baseUrl: 'https://api.groq.com/openai/v1',
    model: 'qwen/qwen3.8-27b', keyUrl: 'https://console.groq.com/keys',
    note: '很快。默认模型支持文字和看图；免费档有频率限制。',
  },
  {
    id: 'siliconflow', name: '硅基流动', baseUrl: 'https://api.siliconflow.cn/v1',
    model: 'Qwen/Qwen3-VL-8B-Instruct', keyUrl: 'https://cloud.siliconflow.cn/account/ak',
    note: '国内可用。默认视觉模型目前多为付费；免费档模型名单会变，连不上时请到控制台核对。',
  },
  {
    id: 'custom', name: '自定义（OpenAI 兼容）', baseUrl: '', model: '', keyUrl: '',
    note: '任何兼容 /chat/completions 的服务，包括本地 Ollama / LM Studio。',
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
  provider: 'gemini',
  baseUrl: AI_PROVIDERS[0].baseUrl,
  apiKey: '',
  model: AI_PROVIDERS[0].model,
  onlineBarcodeLookup: true,
};

let current: AiSettings = defaultAiSettings;
let loaded = false;
const listeners = new Set<() => void>();

function emit() {
  for (const listener of listeners) listener();
}

export async function loadAiSettings(): Promise<AiSettings> {
  if (loaded) return current;
  try {
    const raw = await AsyncStorage.getItem(AI_SETTINGS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<AiSettings>;
      current = { ...defaultAiSettings, ...parsed };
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
  await AsyncStorage.setItem(AI_SETTINGS_KEY, JSON.stringify(current));
}

export function getAiSettings(): AiSettings {
  return current;
}

export function aiConfigured(settings: AiSettings = current): boolean {
  return Boolean(settings.baseUrl && settings.model && (settings.apiKey || /localhost|127\.0\.0\.1|192\.168\./.test(settings.baseUrl)));
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  if (!loaded) void loadAiSettings();
  return () => listeners.delete(listener);
}

export function useAiSettings(): AiSettings {
  return useSyncExternalStore(subscribe, getAiSettings, getAiSettings);
}
