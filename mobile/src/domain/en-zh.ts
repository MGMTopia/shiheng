import { EXTRA_IGNORE, EXTRA_PHRASES, EXTRA_WORDS } from '@/domain/en-zh-extra';

const PHRASES: [string, string][] = ([
  ['breakfast cereal', '早餐麦片'],
  ['protein drink', '蛋白饮料'],
  ['protein powder', '蛋白粉'],
  ['meal replacement drink', '代餐饮料'],
  ['oral supplement drink', '口服营养补充饮料'],
  ['intense sweetener', '高倍甜味剂'],
  ['sandwich or roll', '三明治或卷'],
  ['pasta dish', '意面餐'],
  ['ready meal', '即食餐'],
  ['ice cream', '冰淇淋'],
  ['soft drink', '汽水'],
  ['fruit drink', '果汁饮料'],
  ['soy beverage', '豆奶'],
  ['meat alternative', '素肉'],
  ['mixed vegetables', '混合蔬菜'],
  ['sweet potato', '红薯'],
  ['beverage base', '冲调饮料粉'],
  ['margarine spread', '人造黄油'],
  ['stir-fry', '炒菜'],
  ['stir fry', '炒菜'],
  ['custard apple', '番荔枝'],
  ['apple juice', '苹果汁'],
  ['orange juice', '橙汁'],
  ['fruit juice', '果汁'],
  ['almond milk', '杏仁奶'],
  ['soy milk', '豆奶'],
  ['oat milk', '燕麦奶'],
  ['coconut milk', '椰奶'],
  ['coconut cream', '椰浆'],
  ['greek yoghurt', '希腊酸奶'],
  ['greek yogurt', '希腊酸奶'],
  ['olive oil', '橄榄油'],
  ['vegetable oil', '植物油'],
  ['peanut butter', '花生酱'],
  ['almond butter', '杏仁酱'],
  ['fish sauce', '鱼露'],
  ['soy sauce', '酱油'],
  ['tomato sauce', '番茄酱'],
  ['hot sauce', '辣椒酱'],
  ['cream based sauce', '奶油酱'],
  ['gravy sauce', '肉汁'],
  ['tomato based sauce', '番茄酱汁'],
  ['chicken breast', '鸡胸肉'],
  ['chicken thigh', '鸡腿肉'],
  ['chicken wing', '鸡翅'],
  ['beef mince', '牛肉末'],
  ['pork mince', '猪肉末'],
  ['lamb mince', '羊肉末'],
  ['brown rice', '糙米'],
  ['white rice', '白米饭'],
  ['rice noodle', '河粉'],
  ['egg noodle', '鸡蛋面'],
  ['wheat noodle', '麦面'],
  ['wholemeal bread', '全麦面包'],
  ['white bread', '白面包'],
  ['bao bun', '包'],
  ['applesauce', '苹果泥'],
  ['apple sauce', '苹果泥'],
  ['toffee coated', '拖肥涂层'],
  ['not further defined', '未细分'],
  ['no added fat', '未加油'],
  ['no added sugar', '未加糖'],
  ['added sugar', '加糖'],
  ['added fat', '加油'],
  ['lactose free', '无乳糖'],
  ['gluten free', '无麸质'],
  ['reduced fat', '低脂'],
  ['low fat', '低脂'],
  ['full cream', '全脂'],
  ['regular fat', '全脂'],
  ['meatball or rissole', '肉丸'],
  ['ice confection', '冰品'],
  ['infant food', '婴儿食品'],
  ['dairy blend', '乳脂混合'],
  ['chilli (chili)', '辣椒'],
  ['shark (flake)', '鲨鱼肉'],
  ['squid or calamari', '鱿鱼'],
  ['mixed seafood', '海鲜拼盘'],
  ['mixed berry', '混合浆果'],
  ['dairy dessert', '奶制甜品'],
  ['gnocchi dish', '意大利团子餐'],
  ['bassa (basa)', '巴沙鱼'],
  ['brussels sprout', '球芽甘蓝'],
  ['hot dog', '热狗'],
  ['blue grenadier (hoki)', '蓝尖尾无须鳕'],
  ['lobster or crayfish', '龙虾'],
  ['tarte tatin', '倒置苹果塔'],
  ...EXTRA_PHRASES,
] as [string, string][]).sort((a, b) => b[0].length - a[0].length);

const WORDS: Record<string, string> = {
  beef: '牛肉', pork: '猪肉', lamb: '羊肉', veal: '小牛肉', chicken: '鸡肉', turkey: '火鸡',
  duck: '鸭肉', fish: '鱼', salmon: '三文鱼', tuna: '金枪鱼', prawn: '虾', shrimp: '虾',
  kangaroo: '袋鼠肉', goat: '山羊', sausage: '香肠', bacon: '培根', ham: '火腿', meat: '肉',
  egg: '蛋', eggs: '蛋', tofu: '豆腐',
  bread: '面包', biscuit: '饼干', cake: '蛋糕', muffin: '玛芬', pastry: '油酥点心', pie: '派',
  pizza: '披萨', pasta: '意面', noodle: '面条', noodles: '面条', rice: '米饭', porridge: '粥',
  flour: '面粉', muesli: '穆兹利', oats: '燕麦', oat: '燕麦', cereal: '麦片',
  potato: '土豆', pumpkin: '南瓜', carrot: '胡萝卜', cabbage: '卷心菜', tomato: '番茄',
  mushroom: '蘑菇', bean: '豆', beans: '豆', salad: '沙拉', vegetable: '蔬菜', vegetables: '蔬菜',
  apple: '苹果', pear: '梨', banana: '香蕉', orange: '橙子', grape: '葡萄', mango: '芒果',
  fruit: '水果', coconut: '椰子', avocado: '牛油果', peach: '桃', pineapple: '菠萝',
  milk: '牛奶', yoghurt: '酸奶', yogurt: '酸奶', cheese: '奶酪', cream: '奶油', butter: '黄油',
  custard: '蛋奶冻', pudding: '布丁',
  soup: '汤', sauce: '酱', curry: '咖喱', casserole: '焗菜', stew: '炖菜',
  sandwich: '三明治', hamburger: '汉堡', sushi: '寿司', burger: '汉堡', wrap: '卷饼',
  coffee: '咖啡', tea: '茶', juice: '果汁', wine: '葡萄酒', beer: '啤酒', cider: '苹果酒',
  beverage: '饮料', drink: '饮料', water: '水', cordial: '浓缩果汁', smoothie: '果昔',
  chocolate: '巧克力', confectionery: '糖果', bar: '棒',
  oil: '油', dip: '蘸酱', nut: '坚果', nuts: '坚果', peanut: '花生', almond: '杏仁',
  grilled: '烤', baked: '烤', fried: '炸', boiled: '煮', steamed: '蒸', roasted: '烤',
  poached: '水波', scrambled: '炒', mashed: '泥', dried: '干', canned: '罐头',
  frozen: '冷冻', raw: '生', cooked: '熟', toasted: '烤', stewed: '炖', smoked: '熏',
  commercial: '市售', homemade: '自制', takeaway: '外卖', restaurant: '餐馆',
  plain: '原味', flavoured: '调味', flavored: '调味', sweetened: '加糖', unsweetened: '无糖',
  salted: '咸', unsalted: '无盐', lean: '瘦', organic: '有机', fresh: '鲜',
  wholemeal: '全麦', wholegrain: '全谷', white: '白', brown: '糙', wheat: '小麦', soy: '大豆',
  rump: '臀肉', loin: '里脊', mince: '肉末', steak: '肉排', breast: '胸肉', thigh: '腿肉',
  wing: '翅', fillet: '鱼排',
  sugar: '糖', salt: '盐', honey: '蜂蜜', jam: '果酱',
  instant: '方便', drained: '沥干', powdered: '粉', powder: '粉', flakes: '片',
  alcoholic: '含酒精', coated: '裹层', crumble: '酥粒', gravy: '肉汁',
  spinach: '菠菜', lettuce: '生菜', broccoli: '西兰花', onion: '洋葱', garlic: '蒜',
  capsicum: '青椒', cucumber: '黄瓜', eggplant: '茄子', corn: '玉米', pea: '豌豆', peas: '豌豆',
  strawberry: '草莓', blueberry: '蓝莓', watermelon: '西瓜',
  barramundi: '澳洲肺鱼', crab: '蟹', lentil: '小扁豆', chickpea: '鹰嘴豆',
  dumpling: '饺子', wonton: '云吞', bun: '包', toast: '吐司',
  latte: '拿铁', espresso: '浓缩咖啡', milkshake: '奶昔',
  mayonnaise: '蛋黄酱', vinegar: '醋', dressing: '沙拉酱',
  lasagne: '千层面', kebab: '烤肉串',
  pancake: '煎饼', doughnut: '甜甜圈', cookie: '曲奇',
  jelly: '果冻', cocoa: '可可', snack: '零食',
  supplement: '补充剂', soda: '汽水', broth: '高汤',
  loaf: '条', roll: '卷', spread: '抹酱', seed: '籽', starch: '淀粉',
  slice: '切片点心', mutton: '羊肉', lolly: '糖果', apricot: '杏', squash: '南瓜',
  icing: '糖霜', scone: '司康', melon: '瓜', plum: '李子', chilli: '辣椒', chili: '辣椒',
  syrup: '糖浆', peppers: '椒', tart: '塔', taco: '塔可', cherry: '樱桃',
  cauliflower: '花椰菜', cocktail: '鸡尾酒', quiche: '咸派', risotto: '烩饭',
  sardine: '沙丁鱼', trout: '鳟鱼', oyster: '牡蛎', paste: '酱', buffalo: '水牛',
  salami: '萨拉米', asparagus: '芦笋', beetroot: '甜菜根', cassava: '木薯',
  zucchini: '西葫芦', popcorn: '爆米花', quinoa: '藜麦', croissant: '可颂',
  shortening: '起酥油', abalone: '鲍鱼', shark: '鲨鱼', flake: '鱼片',
  liqueur: '利口酒', port: '波特酒', sake: '清酒', sherry: '雪利酒', spirit: '烈酒',
  mirin: '味醂', bitters: '苦精', vegemite: '维吉麦', weetbix: 'Weet-Bix',
  fat: '脂肪', uncooked: '生', dry: '干',
  barley: '大麦', buckwheat: '荞麦', bulgur: '布尔格麦', cornmeal: '玉米面', polenta: '玉米粥',
  couscous: '库斯库斯', millet: '小米', amaranth: '苋籽', psyllium: '车前子', groats: '麦粒',
  squid: '鱿鱼', calamari: '鱿鱼', seafood: '海鲜', mandarin: '橘子', raspberry: '覆盆子',
  frittata: '意式蛋饼', venison: '鹿肉', ginger: '姜', stock: '高汤',
  bagel: '贝果', fritter: '油炸饼', gnocchi: '意大利团子', cod: '鳕鱼', mackerel: '鲭鱼',
  snapper: '鲷鱼', scallop: '扇贝', camel: '骆驼', crocodile: '鳄鱼', emu: '鸸鹋',
  ostrich: '鸵鸟', turtle: '海龟', seeds: '籽', artichoke: '洋蓟',
  kombucha: '康普茶', kava: '卡瓦', acai: '阿萨伊',
  berry: '浆果', dessert: '甜品', pearl: '珍珠', husk: '壳', grain: '谷物',
  whole: '整粒', strudel: '果馅卷', turnover: '翻酥',
  celery: '西芹', kale: '羽衣甘蓝', parsnip: '欧防风', sprout: '芽菜',
  marmalade: '橘子酱', topping: '顶料', pavlova: '帕芙洛娃', tomatoes: '番茄',
  nachos: '玉米片', bream: '鲷', flathead: '鲉鱼', kingfish: '鰤鱼',
  mullet: '鲻鱼', perch: '鲈鱼', swordfish: '剑鱼', whiting: '鳕鲂',
  lobster: '龙虾', crayfish: '小龙虾',
  babyccino: '宝宝咖啡', buttermilk: '酪乳',
  mixed: '混合', energy: '能量', infant: '婴儿', chips: '薯条', very: '极', low: '低', diet: '无糖',
  base: '底料', crisps: '薯片', mix: '混合', crepe: '可丽饼', choy: '菜', bok: '小白', pak: '小白',
  substitute: '替代品', patty: '肉饼', curd: '凝乳', meal: '餐', replacement: '代', oral: '口服',
  optifast: 'Optifast', sports: '运动', donut: '甜甜圈', mexican: '墨西哥',
  iced: '冰', toddler: '幼儿', chai: '印度奶茶', paper: '纸', granola: '格兰诺拉', cous: '古斯古斯',
  special: '特制', lemon: '柠檬', frais: '鲜', greens: '青菜', snow: '雪', chicory: '菊苣', ice: '冰',
  mineral: '矿物质', bran: '麸', coating: '裹粉', breakfast: '早餐', spring: '春', lasagna: '千层面',
  silver: '银', mussel: '青口', octopus: '章鱼', stick: '条', surimi: '蟹柳', cranberry: '蔓越莓',
  fig: '无花果', lychee: '荔枝', nectarine: '油桃', passionfruit: '百香果', papaya: '木瓜',
  meatloaf: '肉糕', gelato: '意式冰淇淋', sorbet: '雪葩', cashew: '腰果', broccolini: '西兰花苗',
  herbs: '香草', herb: '香草', leek: '韭葱', leafy: '叶', rocket: '芝麻菜', seaweed: '海藻', bake: '焗',
  pappadam: '印度薄饼', crystals: '晶', licorice: '甘草糖', ball: '球', medical: '医用', purpose: '用途',
  gel: '凝胶', amino: '氨基', acid: '酸', creatine: '肌酸', gemfish: '宝石鱼', milkfish: '虱目鱼',
  morwong: '赤鲷', mulloway: '石首鱼', tilapia: '罗非鱼', essence: '精', burghul: '碎小麦', rye: '黑麦',
  sago: '西米', extract: '精', puff: '酥', dripping: '油脂', alternative: '替代', dairy: '乳', bubble: '珍珠', boba: '珍珠', food: '食物', semolina: '粗粒小麦粉', spelt: '斯佩尔特小麦', tapioca: '木薯', breadcrumbs: '面包糠',
};

const IGNORE = new Set([
  'a', 'an', 'the', 'and', 'or', 'of', 'with', 'from', 'for', 'to', 'in', 'on', 'by',
  'no', 'not', 'further', 'defined', 'other', 'all', 'including', 'using', 'based',
  'added', 'without', 'style', 'type', 'made', 'per', 'cent', 'contains', 'containing',
  'as', 'into', 'over', 'under', 'than', 'plus', 'also', 'very', 'more', 'less',
]);
for (const [en, zh] of Object.entries(EXTRA_WORDS)) if (!(en in WORDS)) WORDS[en] = zh;
for (const en of EXTRA_IGNORE) if (!(en in WORDS)) IGNORE.add(en);

type SegmentTranslation = { zh: string; missing: string[]; numbers: string[] };

function translateSegmentDetailed(segment: string): SegmentTranslation {
  const normalized = segment
    .trim()
    .toLowerCase()
    // "trimmed to 1/8\" fat" → one token, so the fraction is not read as two loose numbers.
    .replace(/trimmed to (\d+(?:\/\d+)?)\s*(?:"|''|inch|in\b)?\s*fat/g, (_, n: string) => ` trimfat${n.replace('/', '')} `)
    // "4-4.9%" and "1- <2.9%" stay one range.
    .replace(/(\d)\s*-\s*<?\s*(?=\d)/g, '$1~')
    .replace(/\s+/g, ' ');
  for (const [en, zh] of PHRASES) {
    if (normalized === en) return { zh, missing: [], numbers: [] };
  }
  let remaining = ` ${normalized.replace(/[^a-z0-9%.~\s]+/g, ' ').replace(/(?<!\d)\.|\.(?!\d)/g, ' ')} `;
  const chunks: string[] = [];
  for (const [en, zh] of PHRASES) {
    const wrapped = ` ${en} `;
    if (remaining.includes(wrapped)) {
      chunks.push(zh);
      remaining = remaining.split(wrapped).join(' ');
    }
  }
  const missing: string[] = [];
  const numbers: string[] = [];
  for (const word of remaining.trim().split(/\s+/).filter(Boolean)) {
    if (/^\d/.test(word)) {
      numbers.push(word);
      continue;
    }
    if (IGNORE.has(word)) continue;
    const zh = WORDS[word] ?? (word.length > 3 && word.endsWith('s') ? WORDS[word.slice(0, -1)] : undefined);
    if (zh) {
      // Skip a word already said by a longer one ("肉排" then "排", "牛奶" then "牛").
      if (!chunks.some((chunk) => chunk.includes(zh))) chunks.push(zh);
    } else if (word.length > 1) {
      missing.push(word);
    }
  }
  return { zh: chunks.join(''), missing, numbers };
}

export type OfficialNameTranslation = {
  /** Chinese display name, only when every meaningful word of the main segment was understood. */
  name?: string;
  /**
   * Same name with the qualifier words the dictionary did not know kept in English. Only set
   * when it differs from `name`; used when dropping those words would make two different foods
   * share one name.
   */
  nameWithEnglish?: string;
  /** Best-effort Chinese words for search when the name could not be fully translated. */
  searchAlias?: string;
};

/**
 * Translates an official food name. An unknown word in the main segment means no Chinese
 * display name (the English name stays, so "Rice crackers" never becomes "米饭"). Unknown
 * words in a qualifier are left out of `name` and kept in `nameWithEnglish`.
 */
export function translateOfficialNameDetailed(nameEn: string): OfficialNameTranslation {
  const parts = nameEn.split(',').map((part) => part.trim()).filter(Boolean);
  if (!parts.length) return {};
  const head = translateSegmentDetailed(parts[0]);
  const hasZh = /[\u4e00-\u9fff]/.test(head.zh);
  if (!hasZh) return {};
  if (head.missing.length) return { searchAlias: head.zh };
  const short: string[] = head.numbers.length ? [head.numbers.join(' ')] : [];
  const long = [...short];
  for (const part of parts.slice(1)) {
    const mod = translateSegmentDetailed(part);
    const zhText = [...mod.numbers, mod.zh].filter(Boolean).join(' ');
    const fullText = [...mod.numbers, mod.zh, ...mod.missing].filter(Boolean).join(' ');
    if (zhText && zhText !== head.zh && !short.includes(zhText)) short.push(zhText);
    if (fullText && fullText !== head.zh && !long.includes(fullText)) long.push(fullText);
  }
  const join = (mods: string[]) => (mods.length ? `${head.zh}（${mods.join('，')}）` : head.zh);
  const name = join(short);
  const nameWithEnglish = join(long);
  return nameWithEnglish === name ? { name } : { name, nameWithEnglish };
}

export function translateOfficialName(nameEn: string): string | undefined {
  return translateOfficialNameDetailed(nameEn).name;
}
