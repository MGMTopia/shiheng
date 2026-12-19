import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSyncExternalStore } from 'react';

/**
 * AI + online lookup settings. Stored on this device only and deliberately NOT part of the
 * JSON backup, so an exported file never carries the user's API key.
 */
export const AI_SETTINGS_KEY = '@shiheng/ai-settings/v1';

export type AiProviderId = 'gemini' | 'openrouter' | 'groq' | 'siliconflow' | 'ollama' | 'custom';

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
    id: 'groq', name: 'Groq 免费小模型', baseUrl: 'https://api.groq.com/openai/v1',
    model: 'qwen/qwen3.8-27b', keyUrl: 'https://console.groq.com/keys',
    note: '推荐。免费 Key，不用绑卡。27B 小模型足够拆一句话、读营养表。免费档大约每天 1000 次。',
  },
  {
    id: 'openrouter', name: 'OpenRouter 免费模型', baseUrl: 'https://openrouter.ai/api/v1',
    model: 'openrouter/free', keyUrl: 'https://openrouter.ai/keys',
    note: '自动挑选当前可用的免费小模型（含看图）。免费额度有频率限制。',
  },
  {
    id: 'ollama', name: '本机 Ollama', baseUrl: 'http://127.0.0.1:11434/v1',
    model: 'qwen2.5vl:3b', keyUrl: 'https://ollama.com/download',
    note: '完全本地，不走云端 API。电脑先运行 ollama pull qwen2.5vl:3b。手机访问时把地址改成电脑的局域网 IP。',
  },
  {
    id: 'gemini', name: 'Google Gemini', baseUrl: 'https://generativelanguage.googleapis.com/v1beta/openai',
    model: 'gemini-flash-latest', keyUrl: 'https://aistudio.google.com/apikey',
    note: '能看图，但免费档经常 403：项目可能要手机验证，或不在免费资格里。被拒绝时请改用 Groq 或本机模型。',
  },
  {
    id: 'siliconflow', name: '硅基流动', baseUrl: 'https://api.siliconflow.cn/v1',
    model: 'Qwen/Qwen3-VL-8B-Instruct', keyUrl: 'https://cloud.siliconflow.cn/account/ak',
    note: '国内可用。默认视觉模型目前多为付费；免费档模型名单会变，连不上时请到控制台核对。',
  },
  {
    id: 'custom', name: '自定义（OpenAI 兼容）', baseUrl: '', model: '', keyUrl: '',
    note: '任何兼容 /chat/completions 的服务。',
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
