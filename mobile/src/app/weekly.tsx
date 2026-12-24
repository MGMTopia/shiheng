import { router } from 'expo-router';
import { Share, StyleSheet, Text, View } from 'react-native';
import { Card, LoadingScreen, Screen, SecondaryButton, Title } from '@/components/ui';
import { sodiumBreakdown } from '@/domain/sodium';
import { colors, radii, spacing } from '@/constants/theme';
import { useFoodRepository } from '@/data/food-repository-context';
import { VARIETY_GOAL, walkMinutes, weeklyVariety, type VarietyColour, type WeeklyVariety } from '@/domain/fun';
import { displayFoodName, formatEnergy, formatNumber, frequentFoodIds, localDateKey, shiftDateKey, withSnapshotFoods } from '@/domain/nutrition';
import { periodSummary, type PeriodSummary } from '@/domain/trends';
import { useI18n } from '@/i18n/use-i18n';
import { useDiary, usePersonalFoods, useProfile, useSession } from '@/store/nutrition-store';
import type { Food, NutritionTargets } from '@/types/nutrition';
import { chromeStyles } from '@/components/chrome';

const COLOUR_SWATCH: Record<VarietyColour, { color: string; zh: string; en: string }> = {
  green: { color: '#4C9A5B', zh: '绿', en: 'G' }, red: { color: '#D2533F', zh: '红', en: 'R' }, orange: { color: '#E8923A', zh: '橙', en: 'O' },
  purple: { color: '#7B5BA6', zh: '紫', en: 'P' }, white: { color: '#D9D2C3', zh: '白', en: 'W' }, brown: { color: '#9A6B43', zh: '棕', en: 'B' },
};
const ALL_COLOURS = Object.keys(COLOUR_SWATCH) as VarietyColour[];

function weeklyTitleCopy(language: 'zh' | 'en', summary: PeriodSummary, targets: NutritionTargets, variety: WeeklyVariety) {
  if (language !== 'en') {
    if (summary.loggedDays === 0) return { title: '神秘食客', line: '这周还没留下线索。随手记一餐就能解锁本周称号。' };
    if (summary.loggedDays <= 2) return { title: '轻装上阵', line: `这周记了 ${summary.loggedDays} 天，够看个大概了。不用天天记，想起来就记。` };
    const protein = summary.averageProteinG ?? 0;
    const veg = summary.groupsAverage.vegetableServes;
    if (variety.plants.length >= 20) return { title: '彩虹收集家', line: `一周吃到 ${variety.plants.length} 种植物性食物，多样性很棒。` };
    if (protein >= targets.proteinG * 0.95) return { title: '蛋白质战士', line: `日均蛋白质 ${Math.round(protein)}g，基本达标。` };
    if (veg >= targets.vegetableServes * 0.8) return { title: '蔬菜担当', line: `日均蔬菜约 ${veg.toFixed(1)} 份。` };
    if (summary.highSodiumDays >= Math.ceil(summary.loggedDays / 2)) return { title: '重口味美食家', line: `有 ${summary.highSodiumDays} 天钠偏高，下周试试少放一勺酱油。` };
    if (veg < targets.vegetableServes * 0.4) return { title: '蔬菜寻找中', line: '蔬菜出场有点少，下一餐加一把青菜就能扭转。' };
    if (variety.distinctFoods >= 25) return { title: '好奇宝宝', line: `这周尝了 ${variety.distinctFoods} 种不同的食物。` };
    return { title: '稳定发挥', line: `记了 ${summary.loggedDays} 天，节奏不错。` };
  }
  if (summary.loggedDays === 0) return { title: 'Mystery diner', line: 'No clues this week yet. Log one meal to unlock a weekly title.' };
  if (summary.loggedDays <= 2) return { title: 'Travelling light', line: `You logged ${summary.loggedDays} days this week, enough for a rough picture. Log when you remember.` };
  const protein = summary.averageProteinG ?? 0;
  const veg = summary.groupsAverage.vegetableServes;
  if (variety.plants.length >= 20) return { title: 'Rainbow collector', line: `${variety.plants.length} plant foods this week. That variety is excellent.` };
  if (protein >= targets.proteinG * 0.95) return { title: 'Protein champion', line: `Average protein ${Math.round(protein)}g, close to the target.` };
  if (veg >= targets.vegetableServes * 0.8) return { title: 'Vegetable lead', line: `About ${veg.toFixed(1)} vegetable serves a day.` };
  if (summary.highSodiumDays >= Math.ceil(summary.loggedDays / 2)) return { title: 'Bold-flavour gourmet', line: `${summary.highSodiumDays} days were high in sodium. Try one less spoon of soy sauce next week.` };
  if (veg < targets.vegetableServes * 0.4) return { title: 'Looking for veg', line: 'Vegetables were scarce. A handful of greens next meal can turn that around.' };
  if (variety.distinctFoods >= 25) return { title: 'Curious taster', line: `You tried ${variety.distinctFoods} different foods this week.` };
  return { title: 'Steady week', line: `Logged ${summary.loggedDays} days. The rhythm looks good.` };
}

export default function WeeklyScreen() {
  const { entries } = useDiary();
  const { profile } = useProfile();
  const { customFoods } = usePersonalFoods();
  const { hydrated } = useSession();
  const foods = useFoodRepository();
  const { t, language } = useI18n();
  const copy = language === 'en' ? {
    kicker: 'This week’s title',
    plants: '30-plant challenge',
    plantsHint: 'Vegetables, fruit, beans, nuts, wholegrains and mushrooms each count once. More kinds is a happier gut.',
    plantsEmpty: 'No plant foods yet. Add greens or fruit next meal.',
    week: 'This week',
    loggedDays: 'Days logged',
    distinct: 'Different foods',
    protein: 'Avg protein',
    walk: 'Daily average {energy}, about the energy of a {minutes}-minute brisk walk. (A fun conversion, not a walk you need to finish.)',
    favourites: 'This week’s favourites: {names}',
    tried: 'New this week: {names}',
    groups: 'Daily veg {veg} serves · fruit {fruit} serves',
    sodium: 'Where sodium comes from',
    sodiumEmpty: 'No sodium records to break down this week.',
    share: 'Share weekly recap',
    trends: 'See 7/30-day trends',
    shareHead: 'Shiheng weekly recap: {title}',
    shareDays: 'Logged {days} days · plants {plants}/{goal}',
    shareEnergy: 'Daily average {energy}',
    shareSodium: 'Sodium mainly from {name}',
    sauceTip: 'Sauces, pickles and instant noodles are often saltier than the dish itself. About 20% less soy sauce usually still tastes right.',
    packTip: 'Packaged bread, cheese and processed meat also add a lot of sodium. Compare labels when you shop.',
    spreadTip: 'Sodium is spread across foods. Skipping one processed item or one spoon of sauce next meal usually helps.',
    topTip: '“{name}” is about {share}% of sodium in this period. Start there.',
  } : {
    kicker: '本周称号',
    plants: '30 种植物挑战',
    plantsHint: '一周吃到的蔬菜、水果、豆类、坚果、全谷物和菌菇，每种算一个。种类越多，肠道越开心。',
    plantsEmpty: '还没有植物性食物，下一餐加点青菜或水果吧。',
    week: '这一周',
    loggedDays: '记录天数',
    distinct: '不同食物',
    protein: '日均蛋白',
    walk: '日均 {energy}，大约等于快走 {minutes} 分钟消耗的能量。（好玩的换算，不需要去走完。）',
    favourites: '本周最爱：{names}',
    tried: '本周新尝试：{names}',
    groups: '日均蔬菜 {veg} 份 · 水果 {fruit} 份',
    sodium: '钠从哪来',
    sodiumEmpty: '这周还没有可拆的钠记录。',
    share: '分享本周小结',
    trends: '看 7/30 天详细趋势',
    shareHead: '食衡本周小结：{title}',
    shareDays: '记录 {days} 天 · 植物 {plants}/{goal} 种',
    shareEnergy: '日均 {energy}',
    shareSodium: '钠主要来自 {name}',
    sauceTip: '酱料、腌菜和方便面往往比菜本身更咸。同样一道菜少放约两成酱油，味道通常还在。',
    packTip: '包装面包、奶酪和加工肉也常贡献不少钠，买的时候可以对比营养表。',
    spreadTip: '钠来源比较分散。下一餐少一道加工食品或少一勺酱，通常就能往下走一点。',
    topTip: '「{name}」约占这段时间钠的 {share}%，可以先从它下手。',
  };
  const fill = (template: string, params: Record<string, string | number>) => template.replace(/\{(\w+)\}/g, (_, name: string) => String(params[name] ?? `{${name}}`));
  if (!hydrated) return <LoadingScreen />;
  const index = withSnapshotFoods(foods.getByIds(entries.map((entry) => entry.foodId), customFoods), entries);
  const summary = periodSummary(entries, index, profile.targets, 7);
  const variety = weeklyVariety(entries, index, undefined, (id) => foods.getById(id, customFoods));
  const title = weeklyTitleCopy(language, summary, profile.targets, variety);
  const weekEntries = entries.filter((entry) => localDateKey(new Date(entry.recordedAt)) >= shiftDateKey(localDateKey(), -6));
  const top = frequentFoodIds(weekEntries, 3).map((id) => index[id]).filter(Boolean);
  const sodium = sodiumBreakdown(weekEntries, index);
  const progress = Math.min(1, variety.plants.length / VARIETY_GOAL);
  const join = language === 'en' ? ', ' : '、';
  const knownFoods: Food[] = [
    ...Object.values(index),
    ...weekEntries.flatMap((entry) => (index[entry.foodId]?.composition?.ingredients ?? []).map((item) => foods.getById(item.foodId, customFoods)).filter((food): food is Food => Boolean(food))),
  ];
  const localizeVarietyName = (name: string) => {
    if (language !== 'en') return name;
    const match = knownFoods.find((food) => displayFoodName(food) === name || displayFoodName(food).replace(/[（(].*$/, '').replace(/[,，].*$/, '').trim().toLowerCase() === name.toLowerCase());
    return match ? displayFoodName(match, language) : name;
  };
  const plantNames = variety.plants.map(localizeVarietyName);
  const newNames = variety.newThisWeek.map(localizeVarietyName);
  const sodiumName = (foodId: string, fallback: string) => {
    const food = index[foodId] ?? foods.getById(foodId, customFoods);
    return food ? displayFoodName(food, language) : fallback;
  };
  const sodiumTips = (() => {
    const tips: string[] = [];
    const topSource = sodium.sources[0];
    if (topSource && topSource.share >= 0.25) tips.push(fill(copy.topTip, { name: sodiumName(topSource.foodId, topSource.nameZh), share: Math.round(topSource.share * 100) }));
    if (sodium.sources.some((item) => /酱油|蚝油|豆瓣|咸|腌|方便面|酱/.test(item.nameZh))) tips.push(copy.sauceTip);
    if (sodium.sources.some((item) => /面包|芝士|奶酪|火腿|香肠/.test(item.nameZh))) tips.push(copy.packTip);
    if (!tips.length && sodium.totalMg > 0) tips.push(copy.spreadTip);
    return tips;
  })();
  const shareText = [
    fill(copy.shareHead, { title: title.title }),
    title.line,
    fill(copy.shareDays, { days: summary.loggedDays, plants: variety.plants.length, goal: VARIETY_GOAL }),
    summary.averageEnergyKcal != null ? fill(copy.shareEnergy, { energy: formatEnergy(summary.averageEnergyKcal, profile.energyUnit, 0, language) }) : null,
    sodium.sources[0] ? fill(copy.shareSodium, { name: sodiumName(sodium.sources[0].foodId, sodium.sources[0].nameZh) }) : null,
  ].filter(Boolean).join('\n');

  return <Screen>
    <Card style={styles.hero}>
      <Text style={styles.kicker}>{copy.kicker}</Text>
      <Title style={styles.title}>{title.title}</Title>
      <Text style={styles.heroLine}>{title.line}</Text>
    </Card>

    <Card style={styles.gap}>
      <View style={styles.between}><Text style={styles.label}>{copy.plants}</Text><Text style={styles.big}>{variety.plants.length}<Text style={styles.of}> / {VARIETY_GOAL}</Text></Text></View>
      <View style={styles.track}><View style={[styles.fill, { width: `${progress * 100}%` }]} /></View>
      <Text style={styles.hint}>{copy.plantsHint}</Text>
      <View style={styles.swatches}>{ALL_COLOURS.map((colour) => {
        const got = variety.colours.includes(colour);
        return <View key={colour} style={[styles.swatch, { backgroundColor: got ? COLOUR_SWATCH[colour].color : colors.surfaceMuted }]}><Text style={[styles.swatchText, got && styles.swatchTextOn]}>{language === 'en' ? COLOUR_SWATCH[colour].en : COLOUR_SWATCH[colour].zh}</Text></View>;
      })}</View>
      {variety.plants.length ? <Text style={styles.body}>{plantNames.slice(0, 30).join(join)}</Text> : <Text style={styles.hint}>{copy.plantsEmpty}</Text>}
    </Card>

    <Card style={styles.gap}>
      <Text style={styles.label}>{copy.week}</Text>
      <View style={styles.stats}>
        <Stat value={`${summary.loggedDays}`} label={copy.loggedDays} />
        <Stat value={`${variety.distinctFoods}`} label={copy.distinct} />
        <Stat value={summary.averageProteinG == null ? '—' : `${Math.round(summary.averageProteinG)}g`} label={copy.protein} />
      </View>
      {summary.averageEnergyKcal != null ? <Text style={styles.body}>{fill(copy.walk, { energy: formatEnergy(summary.averageEnergyKcal, profile.energyUnit, 0, language), minutes: walkMinutes(summary.averageEnergyKcal) })}</Text> : null}
      {top.length ? <Text style={styles.body}>{fill(copy.favourites, { names: top.map((food) => displayFoodName(food, language)).join(join) })}</Text> : null}
      {variety.newThisWeek.length ? <Text style={styles.body}>{fill(copy.tried, { names: newNames.join(join) })}</Text> : null}
      <Text style={styles.hint}>{fill(copy.groups, { veg: formatNumber(summary.groupsAverage.vegetableServes, 1, language), fruit: formatNumber(summary.groupsAverage.fruitServes, 1, language) })}</Text>
    </Card>
    <Card style={styles.gap}>
      <Text style={styles.label}>{copy.sodium}</Text>
      {sodium.sources.length ? sodium.sources.slice(0, 5).map((item) => <Text key={item.foodId} style={styles.body}>{sodiumName(item.foodId, item.nameZh)} · {Math.round(item.sodiumMg)} mg · {Math.round(item.share * 100)}%</Text>) : <Text style={styles.hint}>{copy.sodiumEmpty}</Text>}
      {sodiumTips.map((tip) => <Text key={tip} style={styles.hint}>{tip}</Text>)}
    </Card>
    <SecondaryButton label={t('shareWeek')} onPress={() => { void Share.share({ message: shareText }); }} />
    <SecondaryButton label={copy.trends} onPress={() => router.push('/trends')} />
  </Screen>;
}

function Stat({ value, label }: { value: string; label: string }) {
  return <View style={styles.stat}><Text style={styles.statValue}>{value}</Text><Text style={styles.hint}>{label}</Text></View>;
}

const styles = chromeStyles(StyleSheet.create({
  hero: { backgroundColor: colors.brandDark, gap: 6 },
  kicker: { color: '#CFE3D6', fontSize: 12, fontWeight: '700' },
  title: { color: colors.white, fontSize: 32, fontWeight: '900', letterSpacing: -0.8 },
  heroLine: { color: '#E8F2EB', fontSize: 14, lineHeight: 21 },
  gap: { gap: spacing.md },
  between: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' },
  label: { color: colors.ink, fontSize: 16, fontWeight: '800' },
  big: { color: colors.brand, fontSize: 28, fontWeight: '900' },
  of: { color: colors.inkMuted, fontSize: 14, fontWeight: '700' },
  track: { height: 10, borderRadius: 5, backgroundColor: colors.surfaceMuted, overflow: 'hidden' },
  fill: { height: '100%', backgroundColor: colors.brand, borderRadius: 5 },
  swatches: { flexDirection: 'row', gap: spacing.sm },
  swatch: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  swatchText: { color: colors.inkMuted, fontSize: 12, fontWeight: '800' },
  swatchTextOn: { color: colors.white },
  body: { color: colors.ink, fontSize: 14, lineHeight: 22 },
  hint: { color: colors.inkMuted, fontSize: 12, lineHeight: 18 },
  stats: { flexDirection: 'row', gap: spacing.sm },
  stat: { flex: 1, backgroundColor: colors.surfaceMuted, borderRadius: radii.sm, padding: spacing.md, gap: 2 },
  statValue: { color: colors.ink, fontSize: 22, fontWeight: '900' },
}));
