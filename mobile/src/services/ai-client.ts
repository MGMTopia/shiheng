import { extractJsonObject } from '@/domain/ai-schema';
import { aiConfigured, getAiSettings, loadAiSettings, type AiSettings } from '@/services/ai-settings';

export class AiError extends Error {
  constructor(message: string, readonly kind: 'not-configured' | 'network' | 'auth' | 'quota' | 'bad-output' | 'other') {
    super(message);
  }
}

type ContentPart = { type: 'text'; text: string } | { type: 'image_url'; image_url: { url: string } };

export type AiRequest = {
  system: string;
  user: string;
  /** JPEG base64 without the data: prefix. */
  imageBase64?: string;
  temperature?: number;
  timeoutMs?: number;
  skipJsonFormat?: boolean;
};

async function post(settings: AiSettings, body: unknown, timeoutMs: number): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(`${settings.baseUrl}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(settings.apiKey ? { Authorization: `Bearer ${settings.apiKey}` } : {}),
        ...(settings.provider === 'openrouter' ? { 'X-Title': 'Shiheng' } : {}),
      },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
  } catch (error) {
    if ((error as Error)?.name === 'AbortError') throw new AiError('AI 响应超时，请稍后再试或换个模型。', 'network');
    throw new AiError('连不上 AI 服务，请检查网络。', 'network');
  } finally {
    clearTimeout(timer);
  }
}

/** Sends one prompt and returns the parsed JSON object the model replied with. */
export async function askAiJson<T = unknown>(request: AiRequest): Promise<T> {
  await loadAiSettings();
  const settings = getAiSettings();
  if (!aiConfigured(settings)) throw new AiError('还没有设置 AI。到「我的 → AI 助手」填入免费 Key 即可使用。', 'not-configured');

  const userContent: ContentPart[] = [{ type: 'text', text: request.user }];
  if (request.imageBase64) userContent.push({ type: 'image_url', image_url: { url: `data:image/jpeg;base64,${request.imageBase64}` } });

  const response = await post(settings, {
    model: settings.model,
    temperature: request.temperature ?? 0.2,
    ...(request.skipJsonFormat ? {} : { response_format: { type: 'json_object' } }),
    messages: [
      { role: 'system', content: request.system },
      { role: 'user', content: request.imageBase64 ? userContent : request.user },
    ],
  }, request.timeoutMs ?? 60000);

  if (!response.ok) {
    let detail = '';
    try { detail = (await response.text()).slice(0, 200); } catch { /* ignore */ }
    if (response.status === 401 || response.status === 403) {
      const hint = /free tier|PERMISSION_DENIED|verification|billing/i.test(detail)
        ? '免费档被拒绝了。Gemini 常会这样，请改用 Groq 免费小模型，或本机 Ollama。'
        : 'AI Key 无效或没有权限。';
      throw new AiError(detail ? `${hint} ${detail}` : hint, 'auth');
    }
    if (response.status === 429) throw new AiError('免费额度暂时用完了，过一会儿再试。', 'quota');
    if (response.status === 404) throw new AiError(`找不到模型「${settings.model}」，请在 AI 设置里换一个。`, 'other');
    if (response.status === 400 && request.imageBase64 && /image|vision|multimodal/i.test(detail)) {
      throw new AiError('当前模型不支持看图，请在 AI 设置里换成能看图的模型。', 'other');
    }
    if (response.status === 400 && /response_format|json_object/i.test(detail)) {
      return askAiJson({ ...request, skipJsonFormat: true });
    }
    throw new AiError(`AI 服务返回错误 ${response.status}。${detail}`, 'other');
  }

  const payload = await response.json() as { choices?: { message?: { content?: unknown } }[] };
  const content = payload.choices?.[0]?.message?.content;
  const text = typeof content === 'string'
    ? content
    : Array.isArray(content) ? content.map((part) => (part as { text?: string })?.text ?? '').join('') : '';
  const parsed = extractJsonObject(text);
  if (!parsed) throw new AiError('AI 的回答格式不对，请再试一次。', 'bad-output');
  return parsed as T;
}

/** Lightweight connectivity check used by the settings screen. */
export async function testAiConnection(): Promise<string> {
  const result = await askAiJson<{ ok?: unknown; reply?: unknown }>({
    system: '只输出 JSON。',
    user: '回复 {"ok": true, "reply": "你好"}',
    timeoutMs: 30000,
  });
  return typeof result.reply === 'string' ? result.reply : 'ok';
}
