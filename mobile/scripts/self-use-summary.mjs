// Summarises a self-use timing log (docs/templates/self-use-log.md) by language and scenario.
// Usage: pnpm self-use:summary <path-to-csv>
import { readFileSync } from 'node:fs';

const TARGETS = {
  favourite: 10,
  'reuse-meal': 10,
  single: 15,
  'mixed-dish': 30,
  'first-multi': 45,
};

function parseCsv(text) {
  const rows = [];
  let row = [];
  let field = '';
  let quoted = false;
  for (let i = 0; i < text.length; i += 1) {
    const char = text[i];
    if (quoted) {
      if (char === '"' && text[i + 1] === '"') { field += '"'; i += 1; }
      else if (char === '"') quoted = false;
      else field += char;
    } else if (char === '"') quoted = true;
    else if (char === ',') { row.push(field); field = ''; }
    else if (char === '\n' || char === '\r') {
      if (char === '\r' && text[i + 1] === '\n') i += 1;
      row.push(field); field = '';
      if (row.some((cell) => cell.trim())) rows.push(row);
      row = [];
    } else field += char;
  }
  row.push(field);
  if (row.some((cell) => cell.trim())) rows.push(row);
  return rows;
}

function quantile(sorted, q) {
  if (!sorted.length) return null;
  const index = Math.min(sorted.length - 1, Math.ceil(q * sorted.length) - 1);
  return sorted[Math.max(0, index)];
}

export function summarise(text) {
  const [header, ...body] = parseCsv(text.replace(/^\uFEFF/, ''));
  const col = Object.fromEntries(header.map((name, index) => [name.trim(), index]));
  for (const name of ['date', 'language', 'scenario', 'seconds', 'completed', 'corrections']) {
    if (!(name in col)) throw new Error(`missing column: ${name}`);
  }
  const problems = [];
  const groups = new Map();
  const days = new Set();
  body.forEach((cells, index) => {
    const get = (name) => (cells[col[name]] ?? '').trim();
    const line = index + 2;
    const language = get('language');
    const scenario = get('scenario');
    const seconds = Number(get('seconds'));
    const completed = get('completed').toLowerCase();
    if (!['zh', 'en'].includes(language)) problems.push(`line ${line}: language must be zh or en`);
    if (!(scenario in TARGETS)) problems.push(`line ${line}: unknown scenario "${scenario}"`);
    if (!Number.isFinite(seconds) || seconds < 0) problems.push(`line ${line}: seconds must be a number`);
    if (!['y', 'n'].includes(completed)) problems.push(`line ${line}: completed must be y or n`);
    if (problems.some((problem) => problem.startsWith(`line ${line}:`))) return;
    days.add(get('date'));
    const key = `${language}\t${scenario}`;
    const group = groups.get(key) ?? { language, scenario, all: [], done: [], corrections: 0, failures: new Map() };
    group.all.push(seconds);
    if (completed === 'y') group.done.push(seconds);
    group.corrections += Number(get('corrections')) || 0;
    const failure = 'failure' in col ? get('failure') : '';
    if (completed !== 'y' || failure) {
      const reason = failure || '(no reason given)';
      group.failures.set(reason, (group.failures.get(reason) ?? 0) + 1);
    }
    groups.set(key, group);
  });
  const results = [...groups.values()]
    .sort((a, b) => a.language.localeCompare(b.language) || Object.keys(TARGETS).indexOf(a.scenario) - Object.keys(TARGETS).indexOf(b.scenario))
    .map((group) => {
      const done = [...group.done].sort((a, b) => a - b);
      const target = TARGETS[group.scenario];
      return {
        language: group.language,
        scenario: group.scenario,
        attempts: group.all.length,
        completed: done.length,
        medianSeconds: quantile(done, 0.5),
        p90Seconds: quantile(done, 0.9),
        targetSeconds: target,
        withinTarget: done.filter((seconds) => seconds <= target).length,
        correctionsPerAttempt: group.all.length ? Number((group.corrections / group.all.length).toFixed(2)) : 0,
        failures: Object.fromEntries(group.failures),
      };
    });
  return { days: days.size, rows: body.length, problems, results };
}

if (process.argv[1] && import.meta.url.endsWith(process.argv[1].replace(/\\/g, '/').split('/').pop())) {
  const file = process.argv[2];
  if (!file) {
    console.error('Usage: pnpm self-use:summary <path-to-csv>');
    process.exit(2);
  }
  const summary = summarise(readFileSync(file, 'utf8'));
  console.log(`${summary.rows} records over ${summary.days} day(s)`);
  for (const problem of summary.problems) console.log(`! ${problem}`);
  console.log('lang  scenario     done/all  median  p90  target  within  corr/attempt  failures');
  for (const r of summary.results) {
    const failures = Object.entries(r.failures).map(([reason, count]) => `${reason}×${count}`).join('; ');
    console.log([
      r.language.padEnd(4),
      r.scenario.padEnd(12),
      `${r.completed}/${r.attempts}`.padStart(8),
      String(r.medianSeconds ?? '-').padStart(6),
      String(r.p90Seconds ?? '-').padStart(4),
      `≤${r.targetSeconds}s`.padStart(6),
      `${r.withinTarget}/${r.completed}`.padStart(6),
      String(r.correctionsPerAttempt).padStart(13),
      ` ${failures}`,
    ].join('  '));
  }
  if (summary.problems.length) process.exit(1);
}
