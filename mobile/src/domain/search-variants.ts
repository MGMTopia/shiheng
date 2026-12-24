/**
 * Search tolerance. Traditional characters are always folded to simplified.
 * Everyday alternative names and one spelling fix for English words are only
 * tried when the query as typed finds nothing, so they never add noise to
 * searches that already work.
 */

/** Traditional → simplified for characters that appear in food names. */
const TRADITIONAL =
  '雞鸡麵面飯饭蝦虾魚鱼豬猪湯汤燒烧滷卤鹵卤餃饺餅饼腸肠雜杂醬酱蔥葱薑姜蘿萝蔔卜蘋苹燉炖煉炼鮮鲜鴨鸭鵝鹅蠔蚝魷鱿鰻鳗鱈鳕鮭鲑鱸鲈鯉鲤鯛鲷絲丝條条盤盘個个隻只點点麥麦穀谷糧粮熱热涼凉鹹咸黃黄紅红綠绿藍蓝飲饮膽胆腦脑臟脏腎肾鍋锅爐炉燴烩燜焖釀酿醃腌漬渍筍笋莧苋檸柠鳳凤龍龙棗枣櫻樱糰团圓圆餛馄飩饨貼贴捲卷臘腊鹽盐麩麸麪面漿浆樂乐優优蠣蛎鮑鲍參参歐欧義义韓韩臺台灣湾廣广東东蘇苏揚扬雙双層层營营養养蛋蛋粿粿餚肴饅馒頭头頓顿嚐尝買买賣卖燙烫鬆松凍冻淨净館馆廳厅鍋锅煲煲鏟铲雲云吞吞腩腩鱔鳝鰂鲫鯽鲫蝨虱蠶蚕蟶蛏螺螺蜆蚬鴿鸽鵪鹌鶉鹑驢驴羶膻腿腿豐丰塊块們们與与會会頸颈翅翅爪爪蹄蹄筋筋糉粽粽粽燕燕窩窝銀银耳耳蓮莲藕藕菱菱荸荸薺荠芋芋蘆芦筍笋蕹蕹菜菜韮韭芥芥蘭兰椰椰濃浓縮缩奶奶綿绵飄飘飽饱餓饿鍾钟劍剑傳传統统風风蟲虫';
const TO_SIMPLE = new Map<string, string>();
for (let i = 0; i + 1 < TRADITIONAL.length; i += 2) {
  if (TRADITIONAL[i] !== TRADITIONAL[i + 1]) TO_SIMPLE.set(TRADITIONAL[i], TRADITIONAL[i + 1]);
}

export function toSimplified(text: string): string {
  let out = '';
  for (const ch of text) out += TO_SIMPLE.get(ch) ?? ch;
  return out;
}

/**
 * Everyday names → the name the library uses. Only one direction is needed when
 * the library has the right-hand form; two-way pairs list both.
 */
const ALTERNATES: [string, string][] = [
  ['蕃茄', '番茄'], ['西蓝花', '西兰花'], ['宫爆', '宫保'], ['可口可乐', '可乐'], ['百事可乐', '可乐'],
  ['优格', '酸奶'], ['优酪乳', '酸奶'], ['洋芋', '土豆'], ['波霸', '珍珠'], ['起司', '芝士'],
  ['凤梨', '菠萝'], ['花菜', '花椰菜'], ['包菜', '卷心菜'], ['圆白菜', '卷心菜'], ['高丽菜', '卷心菜'],
  ['红萝卜', '胡萝卜'], ['青瓜', '黄瓜'], ['芫荽', '香菜'], ['米线', '米粉'], ['苞米', '玉米'],
  ['抄手', '馄饨'], ['馄饨', '云吞'], ['云吞', '馄饨'], ['水饺', '饺子'], ['奇异果', '猕猴桃'],
  ['猕猴桃', '奇异果'], ['鳄梨', '牛油果'], ['鲑鱼', '三文鱼'], ['山芋', '红薯'], ['茭瓜', '西葫芦'],
  ['生抽', '酱油'], ['老抽', '酱油'], ['尖椒', '青椒'],
  ['coke', 'cola'], ['soda', 'soft drink'], ['courgette', 'zucchini'], ['cilantro', 'coriander'],
  ['scallion', 'spring onion'], ['ketchup', 'tomato sauce'], ['fries', 'chips'], ['cookies', 'biscuit'],
  ['cookie', 'biscuit'], ['biscuits', 'cookie'], ['candy', 'lolly'], ['lollies', 'lolly'],
  ['ground beef', 'mince'], ['bell pepper', 'capsicum'], ['kumara', 'sweet potato'],
  ['oatmeal', 'porridge'], ['porridge', 'oatmeal'], ['full cream', 'whole milk'], ['aubergine', 'eggplant'],
  ['yogurt', 'yoghurt'], ['omelet', 'omelette'],
];

/** The query as typed, plus its simplified form when it has traditional characters. */
export function searchQueryVariants(query: string): string[] {
  const raw = query.trim();
  const simple = toSimplified(raw);
  return simple === raw ? [raw] : [raw, simple];
}

/** The query with an everyday name swapped for the library's name; empty when none applies. */
export function alternateQueries(query: string): string[] {
  const lower = toSimplified(query.trim()).toLowerCase();
  const out: string[] = [];
  for (const [from, to] of ALTERNATES) {
    if (!lower.includes(from)) continue;
    const swapped = /[a-z]/.test(from)
      ? lower.replace(new RegExp(`\\b${from}\\b`, 'g'), to)
      : lower.split(from).join(to);
    if (swapped !== lower && !out.includes(swapped)) out.push(swapped);
  }
  return out;
}

function editDistance(a: string, b: string, max: number): number {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let prev2: number[] = [];
  let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i += 1) {
    const row = [i];
    let best = i;
    for (let j = 1; j <= b.length; j += 1) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      let value = Math.min(prev[j] + 1, row[j - 1] + 1, prev[j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) value = Math.min(value, prev2[j - 2] + 1);
      row.push(value);
      best = Math.min(best, value);
    }
    if (best > max) return max + 1;
    prev2 = prev;
    prev = row;
  }
  return prev[b.length];
}

/**
 * Fixes English words that are not in the library's vocabulary: a plural "s",
 * then the most common word within one edit (two for words of 7+ letters).
 * Returns undefined when nothing needed or could be fixed.
 */
export function correctSpelling(query: string, vocabulary: Map<string, number>): string | undefined {
  let changed = false;
  const fixed = query.toLowerCase().replace(/[a-z]{4,}/g, (word) => {
    if (vocabulary.has(word)) return word;
    if (word.endsWith('s') && vocabulary.has(word.slice(0, -1))) { changed = true; return word.slice(0, -1); }
    const max = word.length >= 7 ? 2 : 1;
    let best: string | undefined;
    let bestDistance = max + 1;
    let bestCount = 0;
    for (const [candidate, count] of vocabulary) {
      if (Math.abs(candidate.length - word.length) > max) continue;
      const distance = editDistance(word, candidate, max);
      if (distance < bestDistance || (distance === bestDistance && count > bestCount)) {
        best = candidate;
        bestDistance = distance;
        bestCount = count;
      }
    }
    if (!best || bestDistance > max) return word;
    changed = true;
    return best;
  });
  return changed ? fixed : undefined;
}

/** Counts English words (3+ letters) in food names, for correctSpelling. */
export function buildVocabulary(names: Iterable<string>): Map<string, number> {
  const words = new Map<string, number>();
  for (const name of names) {
    for (const word of name.toLowerCase().match(/[a-z]{3,}/g) ?? []) words.set(word, (words.get(word) ?? 0) + 1);
  }
  return words;
}

/**
 * Runs a search as typed; when it finds nothing, tries alternative names, then
 * (for English) one spelling fix. `vocabulary` is built only when needed.
 */
export function searchWithTolerance<Q extends { query?: string }, R>(
  options: Q,
  searchOnce: (options: Q) => R[],
  vocabulary: () => Map<string, number>,
): R[] {
  const hits = searchOnce(options);
  const typed = options.query?.trim() ?? '';
  if (hits.length || !typed) return hits;
  for (const alternate of alternateQueries(typed)) {
    const found = searchOnce({ ...options, query: alternate });
    if (found.length) return found;
  }
  for (const shorter of shorterChineseQueries(typed)) {
    const found = searchOnce({ ...options, query: shorter });
    if (found.length) return found;
  }
  if (!/[a-z]{4,}/i.test(typed)) return hits;
  const corrected = correctSpelling(typed, vocabulary());
  return corrected ? searchOnce({ ...options, query: corrected }) : hits;
}

/**
 * For a Chinese dish name the library lacks, the same name with leading words
 * dropped, longest first: 酸辣土豆丝 → 辣土豆丝 → 土豆丝, 红烧排骨 → … → 排骨.
 * The head of a Chinese dish name is usually the flavour or method; the tail is
 * what it is. Stops at two characters.
 */
export function shorterChineseQueries(query: string): string[] {
  const text = toSimplified(query.trim());
  if (!/^[\u4e00-\u9fff]{3,12}$/.test(text)) return [];
  const out: string[] = [];
  for (let start = 1; text.length - start >= 2; start += 1) out.push(text.slice(start));
  return out;
}
