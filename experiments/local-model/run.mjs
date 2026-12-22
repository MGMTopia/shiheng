// Compares the offline parser with small local models on the same gold set.
// The model plugs into the app's own readMealText(), so prompt, validation and fallback match the app.
// Usage (from this folder):
//   node run.mjs offline
//   node run.mjs <hf-model-id> <dtype>      e.g. onnx-community/Qwen2.5-0.5B-Instruct int8
import { registerHooks } from 'node:module';
import { DatabaseSync } from 'node:sqlite';
import { mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { cases } from './cases.mjs';

const mobile = fileURLToPath(new URL('../../mobile/', import.meta.url));
const sourceRoot = pathToFileURL(`${mobile}src/`).href;
registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier.startsWith('@/')) return { shortCircuit: true, url: `${sourceRoot}${specifier.slice(2)}.ts` };
    return nextResolve(specifier, context);
  },
});

const { readMealText } = await import(`${sourceRoot}domain/system-meal.ts`);
const { createSqliteFoodRepository } = await import(`${sourceRoot}data/sqlite-food-repository.ts`);
const db = new DatabaseSync(`${mobile}assets/catalog/foods.db`, { readOnly: true });
const foods = createSqliteFoodRepository({
  all: (sql, params = []) => (params.length ? db.prepare(sql).all(...params) : db.prepare(sql).all()),
  first: (sql, params = []) => (params.length ? db.prepare(sql).get(...params) : db.prepare(sql).get()) ?? undefined,
});

const norm = (text) => String(text).normalize('NFKC').toLowerCase().replace(/[\p{P}\s]+/gu, '');

function score(expected, items) {
  const used = new Set();
  let hit = 0;
  let clean = 0;
  let gramsOk = 0;
  let gramsWanted = 0;
  for (const want of expected) {
    const names = want.filter((value) => typeof value === 'string').map(norm);
    const grams = want.find((value) => typeof value === 'number');
    if (grams) gramsWanted += 1;
    const index = items.findIndex((item, i) => !used.has(i) && [item.nameZh, item.nameEn].some((name) => {
      const got = norm(name ?? '');
      return got && names.some((n) => got.includes(n) || n.includes(got));
    }));
    if (index < 0) continue;
    used.add(index);
    hit += 1;
    // Clean: the name is the food itself, not the food plus filler words (至多多两个字符).
    if ([items[index].nameZh, items[index].nameEn].some((name) => {
      const got = norm(name ?? '');
      return got && names.some((n) => got === n || n.includes(got) || (got.includes(n) && got.length - n.length <= 2));
    })) clean += 1;
    if (grams && !items[index].estimatedAmount && items[index].grams === grams) gramsOk += 1;
  }
  const extra = items.length - used.size;
  const exact = hit === expected.length && extra === 0 && gramsOk === gramsWanted;
  return { hit, clean, missed: expected.length - hit, extra, gramsOk, gramsWanted, exact, exactClean: exact && clean === expected.length };
}

let lastReply = '';

// A short few-shot prompt for small models. Output keys match the app's system-model contract,
// so the app's own validation (heard must appear in the sentence, grams must be stated) still applies.
const COMPACT_SYSTEM = `You extract foods the speaker actually ate from one meal sentence (Chinese, English or mixed).
Output only JSON: {"meal": "breakfast"|"lunch"|"dinner"|"snack"|null, "items": [{"heard": exact words from the sentence naming the food, "zh": Chinese name, "en": English name, "mass": grams or ml only if a number with 克/g/ml is said else null, "scope": "personal"}]}
Split foods said one after another. Drop fillers, counts and containers from names. Skip foods not eaten, eaten by others, or only planned.`;
const SHOTS = [
  ['早餐白米饭西兰花水煮蛋', { meal: 'breakfast', items: [
    { heard: '白米饭', zh: '白米饭', en: 'white rice', mass: null, scope: 'personal' },
    { heard: '西兰花', zh: '西兰花', en: 'broccoli', mass: null, scope: 'personal' },
    { heard: '水煮蛋', zh: '水煮蛋', en: 'boiled egg', mass: null, scope: 'personal' }] }],
  ['午饭牛肉面200克，可乐没喝，孩子吃了薯条', { meal: 'lunch', items: [
    { heard: '牛肉面200克', zh: '牛肉面', en: 'beef noodles', mass: 200, scope: 'personal' }] }],
  ['I had a bowl of laksa and 2 spring rolls, skipped dessert', { meal: null, items: [
    { heard: 'laksa', zh: '叻沙', en: 'laksa', mass: null, scope: 'personal' },
    { heard: 'spring rolls', zh: '春卷', en: 'spring roll', mass: null, scope: 'personal' }] }],
];
function compactMessages(appPrompt) {
  const text = JSON.parse(appPrompt.slice(appPrompt.lastIndexOf('Meal text: ') + 'Meal text: '.length));
  return [
    { role: 'system', content: COMPACT_SYSTEM },
    ...SHOTS.flatMap(([q, a]) => [{ role: 'user', content: q }, { role: 'assistant', content: JSON.stringify(a) }]),
    { role: 'user', content: text },
  ];
}
async function loadModel(id, dtype) {
  const { AutoTokenizer, AutoModelForCausalLM, env } = await import('@huggingface/transformers');
  env.cacheDir = fileURLToPath(new URL('./models/', import.meta.url));
  const started = performance.now();
  const tokenizer = await AutoTokenizer.from_pretrained(id);
  const model = await AutoModelForCausalLM.from_pretrained(id, { dtype, device: 'cpu' });
  const loadMs = performance.now() - started;
  const read = async (prompt) => {
    const messages = promptStyle === 'compact' ? compactMessages(prompt) : [{ role: 'user', content: prompt }];
    const text = tokenizer.apply_chat_template(messages, {
      tokenize: false, add_generation_prompt: true, enable_thinking: false,
    });
    const inputs = tokenizer(text, { add_special_tokens: false });
    const output = await model.generate({ ...inputs, max_new_tokens: 512, do_sample: false });
    const generated = output.slice(null, [inputs.input_ids.dims[1], null]);
    const reply = tokenizer.batch_decode(generated, { skip_special_tokens: true })[0];
    lastReply = reply.replace(/<think>[\s\S]*?<\/think>/g, '').trim();
    return { status: 'ready', text: lastReply };
  };
  return { read, loadMs };
}

const [target = 'offline', dtype = 'int8', promptStyle = 'compact', limit] = process.argv.slice(2);
const model = target === 'offline' ? null : await loadModel(target, dtype);
const rows = [];
for (const [language, text, expected] of cases.slice(0, limit ? Number(limit) : undefined)) {
  lastReply = '';
  const started = performance.now();
  const draft = await readMealText(text, language, model?.read, foods.mealTerms);
  const ms = performance.now() - started;
  const result = score(expected, draft.result.items);
  rows.push({ language, text, ms: Math.round(ms), source: draft.source, raw: lastReply, got: draft.result.items.map((item) => item.nameZh + (item.estimatedAmount ? '' : ` ${item.grams}g`)), ...result });
}

const sum = (key) => rows.reduce((total, row) => total + row[key], 0);
const expectedItems = cases.reduce((total, row) => total + row[2].length, 0);
const times = rows.map((row) => row.ms).sort((a, b) => a - b);
const summary = {
  target, dtype: model ? dtype : undefined, prompt: model ? promptStyle : undefined, cases: rows.length,
  exactSentences: rows.filter((row) => row.exact).length,
  exactAndClean: rows.filter((row) => row.exactClean).length,
  cleanNames: `${sum('clean')}/${expectedItems}`,
  recall: `${sum('hit')}/${expectedItems}`, extraItems: sum('extra'), grams: `${sum('gramsOk')}/${sum('gramsWanted')}`,
  fellBackToOffline: model ? rows.filter((row) => row.source === 'offline').length : undefined,
  loadMs: model ? Math.round(model.loadMs) : undefined,
  medianMs: times[Math.floor(times.length / 2)], maxMs: times.at(-1),
  byLanguage: Object.fromEntries(['zh', 'en'].map((lang) => [lang, `${rows.filter((row) => row.language === lang && row.exactClean).length}/${rows.filter((row) => row.language === lang).length}`])),
};
for (const row of rows) console.log(`${row.exactClean ? '✓' : row.exact ? '~' : '✗'} ${row.ms}ms ${row.source} | ${row.text} → ${row.got.join(' / ')}`);
console.log(JSON.stringify(summary, null, 1));
mkdirSync(new URL('./results/', import.meta.url), { recursive: true });
writeFileSync(new URL(`./results/${target.replace(/[^\w.-]+/g, '_')}${model ? `-${dtype}-${promptStyle}` : ''}.json`, import.meta.url), JSON.stringify({ summary, rows }, null, 1));
