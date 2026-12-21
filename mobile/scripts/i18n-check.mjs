/**
 * Check zh/en message keys and scan UI files for leftover hardcoded Chinese.
 * A file that already calls useI18n is still scanned line by line.
 */
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { registerHooks } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = dirname(fileURLToPath(import.meta.url));
const mobileRoot = join(root, '..');
const sourceRoot = pathToFileURL(`${mobileRoot}/src/`).href;

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier.startsWith('@/')) {
      return { shortCircuit: true, url: `${sourceRoot}${specifier.slice(2)}.ts` };
    }
    return nextResolve(specifier, context);
  },
});

const { assertMessageCatalog } = await import('../src/i18n/messages.ts');
const catalogErrors = assertMessageCatalog();
if (catalogErrors.length) {
  console.error(catalogErrors.join('\n'));
  process.exit(1);
}

/** Explicit exceptions: language chip, brand, bilingual copy keys, catalog field names. */
const LINE_ALLOW = [
  { pattern: /中文/, reason: 'language chip label' },
  { pattern: /食衡/, reason: 'brand name' },
  { pattern: /nameZh/, reason: 'catalog or form field, not UI chrome' },
  { pattern: /weeklyTitle/, reason: 'maps stored Chinese weekly titles to message keys' },
  { pattern: /zh:\s*'/, reason: 'explicit bilingual zh/en pair' },
  { pattern: /EXAMPLES_ZH/, reason: 'Chinese example sentences for Chinese mode' },
  { pattern: /[\u4e00-\u9fff].*:\s*(?:['"`]|t\(|copy\.)/, reason: 'maps a stored Chinese service message to English' },
  { pattern: /language === 'en'/, reason: 'line already branches on language' },
  { pattern: /language === \"en\"/, reason: 'line already branches on language' },
  { pattern: /[\u4e00-\u9fff].*:\s*'[^']*[A-Za-z]/, reason: 'Chinese key with English display value' },
  { pattern: /includes\(['"][^'"]*[\u4e00-\u9fff]/, reason: 'detects a stored Chinese error before translating it' },
  { pattern: /match\(/, reason: 'parses a stored Chinese service or validation message' },
  { pattern: /=== ['"][^'"]*[\u4e00-\u9fff]/, reason: 'compares a stored Chinese validation or portion label' },
  { pattern: /\|\| ['"]其他['"]/, reason: 'internal grouping key displayed through copy.other' },
  { pattern: /replaceAll\(['"][^'"]*[\u4e00-\u9fff]/, reason: 'rewrites a stored Chinese pack title' },
];

function walk(dir, files = []) {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) walk(path, files);
    else if (/\.(tsx|ts)$/.test(name)) files.push(path);
  }
  return files;
}

function isComment(line) {
  const trimmed = line.trim();
  return trimmed.startsWith('//') || trimmed.startsWith('*') || trimmed.startsWith('/*');
}

export function findHardcodedChinese(text, rel = 'memory') {
  const leftovers = [];
  let zhCopyDepth = 0;
  let zhExamples = false;
  text.split(/\n/).forEach((line, index) => {
    if (/EXAMPLES_ZH/.test(line)) zhExamples = true;
    if (zhExamples && /];/.test(line)) zhExamples = false;
    if (zhExamples) return;
    if (/language === 'en'\s*\?/.test(line) || /language === \"en\"\s*\?/.test(line)) {
      zhCopyDepth = 0;
    }
    if (/\}\s*:\s*\{/.test(line) || /:\s*\{/.test(line) && /language === 'en'/.test(text.split(/\n/)[Math.max(0, index - 1)] ?? '')) {
      zhCopyDepth = 1;
    }
    if (zhCopyDepth > 0) {
      zhCopyDepth += (line.match(/\{/g) ?? []).length;
      zhCopyDepth -= (line.match(/\}/g) ?? []).length;
      if (zhCopyDepth < 0) zhCopyDepth = 0;
    }
    if (!/[\u4e00-\u9fff]/.test(line)) return;
    if (isComment(line)) return;
    if (LINE_ALLOW.some((item) => item.pattern.test(line))) return;
    if (zhCopyDepth > 0) return;
    if (/language === 'zh'/.test(line)) return;
    leftovers.push(`${rel}:${index + 1}: ${line.trim()}`);
  });
  return leftovers;
}

if (process.argv.includes('--self-test')) {
  const counterexample = `
import { useI18n } from '@/i18n/use-i18n';
export default function Broken() {
  const { t } = useI18n();
  return <Text>保存</Text>;
}
`;
  const found = findHardcodedChinese(counterexample, 'counterexample.tsx');
  if (!found.length) {
    console.error('i18n self-test failed: hardcoded Chinese button was not detected');
    process.exit(1);
  }
  console.log('i18n self-test passed');
  process.exit(0);
}

const leftovers = [];
for (const file of [...walk(join(mobileRoot, 'src', 'app')), ...walk(join(mobileRoot, 'src', 'components'))]) {
  const text = readFileSync(file, 'utf8');
  const rel = relative(mobileRoot, file).replaceAll('\\', '/');
  leftovers.push(...findHardcodedChinese(text, rel));
}

if (leftovers.length) {
  console.error('Hardcoded Chinese still present in UI files:');
  console.error(leftovers.slice(0, 120).join('\n'));
  process.exit(1);
}

console.log('i18n check passed');
