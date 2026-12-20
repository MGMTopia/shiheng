import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { BrandMarkTile } from '@/components/brand-mark';
import { FoodThumb } from '@/components/food-thumb';
import { Icon, type IconName } from '@/components/icons';
import { StorageRecoveryBanner } from '@/components/storage-recovery-banner';
import { Card, LoadingScreen, Screen } from '@/components/ui';
import { Bars, Donut, Pill, Reveal } from '@/components/viz';
import { colors, nutrientColors, radii, spacing } from '@/constants/theme';
import { useFoodRepository } from '@/data/food-repository-context';
import { VARIETY_GOAL, comebackMessage, daysSinceLastEntry, weeklyTitle, weeklyVariety } from '@/domain/fun';
import {
  FRUIT_SERVE_TARGET, displayFoodName, entriesForDate, foodGroupServes, formatEnergy, formatNumber, frequentFoodIds,
  latestMealBefore, mealCardsForDate, mealItemNames, mealLabels, nextMealSuggestion, nutrientNumber, percent, recentFoodIds,
  suggestedMealSlot, totalForEntries,
} from '@/domain/nutrition';
import { periodDays, periodSummary } from '@/domain/trends';
import { describeServing } from '@/domain/units';
import { aiConfigured, useAiSettings } from '@/services/ai-settings';
import { useDiary, usePersonalFoods, useProfile, useSession } from '@/store/nutrition-store';
import type { Food, MealType } from '@/types/nutrition';

const MEALS: MealType[] = ['breakfast', 'lunch', 'dinner', 'snack'];

type QuickAction = { icon: IconName; label: string; hint: string; onPress: () => void; primary?: boolean };

export default function TodayScreen() {
  const { entries, copyMeal, portionMemory, addEntry, deleteEntry } = useDiary();
  const { profile } = useProfile();
  const { customFoods, favouriteFoodIds } = usePersonalFoods();
  const { hydrated } = useSession();
  const foods = useFoodRepository();
  const ai = aiConfigured(useAiSettings());
  const [toast, setToast] = useState<{ text: string; entryId?: string } | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => { if (toastTimer.current) clearTimeout(toastTimer.current); }, []);
  if (!hydrated) return <LoadingScreen />;

  const slot = suggestedMealSlot();
  const todayEntries = entriesForDate(entries);
  const foodIndex = foods.getByIds([...entries.map((entry) => entry.foodId), ...favouriteFoodIds], customFoods);
  const total = totalForEntries(todayEntries, foodIndex);
  const groups = foodGroupServes(todayEntries, foodIndex);
  const cards = mealCardsForDate(todayEntries);
  const lastMeal = latestMealBefore(entries, slot);
  const now = new Date();
  const hour = now.getHours();
  const hello = hour < 5 ? '夜深了' : hour < 11 ? '早上好' : hour < 14 ? '中午好' : hour < 18 ? '下午好' : '晚上好';
  const date = new Intl.DateTimeFormat('zh-CN', { month: 'long', day: 'numeric', weekday: 'long' }).format(now);
  const target = profile.targets.energyKcal;
  const left = target - total.energyKcal;
  const energyShare = percent(total.energyKcal, target);
  const comeback = comebackMessage(daysSinceLastEntry(entries));
  const week = periodSummary(entries, foodIndex, profile.targets, 7);
  const variety = weeklyVariety(entries, foodIndex, undefined, (id) => foods.getById(id, customFoods));
  const title = weeklyTitle(week, profile.targets, variety);
  const days = periodDays(entries, foodIndex, 7);
  const dayLabels = days.map((day) => '日一二三四五六'[new Date(`${day.dateKey}T12:00:00`).getDay()]);

  // Slot-aware shortcuts: foods you usually eat at this meal first, then favourites and recents.
  const slotIds = frequentFoodIds(entries.filter((entry) => entry.meal === slot), 8);
  const shortcutIds = [...new Set([...slotIds, ...favouriteFoodIds, ...recentFoodIds(entries, 8)])].slice(0, 10);
  const shortcuts = shortcutIds.map((id) => foodIndex[id]).filter(Boolean) as Food[];

  const flash = (text: string, entryId?: string) => {
    setToast({ text, entryId });
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 5000);
  };

  const quickLog = (food: Food) => {
    const memory = portionMemory[food.id];
    const id = addEntry({ foodId: food.id, servings: memory?.servings ?? 1, meal: slot, oilLevel: memory?.oilLevel, sharedWith: memory?.sharedWith, portionShare: memory?.portionShare });
    flash(`已记入${mealLabels[slot]}：${displayFoodName(food)} · ${describeServing(food, memory?.servings ?? 1).label}`, id);
  };

  const actions: QuickAction[] = [
    { icon: 'sparkle', label: '说一句', hint: '描述就能记', onPress: () => router.push('/quick-log'), primary: true },
    { icon: 'camera', label: '拍一拍', hint: '拍饭菜估算', onPress: () => router.push({ pathname: '/quick-log', params: { mode: 'photo' } }) },
    { icon: 'barcode', label: '扫一扫', hint: '包装食品', onPress: () => router.push('/scan') },
    { icon: 'search', label: '搜一搜', hint: '查食物库', onPress: () => router.push('/(tabs)/search') },
  ];

  const insight = todayEntries.length === 0
    ? (hour >= 15 ? '今天还没记录。晚饭吃什么还没想好？让 AI 按冰箱里的东西出主意。' : `${mealLabels[slot]}吃了什么？说一句就能记。`)
    : nextMealSuggestion(total, profile.targets, groups);
  const flags = (todayEntries.length ? [
    nutrientNumber(total.proteinG) < profile.targets.proteinG * 0.5 ? { label: '补点蛋白质', icon: 'drumstick', tone: { fg: nutrientColors.protein, bg: '#E4F1E8' } } : null,
    groups.vegetableServes < profile.targets.vegetableServes * 0.45 ? { label: '多点蔬菜', icon: 'carrot', tone: { fg: '#2E7D5B', bg: '#E4F1E8' } } : null,
    nutrientNumber(total.fibreG) < profile.targets.fibreG * 0.45 ? { label: '纤维偏少', icon: 'leaf', tone: { fg: '#6B8A2A', bg: '#EEF4DC' } } : null,
    groups.fruitServes < FRUIT_SERVE_TARGET * 0.45 ? { label: '来点水果', icon: 'apple', tone: { fg: '#C2504A', bg: '#FCE9E6' } } : null,
    nutrientNumber(total.sodiumMg) > profile.targets.sodiumMg * 0.8 ? { label: '下一餐清淡点', icon: 'flame', tone: { fg: nutrientColors.sodium, bg: '#FBE6E3' } } : null,
  ] : []).filter(Boolean) as { label: string; icon: IconName; tone: { fg: string; bg: string } }[];

  return <Screen>
    <StorageRecoveryBanner />
    <View style={styles.header}>
      <View style={styles.flex}>
        <Text style={styles.greeting}>{hello}{profile.firstName.trim() ? `，${profile.firstName.trim()}` : ''}</Text>
        <Text style={styles.eyebrow}>{date}</Text>
      </View>
      <Pressable onPress={() => router.push('/weekly')} accessibilityLabel="本周小结"><BrandMarkTile size={42} /></Pressable>
    </View>

    {comeback ? <Card style={styles.comeback}><Text style={styles.comebackText}>{comeback}</Text></Card> : null}

    <View style={styles.hero}>
      <View style={styles.heroTop}>
        <View style={styles.flex}>
          <Text style={styles.heroLabel}>{left >= 0 ? '今天还可以吃' : '今天已超出目标'}</Text>
          <Text style={styles.heroValue}>{formatEnergy(Math.abs(left), profile.energyUnit).replace(/ (kJ|kcal)$/, '')}<Text style={styles.heroUnit}> {profile.energyUnit === 'kj' ? 'kJ' : 'kcal'}</Text></Text>
          <Text style={styles.heroMeta}>已吃 {formatEnergy(total.energyKcal, profile.energyUnit)} · 目标 {formatEnergy(target, profile.energyUnit)}</Text>
        </View>
        <Donut value={total.energyKcal} target={target} size={84} stroke={9} color="#9BE0B0" track="rgba(255,255,255,0.15)"><Text style={styles.dialValue}>{formatNumber(energyShare, 0)}%</Text></Donut>
      </View>
      <View style={styles.macros}>
        <Macro label="蛋白质" value={nutrientNumber(total.proteinG)} target={profile.targets.proteinG} color="#9BE0B0" />
        <Macro label="碳水" value={nutrientNumber(total.carbsG)} target={Math.round(target * 0.5 / 4)} color="#9CCBEB" />
        <Macro label="脂肪" value={nutrientNumber(total.fatG)} target={Math.round(target * 0.3 / 9)} color="#F2C27D" />
        <Macro label="纤维" value={nutrientNumber(total.fibreG)} target={profile.targets.fibreG} color="#D8E6A0" />
      </View>
    </View>

    <View style={styles.actions}>{actions.map((action) => (
      <Pressable key={action.label} onPress={action.onPress} style={({ pressed }) => [styles.action, action.primary && styles.actionPrimary, pressed && styles.pressed]}>
        <View style={[styles.actionIcon, action.primary && styles.actionIconPrimary]}><Icon name={action.icon} color={action.primary ? colors.brandDark : colors.brand} size={22} filled={action.primary} /></View>
        <Text style={[styles.actionLabel, action.primary && styles.actionLabelPrimary]}>{action.label}</Text>
        <Text style={[styles.actionHint, action.primary && styles.actionHintPrimary]}>{action.hint}</Text>
      </Pressable>
    ))}</View>
    {!ai ? <Pressable onPress={() => router.push('/ai-settings')}><Text style={styles.aiHint}>「说一句」不用设置也能用；想「拍一拍」认菜，1 分钟接个免费 AI →</Text></Pressable> : null}

    {toast ? <View style={styles.toast}>
      <Text style={styles.toastText} numberOfLines={2}>{toast.text}</Text>
      {toast.entryId ? <Pressable onPress={() => { deleteEntry(toast.entryId as string); setToast(null); }} hitSlop={8}><Text style={styles.toastUndo}>撤销</Text></Pressable> : null}
    </View> : null}

    {shortcuts.length || lastMeal ? <View style={styles.gapSm}>
      <View style={styles.between}><Text style={styles.section}>{mealLabels[slot]}常吃 · 点一下就记</Text><Text style={styles.sectionHint}>长按看详情</Text></View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.shortcutRow}>
        {lastMeal ? <Pressable onPress={() => { copyMeal(slot, lastMeal.dateKey); flash(`已复制上次${mealLabels[slot]}：${mealItemNames(lastMeal.entries, foodIndex)}`); }} style={[styles.shortcut, styles.shortcutRepeat]}>
          <Icon name="backup" color={colors.amber} size={22} />
          <Text style={styles.shortcutName} numberOfLines={1}>再来上次</Text>
          <Text style={styles.shortcutMeta} numberOfLines={1}>{mealItemNames(lastMeal.entries, foodIndex)}</Text>
        </Pressable> : null}
        {shortcuts.map((food) => {
          const memory = portionMemory[food.id];
          return <Pressable key={food.id} onPress={() => quickLog(food)} onLongPress={() => router.push({ pathname: '/food/[id]', params: { id: food.id } })} style={({ pressed }) => [styles.shortcut, pressed && styles.pressed]}>
            <FoodThumb food={food} size={40} />
            <Text style={styles.shortcutName} numberOfLines={1}>{displayFoodName(food)}</Text>
            <Text style={styles.shortcutMeta} numberOfLines={1}>{describeServing(food, memory?.servings ?? 1).label}</Text>
          </Pressable>;
        })}
      </ScrollView>
    </View> : null}

    <Card style={styles.insight}>
      <Text style={styles.insightKicker}>下一餐</Text>
      {flags.length ? <View style={styles.flagRow}>{flags.map((flag) => <Pill key={flag.label} icon={flag.icon} label={flag.label} tone={flag.tone} />)}</View>
        : <Text style={styles.insightText}>{todayEntries.length ? '今天搭配得不错，照这个节奏来。' : `${mealLabels[slot]}吃了什么？说一句就能记。`}</Text>}
      {todayEntries.length ? <Reveal label="怎么补？">{insight}</Reveal> : null}
    </Card>

    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.toolRow}>
      <Pill icon="pot" label="今晚做什么" onPress={() => router.push('/kitchen')} />
      <Pill icon="store" label="下馆子" onPress={() => router.push('/restaurant')} />
      <Pill icon="cup" label="奶茶" onPress={() => router.push('/drink')} />
      <Pill icon="calendar" label="本周菜单" onPress={() => router.push('/plan')} />
      <Pill icon="search" label="附近" onPress={() => router.push('/nearby')} />
      <Pill icon="chart" label="趋势" onPress={() => router.push('/trends')} />
    </ScrollView>

    <Pressable onPress={() => router.push('/weekly')}>
      <Card style={styles.weekly}>
        <View style={styles.weeklyHead}>
          <View style={styles.flex}>
            <Text style={styles.weeklyKicker}>本周称号</Text>
            <Text style={styles.weeklyTitle}>{title.title}</Text>
          </View>
          <Donut value={variety.plants.length} target={VARIETY_GOAL} size={56} stroke={6} color={nutrientColors.fibre}>
            <Text style={styles.varietyValue}>{variety.plants.length}</Text>
          </Donut>
        </View>
        <Bars values={days.map((day) => day.energyKcal)} target={target} labels={dayLabels} highlight={days.length - 1} height={56} />
        <Text style={styles.weeklyLine}>柱 = 每天摄入 · 虚线 = 目标 · 圆环 = 本周吃到的植物（目标 {VARIETY_GOAL} 种）</Text>
      </Card>
    </Pressable>

    <View style={styles.between}><Text style={styles.section}>今天吃了</Text><Pressable onPress={() => router.push('/(tabs)/log')}><Text style={styles.link}>日志 →</Text></Pressable></View>
    {MEALS.map((meal) => {
      const mealEntries = todayEntries.filter((entry) => entry.meal === meal);
      const mealCards = cards.filter((card) => card.meal === meal);
      const mealTotal = totalForEntries(mealEntries, foodIndex);
      const first = mealEntries.map((entry) => foodIndex[entry.foodId]).find(Boolean);
      const isNow = meal === slot && !mealEntries.length;
      return <Pressable key={meal} onPress={() => mealEntries.length ? router.push('/(tabs)/log') : router.push('/quick-log')} style={[styles.mealRow, isNow && styles.mealRowNow]}>
        {first ? <FoodThumb food={first} size={44} /> : <View style={styles.mealDot}><Icon name="plus" color={isNow ? colors.brand : colors.inkMuted} size={18} /></View>}
        <View style={styles.flex}>
          <Text style={styles.mealTitle}>{mealLabels[meal]}</Text>
          <Text style={styles.mealFoods} numberOfLines={1}>{mealCards.length ? mealCards.map((card) => mealItemNames(card.entries, foodIndex)).join('；') : isNow ? '现在记一下？' : '还没记'}</Text>
        </View>
        {mealEntries.length ? <View style={styles.mealRight}>
          <Text style={styles.mealEnergy}>{formatEnergy(mealTotal.energyKcal, profile.energyUnit)}</Text>
          <View style={styles.mealTrack}><View style={[styles.mealFill, { width: `${Math.min(100, percent(mealTotal.energyKcal, target))}%` }]} /></View>
        </View> : null}
      </Pressable>;
    })}
    <Text style={styles.disclaimer}>家常菜、外卖和 AI 结果都是估算，只用于了解饮食结构，不是医疗建议。</Text>
  </Screen>;
}

function Macro({ label, value, target, color }: { label: string; value: number; target: number; color: string }) {
  const share = percent(value, target);
  return <View style={styles.macro}>
    <Text style={styles.macroLabel}>{label}</Text>
    <Text style={styles.macroValue}>{formatNumber(value, 0)}<Text style={styles.macroTarget}>/{target}g</Text></Text>
    <View style={styles.macroTrack}><View style={[styles.macroFill, { width: `${Math.min(100, share)}%`, backgroundColor: color }]} /></View>
  </View>;
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  gapSm: { gap: spacing.sm },
  between: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: spacing.sm },
  pressed: { opacity: 0.75, transform: [{ scale: 0.98 }] },
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  greeting: { color: colors.ink, fontSize: 26, fontWeight: '800', letterSpacing: -0.6 },
  eyebrow: { color: colors.inkMuted, fontSize: 13, marginTop: 2 },
  comeback: { backgroundColor: colors.amberSoft },
  comebackText: { color: colors.ink, fontSize: 14, lineHeight: 21 },
  hero: { backgroundColor: colors.brandDark, borderRadius: radii.lg, padding: spacing.xl, gap: spacing.md },
  heroTop: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  heroLabel: { color: '#BFD9C8', fontSize: 13, fontWeight: '700' },
  heroValue: { color: colors.white, fontSize: 42, fontWeight: '900', letterSpacing: -1.5, marginTop: 2 },
  heroUnit: { fontSize: 16, fontWeight: '700', color: '#BFD9C8', letterSpacing: 0 },
  heroMeta: { color: '#BFD9C8', fontSize: 12, marginTop: 2 },
  dialValue: { color: colors.white, fontSize: 17, fontWeight: '900' },
  macros: { flexDirection: 'row', gap: spacing.md },
  macro: { flex: 1, gap: 3 },
  macroLabel: { color: '#BFD9C8', fontSize: 11, fontWeight: '700' },
  macroValue: { color: colors.white, fontSize: 15, fontWeight: '800' },
  macroTarget: { color: '#8FB39E', fontSize: 10, fontWeight: '600' },
  macroTrack: { height: 4, borderRadius: 2, backgroundColor: 'rgba(255,255,255,0.15)', overflow: 'hidden' },
  macroFill: { height: '100%' },
  actions: { flexDirection: 'row', gap: spacing.sm },
  action: { flex: 1, backgroundColor: colors.surface, borderRadius: radii.md, paddingVertical: spacing.md, alignItems: 'center', gap: 4 },
  actionPrimary: { backgroundColor: '#DDF0E2' },
  actionIcon: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.brandSoft, alignItems: 'center', justifyContent: 'center' },
  actionIconPrimary: { backgroundColor: '#B9E2C5' },
  actionLabel: { color: colors.ink, fontSize: 14, fontWeight: '800' },
  actionLabelPrimary: { color: colors.brandDark },
  actionHint: { color: colors.inkMuted, fontSize: 10 },
  actionHintPrimary: { color: colors.brandDark },
  aiHint: { color: colors.brand, fontSize: 12, fontWeight: '700', textAlign: 'center' },
  toast: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, backgroundColor: colors.ink, borderRadius: radii.sm, paddingHorizontal: spacing.lg, paddingVertical: spacing.md },
  toastText: { flex: 1, color: colors.white, fontSize: 13, lineHeight: 19 },
  toastUndo: { color: '#9BE0B0', fontSize: 14, fontWeight: '800' },
  section: { color: colors.ink, fontSize: 17, fontWeight: '800' },
  sectionHint: { color: colors.inkMuted, fontSize: 11 },
  shortcutRow: { gap: spacing.sm, paddingRight: spacing.lg },
  shortcut: { width: 92, backgroundColor: colors.surface, borderRadius: radii.md, padding: spacing.sm, alignItems: 'center', gap: 4 },
  shortcutRepeat: { backgroundColor: colors.amberSoft, justifyContent: 'center' },
  shortcutName: { color: colors.ink, fontSize: 12, fontWeight: '800', maxWidth: 80 },
  shortcutMeta: { color: colors.inkMuted, fontSize: 10, maxWidth: 80 },
  insight: { gap: spacing.sm, backgroundColor: colors.surface },
  insightKicker: { color: colors.brand, fontSize: 12, fontWeight: '800' },
  flags: { color: colors.amber, fontSize: 11, fontWeight: '700', flexShrink: 1, textAlign: 'right' },
  insightText: { color: colors.ink, fontSize: 15, lineHeight: 23, fontWeight: '600' },
  flagRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  toolRow: { gap: spacing.sm, paddingRight: spacing.lg },
  weeklyHead: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  mealRight: { alignItems: 'flex-end', gap: 4, width: 84 },
  mealTrack: { width: 84, height: 5, borderRadius: 3, backgroundColor: colors.surfaceMuted, overflow: 'hidden' },
  mealFill: { height: '100%', backgroundColor: nutrientColors.energy, borderRadius: 3 },
  pill: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, paddingVertical: 8, borderRadius: radii.pill, backgroundColor: colors.brandSoft },
  pillText: { color: colors.brandDark, fontSize: 13, fontWeight: '700' },
  weekly: { gap: spacing.md, backgroundColor: colors.surface },
  weeklyKicker: { color: colors.amber, fontSize: 11, fontWeight: '800' },
  weeklyTitle: { color: colors.ink, fontSize: 20, fontWeight: '900', marginTop: 2 },
  weeklyLine: { color: colors.inkMuted, fontSize: 11, lineHeight: 16 },
  variety: { alignItems: 'center', backgroundColor: colors.surface, borderRadius: radii.md, paddingHorizontal: spacing.md, paddingVertical: spacing.sm },
  varietyValue: { color: colors.ink, fontSize: 16, fontWeight: '900' },
  varietyOf: { color: colors.inkMuted, fontSize: 11 },
  varietyLabel: { color: colors.inkMuted, fontSize: 10 },
  link: { color: colors.brand, fontSize: 13, fontWeight: '800' },
  mealRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, backgroundColor: colors.surface, borderRadius: radii.md, padding: spacing.md },
  mealRowNow: { borderWidth: 1.5, borderColor: colors.brand, borderStyle: 'dashed' },
  mealDot: { width: 44, height: 44, borderRadius: 12, backgroundColor: colors.surfaceMuted, alignItems: 'center', justifyContent: 'center' },
  mealTitle: { color: colors.ink, fontSize: 15, fontWeight: '800' },
  mealFoods: { color: colors.inkMuted, fontSize: 13, lineHeight: 19, marginTop: 2 },
  mealEnergy: { color: colors.brandDark, fontSize: 13, fontWeight: '800' },
  disclaimer: { color: colors.inkMuted, fontSize: 11, lineHeight: 17, textAlign: 'center' },
});
