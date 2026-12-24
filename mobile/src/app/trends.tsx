import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Card, LoadingScreen, Screen, SectionTitle, Title } from '@/components/ui';
import { colors, radii, spacing } from '@/constants/theme';
import { useFoodRepository } from '@/data/food-repository-context';
import { entriesForDate, foodGroupServes, formatEnergy, formatNumber, FRUIT_SERVE_TARGET, localDateKey, nextMealSuggestion, shiftDateKey, totalForEntries, withSnapshotFoods } from '@/domain/nutrition';
import { sodiumBreakdown } from '@/domain/sodium';
import { periodSummary, type PeriodLength, type PeriodSummary } from '@/domain/trends';
import { useI18n } from '@/i18n/use-i18n';
import { useDiary, usePersonalFoods, useProfile, useSession } from '@/store/nutrition-store';
import type { FoodGroupTotals, Nutrients, NutritionTargets } from '@/types/nutrition';
import { chromeStyles } from '@/components/chrome';

export default function TrendsScreen() {
  const { entries } = useDiary();
  const { profile } = useProfile();
  const { customFoods } = usePersonalFoods();
  const { hydrated } = useSession();
  const foods = useFoodRepository();
  const { t, language } = useI18n();
  const copy = language === 'en' ? {
    subtitle: 'Averages only reflect days you logged. They are not a health score.',
    lastDays: 'Last {n} days',
    completeOnly: 'Complete days only',
    includePartial: 'Include partial days',
    completeness: 'Logging completeness',
    averages: 'Average intake',
    noAverage: 'Not enough records yet to calculate an average.',
    macros: 'Protein {protein} g · fibre {fibre} g · sodium {sodium} mg',
    groups: 'Veg {veg}/{vegTarget} · fruit {fruit}/{fruitTarget} · staples {grain}/{grainTarget} · protein foods {protein}/{proteinTarget}',
    patterns: 'Repeat patterns',
    patternLine: 'High sodium {sodium} days · low fibre {fibre} days · few veg {veg} days · little fruit {fruit} days',
    sodium: 'Where sodium comes from',
    sodiumEmpty: 'No sodium records to break down in this period.',
    advice: 'What you can adjust',
    disclaimer: 'Suggestions are about general eating patterns, not a diagnosis or treatment plan.',
    completeEmpty: 'No records in these days. Stats only reflect days you logged.',
    completeHint: 'Logged {logged} of the last {days} days, including {complete} days with at least two main meals. Partial days are not treated as “ate very little”.',
    logFirst: 'Log this meal first. Trends and suggestions use the days you recorded.',
    logFirstReason: 'Blank days are not averaged in, so a missed log is not treated as eating very little.',
    nextReason: 'Estimated from today’s logged protein, fibre, sodium and food groups.',
    sodiumTitle: 'Sodium was high on several days this week. Steaming, lighter sauce or skipping instant noodles can replace oyster sauce and packet noodles.',
    sodiumReason: 'Of {logged} counted days, {high} were clearly above the usual sodium target.',
    fibreTitle: 'Fibre was low this week. Brown rice, oats or two vegetable serves can replace refined staples.',
    fibreReason: '{low} counted days were clearly short on fibre.',
    vegTitle: 'Vegetables were scarce this week. Add a plate of greens, mushrooms or edamame next meal.',
    vegReason: '{low} counted days had clearly low vegetable serves.',
    fruitTitle: 'Fruit was low this week. An apple, orange or yoghurt with fruit can fill the gap.',
    fruitReason: '{low} counted days had almost no fruit.',
    proteinTitle: 'Protein was low overall this week. Eggs, tofu, fish or chicken breast can replace some staples.',
    proteinReason: 'Averages only reflect logged meals. They are not a medical assessment.',
    sauceTip: 'Sauces, pickles and instant noodles are often saltier than the dish itself. About 20% less soy sauce usually still tastes right.',
    packTip: 'Packaged bread, cheese and processed meat also add a lot of sodium. Compare labels when you shop.',
    spreadTip: 'Sodium is spread across foods. Skipping one processed item or one spoon of sauce next meal usually helps.',
    topTip: '“{name}” is about {share}% of sodium in this period. Start there.',
  } : {
    subtitle: '平均值只反映已记下的日子，不是健康评分。',
    lastDays: '近 {n} 天',
    completeOnly: '只看较完整的天',
    includePartial: '含不完整记录',
    completeness: '记录完整度',
    averages: '平均摄入',
    noAverage: '还没有足够记录计算平均值。',
    macros: '蛋白质 {protein} g · 纤维 {fibre} g · 钠 {sodium} mg',
    groups: '蔬菜 {veg}/{vegTarget} · 水果 {fruit}/{fruitTarget} · 主食 {grain}/{grainTarget} · 蛋白质类 {protein}/{proteinTarget}',
    patterns: '重复模式',
    patternLine: '高钠 {sodium} 天 · 低纤维 {fibre} 天 · 蔬菜少 {veg} 天 · 水果少 {fruit} 天',
    sodium: '钠从哪来',
    sodiumEmpty: '这段时间还没有可拆的钠记录。',
    advice: '可以怎么调整',
    disclaimer: '建议只针对一般饮食结构，不是疾病诊断或治疗方案。',
    completeEmpty: '这几天还没有记录。统计只反映已记下的日子。',
    completeHint: '最近 {days} 天记了 {logged} 天，其中 {complete} 天至少有两顿正餐。不完整的日子不会被当成“吃得很少”。',
    logFirst: '先记下这一餐，趋势和建议会按已记录的日子计算。',
    logFirstReason: '没有记录时不会用空白日去平均，以免把没记当成吃得很少。',
    nextReason: '根据今天已记下的蛋白质、纤维、钠和食物组估算。',
    sodiumTitle: '本周多天钠偏高，可用清蒸、少酱或少方便面代替蚝油和泡面。',
    sodiumReason: '在已统计的 {logged} 天里，有 {high} 天钠明显高于日常目标。',
    fibreTitle: '本周纤维偏低，可用糙米、燕麦或两份蔬菜替换精白主食。',
    fibreReason: '已统计日子里有 {low} 天膳食纤维明显不足。',
    vegTitle: '本周蔬菜出现偏少，下一餐先加一碟青菜、菌菇或毛豆。',
    vegReason: '已统计日子里有 {low} 天蔬菜份数明显偏低。',
    fruitTitle: '本周水果偏少，可用一份苹果、橙子或酸奶配水果补上。',
    fruitReason: '已统计日子里有 {low} 天几乎没有水果。',
    proteinTitle: '本周蛋白质整体偏低，可用鸡蛋、豆腐、鱼或鸡胸替换一部分主食。',
    proteinReason: '平均值只反映已记下的餐次，不是医疗评估。',
    sauceTip: '酱料、腌菜和方便面往往比菜本身更咸。同样一道菜少放约两成酱油，味道通常还在。',
    packTip: '包装面包、奶酪和加工肉也常贡献不少钠，买的时候可以对比营养表。',
    spreadTip: '钠来源比较分散。下一餐少一道加工食品或少一勺酱，通常就能往下走一点。',
    topTip: '「{name}」约占这段时间钠的 {share}%，可以先从它下手。',
  };
  const fill = (template: string, params: Record<string, string | number>) => template.replace(/\{(\w+)\}/g, (_, name: string) => String(params[name] ?? `{${name}}`));
  const [days, setDays] = useState<PeriodLength>(7);
  const [completeOnly, setCompleteOnly] = useState(false);
  if (!hydrated) return <LoadingScreen />;

  const todayKey = localDateKey();
  const foodIndex = withSnapshotFoods(foods.getByIds(entries.map((entry) => entry.foodId), customFoods), entries);
  const todayEntries = entriesForDate(entries, todayKey);
  const todayTotal = totalForEntries(todayEntries, foodIndex);
  const todayGroups = foodGroupServes(todayEntries, foodIndex);
  const week = periodSummary(entries, foodIndex, profile.targets, days, todayKey, completeOnly);
  const advice = adviceCopy(language, todayTotal, todayGroups, week, profile.targets, todayEntries.length > 0, copy, fill);
  const periodStart = shiftDateKey(todayKey, -(days - 1));
  const periodEntries = entries.filter((entry) => localDateKey(new Date(entry.recordedAt)) >= periodStart);
  const sodium = sodiumBreakdown(periodEntries, foodIndex);
  const completeness = week.loggedDays === 0 ? copy.completeEmpty : fill(copy.completeHint, { days: week.days, logged: week.loggedDays, complete: week.completeDays });
  const sodiumName = (foodId: string, fallback: string) => {
    const food = foodIndex[foodId] ?? foods.getById(foodId, customFoods);
    return food ? (language === 'en' ? (food.nameEn || food.nameZh) : food.nameZh) : fallback;
  };
  const sodiumTips = (() => {
    const tips: string[] = [];
    const top = sodium.sources[0];
    if (top && top.share >= 0.25) tips.push(fill(copy.topTip, { name: sodiumName(top.foodId, top.nameZh), share: Math.round(top.share * 100) }));
    if (sodium.sources.some((item) => /酱油|蚝油|豆瓣|咸|腌|方便面|酱/.test(item.nameZh))) tips.push(copy.sauceTip);
    if (sodium.sources.some((item) => /面包|芝士|奶酪|火腿|香肠/.test(item.nameZh))) tips.push(copy.packTip);
    if (!tips.length && sodium.totalMg > 0) tips.push(copy.spreadTip);
    return tips;
  })();

  return <Screen>
    <View><Title style={styles.title}>{t('stackTrends')}</Title><Text style={styles.subtitle}>{copy.subtitle}</Text></View>
    <View style={styles.chips}>
      {([7, 30] as PeriodLength[]).map((value) => (
        <Pressable key={value} onPress={() => setDays(value)} style={[styles.chip, days === value && styles.chipActive]}>
          <Text style={[styles.chipText, days === value && styles.chipTextActive]}>{fill(copy.lastDays, { n: value })}</Text>
        </Pressable>
      ))}
      <Pressable onPress={() => setCompleteOnly((value) => !value)} style={[styles.chip, completeOnly && styles.chipActive]}>
        <Text style={[styles.chipText, completeOnly && styles.chipTextActive]}>{completeOnly ? copy.completeOnly : copy.includePartial}</Text>
      </Pressable>
    </View>
    <Card>
      <Text style={styles.kicker}>{copy.completeness}</Text>
      <Text style={styles.body}>{completeness}</Text>
    </Card>
    <Card>
      <Text style={styles.kicker}>{copy.averages}</Text>
      {week.loggedDays === 0 ? <Text style={styles.body}>{copy.noAverage}</Text> : <>
        <Text style={styles.stat}>{formatEnergy(week.averageEnergyKcal, profile.energyUnit, 0, language)}</Text>
        <Text style={styles.body}>{fill(copy.macros, { protein: formatNumber(week.averageProteinG, 1, language), fibre: formatNumber(week.averageFibreG, 1, language), sodium: formatNumber(week.averageSodiumMg, 0, language) })}</Text>
        <Text style={styles.body}>{fill(copy.groups, { veg: formatNumber(week.groupsAverage.vegetableServes, 1, language), vegTarget: profile.targets.vegetableServes, fruit: formatNumber(week.groupsAverage.fruitServes, 1, language), fruitTarget: FRUIT_SERVE_TARGET, grain: formatNumber(week.groupsAverage.grainServes, 1, language), grainTarget: profile.targets.grainServes, protein: formatNumber(week.groupsAverage.proteinServes, 1, language), proteinTarget: profile.targets.proteinServes })}</Text>
      </>}
    </Card>
    <Card>
      <Text style={styles.kicker}>{copy.patterns}</Text>
      <Text style={styles.body}>{fill(copy.patternLine, { sodium: week.highSodiumDays, fibre: week.lowFibreDays, veg: week.lowVegDays, fruit: week.lowFruitDays })}</Text>
    </Card>
    <Card>
      <Text style={styles.kicker}>{copy.sodium}</Text>
      {sodium.sources.length ? sodium.sources.slice(0, 5).map((item) => <Text key={item.foodId} style={styles.body}>{sodiumName(item.foodId, item.nameZh)} · {Math.round(item.sodiumMg)} mg · {Math.round(item.share * 100)}%</Text>) : <Text style={styles.body}>{copy.sodiumEmpty}</Text>}
      {sodiumTips.map((tip) => <Text key={tip} style={styles.body}>{tip}</Text>)}
    </Card>
    <SectionTitle>{copy.advice}</SectionTitle>
    {advice.map((item) => (
      <Card key={item.title} style={styles.advice}>
        <Text style={styles.adviceTitle}>{item.title}</Text>
        <Text style={styles.reason}>{item.reason}</Text>
      </Card>
    ))}
    <Text style={styles.disclaimer}>{copy.disclaimer}</Text>
  </Screen>;
}

function adviceCopy(
  language: 'zh' | 'en',
  todayTotal: Nutrients,
  todayGroups: FoodGroupTotals,
  week: PeriodSummary,
  targets: NutritionTargets,
  todayLogged: boolean,
  copy: Record<string, string>,
  fill: (template: string, params: Record<string, string | number>) => string,
) {
  const items: { title: string; reason: string }[] = [];
  if (todayLogged) {
    items.push({ title: nextMealSuggestion(todayTotal, targets, todayGroups, language), reason: copy.nextReason });
  } else {
    items.push({ title: copy.logFirst, reason: copy.logFirstReason });
  }
  if (week.loggedDays >= 3 && week.highSodiumDays >= 3) {
    items.push({ title: copy.sodiumTitle, reason: fill(copy.sodiumReason, { logged: week.loggedDays, high: week.highSodiumDays }) });
  }
  if (week.loggedDays >= 3 && week.lowFibreDays >= 3) {
    items.push({ title: copy.fibreTitle, reason: fill(copy.fibreReason, { low: week.lowFibreDays }) });
  }
  if (week.loggedDays >= 3 && week.lowVegDays >= 3) {
    items.push({ title: copy.vegTitle, reason: fill(copy.vegReason, { low: week.lowVegDays }) });
  }
  if (week.loggedDays >= 3 && week.lowFruitDays >= 3) {
    items.push({ title: copy.fruitTitle, reason: fill(copy.fruitReason, { low: week.lowFruitDays }) });
  }
  if (week.loggedDays >= 3 && (week.averageProteinG ?? 0) < targets.proteinG * 0.5) {
    items.push({ title: copy.proteinTitle, reason: copy.proteinReason });
  }
  const unique = items.filter((item, index, list) => list.findIndex((other) => other.title === item.title) === index);
  return unique.slice(0, 3);
}

const styles = chromeStyles(StyleSheet.create({
  title: { color: colors.ink, fontSize: 28, fontWeight: '800', letterSpacing: -0.7 },
  subtitle: { color: colors.inkMuted, fontSize: 13, marginTop: 5, lineHeight: 19 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  chip: { paddingHorizontal: 14, paddingVertical: 10, borderRadius: radii.pill, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border },
  chipActive: { backgroundColor: colors.brand, borderColor: colors.brand },
  chipText: { color: colors.inkMuted, fontSize: 13, fontWeight: '700' },
  chipTextActive: { color: colors.white },
  kicker: { color: colors.brand, fontSize: 12, fontWeight: '800', marginBottom: spacing.sm },
  body: { color: colors.ink, fontSize: 14, lineHeight: 22, fontWeight: '600' },
  stat: { color: colors.ink, fontSize: 28, fontWeight: '800', marginBottom: spacing.sm },
  advice: { backgroundColor: colors.brandSoft, borderColor: '#C1DBC8', gap: spacing.sm },
  adviceTitle: { color: colors.ink, fontSize: 16, fontWeight: '700', lineHeight: 24 },
  reason: { color: colors.inkMuted, fontSize: 12, lineHeight: 18 },
  disclaimer: { color: colors.inkMuted, fontSize: 11, lineHeight: 17 },
}));
