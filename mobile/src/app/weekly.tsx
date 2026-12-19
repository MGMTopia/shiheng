import { router } from 'expo-router';
import { Share, StyleSheet, Text, View } from 'react-native';
import { Card, LoadingScreen, Screen, SecondaryButton } from '@/components/ui';
import { sodiumBreakdown } from '@/domain/sodium';
import { colors, radii, spacing } from '@/constants/theme';
import { useFoodRepository } from '@/data/food-repository-context';
import { VARIETY_GOAL, walkMinutes, weeklyTitle, weeklyVariety, type VarietyColour } from '@/domain/fun';
import { displayFoodName, formatEnergy, formatNumber, frequentFoodIds, localDateKey, shiftDateKey } from '@/domain/nutrition';
import { periodSummary } from '@/domain/trends';
import { useDiary, usePersonalFoods, useProfile, useSession } from '@/store/nutrition-store';

const COLOUR_SWATCH: Record<VarietyColour, { color: string; label: string }> = {
  green: { color: '#4C9A5B', label: '绿' }, red: { color: '#D2533F', label: '红' }, orange: { color: '#E8923A', label: '橙' },
  purple: { color: '#7B5BA6', label: '紫' }, white: { color: '#D9D2C3', label: '白' }, brown: { color: '#9A6B43', label: '棕' },
};
const ALL_COLOURS = Object.keys(COLOUR_SWATCH) as VarietyColour[];

export default function WeeklyScreen() {
  const { entries } = useDiary();
  const { profile } = useProfile();
  const { customFoods } = usePersonalFoods();
  const { hydrated } = useSession();
  const foods = useFoodRepository();
  if (!hydrated) return <LoadingScreen />;
  const index = foods.getByIds(entries.map((entry) => entry.foodId), customFoods);
  const summary = periodSummary(entries, index, profile.targets, 7);
  const variety = weeklyVariety(entries, index, undefined, (id) => foods.getById(id, customFoods));
  const title = weeklyTitle(summary, profile.targets, variety);
  const weekEntries = entries.filter((entry) => localDateKey(new Date(entry.recordedAt)) >= shiftDateKey(localDateKey(), -6));
  const top = frequentFoodIds(weekEntries, 3).map((id) => index[id]).filter(Boolean);
  const sodium = sodiumBreakdown(weekEntries, index);
  const progress = Math.min(1, variety.plants.length / VARIETY_GOAL);
  const shareText = [
    `食衡本周小结：${title.title}`,
    title.line,
    `记录 ${summary.loggedDays} 天 · 植物 ${variety.plants.length}/${VARIETY_GOAL} 种`,
    summary.averageEnergyKcal != null ? `日均 ${formatEnergy(summary.averageEnergyKcal, profile.energyUnit)}` : null,
    sodium.sources[0] ? `钠主要来自 ${sodium.sources[0].nameZh}` : null,
  ].filter(Boolean).join('\n');

  return <Screen>
    <Card style={styles.hero}>
      <Text style={styles.kicker}>本周称号</Text>
      <Text style={styles.title}>{title.title}</Text>
      <Text style={styles.heroLine}>{title.line}</Text>
    </Card>

    <Card style={styles.gap}>
      <View style={styles.between}><Text style={styles.label}>30 种植物挑战</Text><Text style={styles.big}>{variety.plants.length}<Text style={styles.of}> / {VARIETY_GOAL}</Text></Text></View>
      <View style={styles.track}><View style={[styles.fill, { width: `${progress * 100}%` }]} /></View>
      <Text style={styles.hint}>一周吃到的蔬菜、水果、豆类、坚果、全谷物和菌菇，每种算一个。种类越多，肠道越开心。</Text>
      <View style={styles.swatches}>{ALL_COLOURS.map((colour) => {
        const got = variety.colours.includes(colour);
        return <View key={colour} style={[styles.swatch, { backgroundColor: got ? COLOUR_SWATCH[colour].color : colors.surfaceMuted }]}><Text style={[styles.swatchText, got && styles.swatchTextOn]}>{COLOUR_SWATCH[colour].label}</Text></View>;
      })}</View>
      {variety.plants.length ? <Text style={styles.body}>{variety.plants.slice(0, 30).join('、')}</Text> : <Text style={styles.hint}>还没有植物性食物，下一餐加点青菜或水果吧。</Text>}
    </Card>

    <Card style={styles.gap}>
      <Text style={styles.label}>这一周</Text>
      <View style={styles.stats}>
        <Stat value={`${summary.loggedDays}`} label="记录天数" />
        <Stat value={`${variety.distinctFoods}`} label="不同食物" />
        <Stat value={summary.averageProteinG == null ? '—' : `${Math.round(summary.averageProteinG)}g`} label="日均蛋白" />
      </View>
      {summary.averageEnergyKcal != null ? <Text style={styles.body}>日均 {formatEnergy(summary.averageEnergyKcal, profile.energyUnit)}，大约等于快走 {walkMinutes(summary.averageEnergyKcal)} 分钟消耗的能量。（好玩的换算，不需要去走完。）</Text> : null}
      {top.length ? <Text style={styles.body}>本周最爱：{top.map((food) => displayFoodName(food)).join('、')}</Text> : null}
      {variety.newThisWeek.length ? <Text style={styles.body}>本周新尝试：{variety.newThisWeek.join('、')}</Text> : null}
      <Text style={styles.hint}>日均蔬菜 {formatNumber(summary.groupsAverage.vegetableServes, 1)} 份 · 水果 {formatNumber(summary.groupsAverage.fruitServes, 1)} 份</Text>
    </Card>
    <Card style={styles.gap}>
      <Text style={styles.label}>钠从哪来</Text>
      {sodium.sources.length ? sodium.sources.slice(0, 5).map((item) => <Text key={item.foodId} style={styles.body}>{item.nameZh} · {Math.round(item.sodiumMg)} mg · {Math.round(item.share * 100)}%</Text>) : <Text style={styles.hint}>这周还没有可拆的钠记录。</Text>}
      {sodium.tips.map((tip) => <Text key={tip} style={styles.hint}>{tip}</Text>)}
    </Card>
    <SecondaryButton label="分享本周小结" onPress={() => { void Share.share({ message: shareText }); }} />
    <SecondaryButton label="看 7/30 天详细趋势" onPress={() => router.push('/trends')} />
  </Screen>;
}

function Stat({ value, label }: { value: string; label: string }) {
  return <View style={styles.stat}><Text style={styles.statValue}>{value}</Text><Text style={styles.hint}>{label}</Text></View>;
}

const styles = StyleSheet.create({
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
});
