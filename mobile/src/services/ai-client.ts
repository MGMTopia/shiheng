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
  language?: 'zh' | 'en';
};

function aiText(language: 'zh' | 'en' | undefined, zh: string, en: string) {
  return language === 'en' ? en : zh;
}

async function post(settings: AiSettings, body: unknown, timeoutMs: number, language?: 'zh' | 'en'): Promise<Response> {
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
    if ((error as Error)?.name === 'AbortError') throw new AiError(aiText(language, 'AI 响应超时，请稍后再试或换个模型。', 'The AI request timed out. Try again or switch models.'), 'network');
    throw new AiError(aiText(language, '连不上 AI 服务，请检查网络。', 'Could not reach the AI service. Check the network.'), 'network');
  } finally {
    clearTimeout(timer);
  }
}

/** Sends one prompt and returns the parsed JSON object the model replied with. */
export async function askAiJson<T = unknown>(request: AiRequest): Promise<T> {
  await loadAiSettings();
  const settings = getAiSettings();
  if (!aiConfigured(settings)) throw new AiError(aiText(request.language, '还没有设置 AI。到「我的 → AI 助手」填入免费 Key 即可使用。', 'AI is not set up yet. Add a free key in Me → AI helper.'), 'not-configured');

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
  }, request.timeoutMs ?? 60000, request.language);

  if (!response.ok) {
    let detail = '';
    try { detail = (await response.text()).slice(0, 200); } catch { /* ignore */ }
    if (response.status === 401 || response.status === 403) {
      const hint = /free tier|PERMISSION_DENIED|verification|billing/i.test(detail)
        ? aiText(request.language, '免费档被拒绝了。Gemini 常会这样，请改用 Groq 免费小模型，或本机 Ollama。', 'The free tier was refused. This is common with Gemini; switch to Groq or local Ollama.')
        : aiText(request.language, 'AI Key 无效或没有权限。', 'The AI key is invalid or lacks permission.');
      throw new AiError(detail ? `${hint} ${detail}` : hint, 'auth');
    }
    if (response.status === 429) throw new AiError(aiText(request.language, '免费额度暂时用完了，过一会儿再试。', 'The free quota is used up for now. Try again later.'), 'quota');
    if (response.status === 404) throw new AiError(aiText(request.language, `找不到模型「${settings.model}」，请在 AI 设置里换一个。`, `Model “${settings.model}” was not found. Choose another model in AI settings.`), 'other');
    if (response.status === 400 && request.imageBase64 && /image|vision|multimodal/i.test(detail)) {
      throw new AiError(aiText(request.language, '当前模型不支持看图，请在 AI 设置里换成能看图的模型。', 'This model cannot read images. Choose a vision model in AI settings.'), 'other');
    }
    if (response.status === 400 && /response_format|json_object/i.test(detail)) {
      return askAiJson({ ...request, skipJsonFormat: true });
    }
    throw new AiError(aiText(request.language, `AI 服务返回错误 ${response.status}。${detail}`, `The AI service returned error ${response.status}. ${detail}`), 'other');
  }

  const payload = await response.json() as { choices?: { message?: { content?: unknown } }[] };
  const content = payload.choices?.[0]?.message?.content;
  const text = typeof content === 'string'
    ? content
    : Array.isArray(content) ? content.map((part) => (part as { text?: string })?.text ?? '').join('') : '';
  const parsed = extractJsonObject(text);
  if (!parsed) throw new AiError(aiText(request.language, 'AI 的回答格式不对，请再试一次。', 'The AI reply was not in the expected format. Try again.'), 'bad-output');
  return parsed as T;
}

/** Lightweight connectivity check used by the settings screen. */
export async function testAiConnection(language: 'zh' | 'en' = 'zh'): Promise<string> {
  const result = await askAiJson<{ ok?: unknown; reply?: unknown }>({
    system: language === 'en' ? 'Return JSON only.' : '只输出 JSON。',
    user: language === 'en' ? 'Reply {"ok": true, "reply": "hello"}' : '回复 {"ok": true, "reply": "你好"}',
    timeoutMs: 30000,
    language,
  });
  return typeof result.reply === 'string' ? result.reply : 'ok';
}
