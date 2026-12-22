import { Platform } from 'react-native';

type SpeechResult = { ok: true; texts: string[] } | { ok: false; reason: 'unavailable' | 'denied' | 'cancelled' };
const MAX_TRANSCRIPTS = 3;

function transcripts(values: unknown[]): SpeechResult {
  const texts = [...new Set(values.flatMap((value) => typeof value === 'string' && value.trim() ? [value.trim()] : []))].slice(0, MAX_TRANSCRIPTS);
  return texts.length ? { ok: true, texts } : { ok: false, reason: 'cancelled' };
}

type BrowserSpeech = {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: ((event: { error?: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
};

function browserRecognition(): (new () => BrowserSpeech) | null {
  if (Platform.OS !== 'web' || typeof window === 'undefined') return null;
  const host = window as Window & { SpeechRecognition?: new () => BrowserSpeech; webkitSpeechRecognition?: new () => BrowserSpeech };
  return host.SpeechRecognition ?? host.webkitSpeechRecognition ?? null;
}

export async function listenOnce(language: 'zh' | 'en'): Promise<SpeechResult> {
  const Recognition = browserRecognition();
  if (Recognition) {
    return new Promise((resolve) => {
      const recognition = new Recognition();
      recognition.lang = language === 'en' ? 'en-AU' : 'zh-CN';
      recognition.interimResults = false;
      recognition.maxAlternatives = MAX_TRANSCRIPTS;
      let settled = false;
      const finish = (result: SpeechResult) => {
        if (settled) return;
        settled = true;
        resolve(result);
      };
      recognition.onresult = (event) => {
        finish(transcripts(Array.from(event.results[0] ?? [], (result) => result.transcript)));
      };
      recognition.onerror = (event) => {
        finish({ ok: false, reason: event.error === 'not-allowed' ? 'denied' : 'unavailable' });
      };
      recognition.onend = () => finish({ ok: false, reason: 'cancelled' });
      try {
        recognition.start();
      } catch {
        finish({ ok: false, reason: 'unavailable' });
      }
    });
  }

  if (Platform.OS === 'android') {
    try {
      const IntentLauncher = await import('expo-intent-launcher');
      const result = await IntentLauncher.startActivityAsync('android.speech.action.RECOGNIZE_SPEECH', {
        extra: {
          'android.speech.extra.LANGUAGE_MODEL': 'free_form',
          'android.speech.extra.LANGUAGE': language === 'en' ? 'en-AU' : 'zh-CN',
          'android.speech.extra.MAX_RESULTS': MAX_TRANSCRIPTS,
          'android.speech.extra.PROMPT': language === 'en' ? 'Say what you ate' : '说出你吃了什么',
        },
      });
      const extra = result.extra as { 'android.speech.extra.RESULTS'?: string[] } | undefined;
      if (result.resultCode !== IntentLauncher.ResultCode.Success) return { ok: false, reason: 'cancelled' };
      const values = extra?.['android.speech.extra.RESULTS'];
      return transcripts(Array.isArray(values) ? values : []);
    } catch {
      return { ok: false, reason: 'unavailable' };
    }
  }

  return { ok: false, reason: 'unavailable' };
}
