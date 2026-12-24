import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { BrandMarkTile, OverviewBrandMark } from '@/components/brand-mark';
import { FoodThumb } from '@/components/food-thumb';
import { Icon, type IconName } from '@/components/icons';
import { StorageRecoveryBanner } from '@/components/storage-recovery-banner';
import { Card, LoadingScreen, Screen } from '@/components/ui';
import { useTweenedNumber } from '@/components/motion';
import { Bars, Donut, Pill, Reveal, useLargeText } from '@/components/viz';
import { colors, fonts, nutrientColors, radii, spacing } from '@/constants/theme';
import { useFoodRepository } from '@/data/food-repository-context';
import { VARIETY_GOAL, daysSinceLastEntry, weeklyTitle, weeklyVariety } from '@/domain/fun';
import { displayFoodName, entriesForDate, entryPortionShare, foodGroupServes, formatEnergy, formatNumber, frequentFoodIds, FRUIT_SERVE_TARGET, latestMealBefore, localDateKey, mealCardsForDate, nextMealSuggestion, nutrientNumber, percent, recentFoodIds, suggestedMealSlot, totalForEntries, withSnapshotFoods } from '@/domain/nutrition';
import { periodDays, periodSummary } from '@/domain/trends';
import { describeServing } from '@/domain/units';
import { useI18n } from '@/i18n/use-i18n';
import type { MessageKey } from '@/i18n/messages';
import { aiConfigured, useAiSettings } from '@/services/ai-settings';
import { useDiary, usePersonalFoods, useProfile, useSession } from '@/store/nutrition-store';
import type { AppLanguage, Food, FoodLogEntry, MealType } from '@/types/nutrition';

const MEALS: MealType[] = ['breakfast', 'lunch', 'dinner', 'snack'];

const WEEKLY_TITLE_KEYS: Record<string, MessageKey> = {
  神秘食客: 'weeklyTitleMystery',
  轻装上阵: 'weeklyTitleLight',
  彩虹收集家: 'weeklyTitleRainbow',
  蛋白质战士: 'weeklyTitleProtein',
  蔬菜担当: 'weeklyTitleVeg',
  重口味美食家: 'weeklyTitleSodium',
  蔬菜寻找中: 'weeklyTitleSeekingVeg',
  好奇宝宝: 'weeklyTitleCurious',
  稳定发挥: 'weeklyTitleSteady',
};

type QuickAction = { icon: IconName; label: string; hint: string; onPress: () => void; primary?: boolean };

function mealItemNames(entries: FoodLogEntry[], foodIndex: Record<string, Food>, language: AppLanguage): string {
  return entries.map((entry) => {
    const food = foodIndex[entry.foodId];
    return food ? displayFoodName(food, language) : null;
  }).filter(Boolean).join(language === 'en' ? ', ' : '、');
}

export default function TodayScreen() {
  const { entries, portionMemory, addEntry, deleteEntry } = useDiary();
  const { profile } = useProfile();
  const { customFoods, favouriteFoodIds } = usePersonalFoods();
  const { hydrated } = useSession();
  const foods = useFoodRepository();
  const ai = aiConfigured(useAiSettings());
  const { t, language, locale } = useI18n();
  const zh = language === 'zh';
  const [toast, setToast] = useState<{ text: string; entryId?: string } | null>(null);
  const [hideAdvice, setHideAdvice] = useState(false);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => { if (toastTimer.current) clearTimeout(toastTimer.current); }, []);

  const slot = suggestedMealSlot();
  const todayEntries = entriesForDate(entries);
  const foodIndex = withSnapshotFoods(foods.getByIds([...entries.map((entry) => entry.foodId), ...favouriteFoodIds], customFoods), entries);
  const total = totalForEntries(todayEntries, foodIndex);
  const groups = foodGroupServes(todayEntries, foodIndex);
  const cards = mealCardsForDate(todayEntries);
  const lastMeal = latestMealBefore(entries, slot);
  const now = new Date();
  const hour = now.getHours();
  const hello = hour < 5 ? t('todayLate') : hour < 11 ? t('todayMorning') : hour < 14 ? t('todayNoon') : hour < 18 ? t('todayAfternoon') : t('todayEvening');
  const date = new Intl.DateTimeFormat(locale, { month: 'long', day: 'numeric', weekday: 'long' }).format(now);
  const target = profile.targets.energyKcal;
  // NaN until the diary has loaded, so opening the app shows the total at once instead of counting up from zero.
  const largeText = useLargeText();
  const eatenShown = useTweenedNumber(hydrated ? total.energyKcal : Number.NaN);
  const left = target - eatenShown;
  const energyShare = percent(eatenShown, target);
  if (!hydrated) return <LoadingScreen />;
  const daysAway = daysSinceLastEntry(entries);
  const comeback = daysAway == null || daysAway < 2 ? null : daysAway < 7 ? t('todayComebackShort', { days: daysAway }) : t('todayComebackLong');
  const week = periodSummary(entries, foodIndex, profile.targets, 7);
  const variety = weeklyVariety(entries, foodIndex, undefined, (id) => foods.getById(id, customFoods));
  const title = weeklyTitle(week, profile.targets, variety);
  const titleKey = WEEKLY_TITLE_KEYS[title.title];
  const days = periodDays(entries, foodIndex, 7);
  const dayLabels = days.map((day) => new Intl.DateTimeFormat(locale, { weekday: 'narrow' }).format(new Date(`${day.dateKey}T12:00:00`)));
  const mealName = (meal: MealType) => t(meal);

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
    flash(t('todayLogged', { meal: mealName(slot), name: displayFoodName(food, language), serving: describeServing(food, memory ? memory.servings * entryPortionShare(memory) : 1, language).label }), id);
  };

  const actions: QuickAction[] = [
    { icon: 'sparkle', label: t('sayIt'), hint: t('todayHintSay'), onPress: () => router.push('/quick-log'), primary: true },
    { icon: 'camera', label: t('photo'), hint: t('todayHintPhoto'), onPress: () => router.push({ pathname: '/quick-log', params: { mode: 'photo' } }) },
    { icon: 'barcode', label: t('scan'), hint: t('todayHintScan'), onPress: () => router.push('/scan') },
    { icon: 'search', label: t('find'), hint: t('todayHintFind'), onPress: () => router.push('/(tabs)/search') },
  ];

  const mealCount = new Set(todayEntries.map((entry) => entry.meal)).size;
  const missingNutrient = todayEntries.length > 0 && (total.fibreG == null || total.proteinG == null || total.sodiumMg == null);
  const insight = todayEntries.length === 0
    ? (hour >= 15 ? t('todayEmptyDinnerAi') : t('todayAskMeal', { meal: mealName(slot) }))
    : `${mealCount === 1 ? `${t('todayOneMeal')} ` : ''}${missingNutrient ? `${t('todayMissingNutrient')} ` : ''}${nextMealSuggestion(total, profile.targets, groups, language)}`;
  const flags = (todayEntries.length ? [
    total.proteinG != null && nutrientNumber(total.proteinG) < profile.targets.proteinG * 0.5 ? { label: t('todayFlagProtein'), icon: 'drumstick', tone: { fg: nutrientColors.protein, bg: '#E4F1E8' } } : null,
    groups.vegetableServes < profile.targets.vegetableServes * 0.45 ? { label: t('todayFlagVeg'), icon: 'carrot', tone: { fg: '#2E7D5B', bg: '#E4F1E8' } } : null,
    total.fibreG != null && nutrientNumber(total.fibreG) < profile.targets.fibreG * 0.45 ? { label: t('todayFlagFibre'), icon: 'leaf', tone: { fg: '#6B8A2A', bg: '#EEF4DC' } } : null,
    groups.fruitServes < FRUIT_SERVE_TARGET * 0.45 ? { label: t('todayFlagFruit'), icon: 'apple', tone: { fg: '#C2504A', bg: '#FCE9E6' } } : null,
    total.sodiumMg != null && nutrientNumber(total.sodiumMg) > profile.targets.sodiumMg * 0.8 ? { label: t('todayFlagSodium'), icon: 'flame', tone: { fg: nutrientColors.sodium, bg: '#FBE6E3' } } : null,
  ] : []).filter(Boolean) as { label: string; icon: IconName; tone: { fg: string; bg: string } }[];

  if (!zh) {
    const eaten = formatEnergy(eatenShown, profile.energyUnit, 0, language);
    const targetLabel = formatEnergy(target, profile.energyUnit, 0, language);
    const remain = formatEnergy(Math.abs(left), profile.energyUnit, 0, language);
    const shortDate = new Intl.DateTimeFormat(locale, { weekday: 'short', day: 'numeric', month: 'short' }).format(now);
    return <Screen>
      <StorageRecoveryBanner />
      <View style={styles.enTop}>
        <View style={styles.enBrand}><OverviewBrandMark size={34} /><Text style={styles.enWordmark}>Shiheng</Text></View>
        <Pressable onPress={() => router.push('/(tabs)/profile')} accessibilityLabel={t('profile')}><Icon name="person" color={colors.ink} size={22} /></Pressable>
      </View>
      <View style={styles.enTitleRow}>
        <Text style={styles.enToday}>Today</Text>
        <Text style={styles.enDate}>{shortDate}</Text>
      </View>
      {comeback ? <Card style={styles.comeback}><Text style={styles.comebackText}>{comeback}</Text></Card> : null}
      <View>
        <Text style={styles.enEaten}>{eaten.replace(/ (kJ|kcal)$/, '')}<Text style={styles.enTarget}> / {targetLabel}</Text></Text>
        <View style={styles.enTrack}><View style={[styles.enFill, { width: `${Math.min(100, energyShare)}%` }]} /></View>
        <View style={styles.between}>
          <Text style={styles.enMeta}>{left >= 0 ? t('leftTodayShort', { energy: remain }) : t('overTodayShort', { energy: remain })}</Text>
          <Text style={styles.enMeta}>{formatNumber(energyShare, 0, language)}%</Text>
        </View>
        <View style={styles.enMacros}>
          <Text style={styles.enMacro}>Protein {formatNumber(nutrientNumber(total.proteinG), 0, language)}g</Text>
          <Text style={styles.enMacro}>Fibre {total.fibreG == null ? '—' : `${formatNumber(total.fibreG, 0, language)}g`}</Text>
        </View>
      </View>
      <Pressable onPress={() => router.push('/(tabs)/search')} style={styles.enAdd}><Text style={styles.enAddText}>+ {t('addFood')}</Text></Pressable>
      {lastMeal ? <Pressable onPress={() => router.push({ pathname: '/repeat-meal', params: { meal: slot, fromDateKey: lastMeal.dateKey, toDateKey: localDateKey() } })}>
        <Text style={styles.link}>{t('todayRepeatLast')} · {mealItemNames(lastMeal.entries, foodIndex, language)}</Text>
      </Pressable> : null}
      {toast ? <View style={styles.toast}>
        <Text style={styles.toastText} numberOfLines={2}>{toast.text}</Text>
        {toast.entryId ? <Pressable onPress={() => { deleteEntry(toast.entryId as string); setToast(null); }} hitSlop={8}><Text style={styles.toastUndo}>{t('undo')}</Text></Pressable> : null}
      </View> : null}
      <Text style={styles.enSection}>Meals</Text>
      {MEALS.map((meal, index) => {
        const mealEntries = todayEntries.filter((entry) => entry.meal === meal);
        const mealTotal = totalForEntries(mealEntries, foodIndex);
        const first = mealEntries.map((entry) => foodIndex[entry.foodId]).find(Boolean);
        return <Pressable key={meal} onPress={() => mealEntries.length ? router.push('/(tabs)/log') : router.push('/(tabs)/search')} style={[styles.enMeal, index < MEALS.length - 1 && styles.enMealBorder]}>
          {first ? <FoodThumb food={first} size={48} radius={24} /> : <View style={styles.enMealEmpty}><Icon name="plus" color={colors.inkMuted} size={18} /></View>}
          <View style={styles.flex}>
            <Text style={styles.enMealTitle}>{mealName(meal)}</Text>
            <Text style={styles.mealFoods} numberOfLines={2}>{mealEntries.length ? mealItemNames(mealEntries, foodIndex, language) : t('todayNotLogged')}</Text>
          </View>
          {mealEntries.length ? <Text style={styles.mealEnergy}>{formatEnergy(mealTotal.energyKcal, profile.energyUnit, 0, language)}</Text> : null}
        </Pressable>;
      })}
      {hideAdvice ? null : <Card>
        <Text style={styles.insightKicker}>{t('todayNextMeal')}</Text>
        <Text style={styles.insightText}>{todayEntries.length ? t('todayBalanced') : t('todayAskMeal', { meal: mealName(slot) })}</Text>
        {todayEntries.length ? <Reveal label={t('todayHowToFix')}>{insight}</Reveal> : null}
        {todayEntries.length ? <Pressable onPress={() => setHideAdvice(true)} hitSlop={8}><Text style={styles.sectionHint}>{t('todaySkipAdvice')}</Text></Pressable> : null}
      </Card>}
      <Text style={styles.disclaimer}>{t('todayDisclaimer')}</Text>
    </Screen>;
  }

  return <Screen backgroundColor={zh ? '#FAFBF9' : undefined}>
    <StorageRecoveryBanner />
    <View style={styles.header}>
      <View style={styles.flex}>
        <Text style={[styles.greeting, zh && styles.greetingZh]}>{profile.firstName.trim() ? t('todayGreetingNamed', { hello, name: profile.firstName.trim() }) : hello}</Text>
        <Text style={[styles.eyebrow, zh && styles.eyebrowZh]}>{date}</Text>
      </View>
      <Pressable onPress={() => router.push('/weekly')} accessibilityLabel={t('stackWeekly')}>{zh ? <OverviewBrandMark size={42} /> : <BrandMarkTile size={42} />}</Pressable>
    </View>

    {comeback ? <Card style={styles.comeback}><Text style={styles.comebackText}>{comeback}</Text></Card> : null}

    <View style={[styles.hero, zh && styles.heroZh]}>
      <View style={styles.heroTop}>
        <View style={styles.flex}>
          <Text style={styles.heroLabel}>{left >= 0 ? t('todayLeftToday') : t('todayOverToday')}</Text>
          <Text style={styles.heroValue}>{formatEnergy(Math.abs(left), profile.energyUnit, 0, language).replace(/ (kJ|kcal)$/, '')}<Text style={styles.heroUnit}> {profile.energyUnit === 'kj' ? 'kJ' : 'kcal'}</Text></Text>
          <Text style={styles.heroMeta}>{t('todayEatenTarget', { eaten: formatEnergy(eatenShown, profile.energyUnit, 0, language), target: formatEnergy(target, profile.energyUnit, 0, language) })}</Text>
        </View>
        <Donut value={eatenShown} target={target} size={84} stroke={9} color="#9BE0B0" track="rgba(255,255,255,0.15)"><Text style={styles.dialValue}>{formatNumber(energyShare, 0, language)}%</Text></Donut>
      </View>
      <View style={styles.macros}>
        <Macro label={t('protein')} value={nutrientNumber(total.proteinG)} target={profile.targets.proteinG} color="#9BE0B0" language={language} />
        <Macro label={t('carbs')} value={nutrientNumber(total.carbsG)} target={Math.round(target * 0.5 / 4)} color="#9CCBEB" language={language} />
        <Macro label={t('fat')} value={nutrientNumber(total.fatG)} target={Math.round(target * 0.3 / 9)} color="#F2C27D" language={language} />
        <Macro label={t('fibreShort')} value={nutrientNumber(total.fibreG)} target={profile.targets.fibreG} color="#D8E6A0" language={language} />
      </View>
    </View>

    <View style={[styles.actions, largeText && styles.actionsWrap]}>{actions.map((action) => (
      <Pressable key={action.label} onPress={action.onPress} style={({ pressed }) => [styles.action, action.primary && !zh && styles.actionPrimary, zh && styles.actionZh, largeText && styles.actionRow, pressed && styles.pressed]}>
        <View style={[styles.actionIcon, action.primary && !zh && styles.actionIconPrimary, zh && styles.actionIconZh]}><Icon name={action.icon} color={zh ? '#104F40' : action.primary ? colors.brandDark : colors.brand} size={22} filled={action.primary && !zh} /></View>
        <Text style={[styles.actionLabel, action.primary && !zh && styles.actionLabelPrimary, zh && styles.actionLabelZh]} numberOfLines={largeText ? 2 : undefined}>{action.label}</Text>
        {zh || largeText ? null : <Text style={[styles.actionHint, action.primary && styles.actionHintPrimary]}>{action.hint}</Text>}
      </Pressable>
    ))}</View>
    {!ai ? <Pressable onPress={() => router.push('/ai-settings')}><Text style={styles.aiHint}>{t('todayAiHint')}</Text></Pressable> : null}

    {toast ? <View style={styles.toast}>
      <Text style={styles.toastText} numberOfLines={2}>{toast.text}</Text>
      {toast.entryId ? <Pressable onPress={() => { deleteEntry(toast.entryId as string); setToast(null); }} hitSlop={8}><Text style={styles.toastUndo}>{t('undo')}</Text></Pressable> : null}
    </View> : null}

    {shortcuts.length || lastMeal ? <View style={styles.gapSm}>
      <View style={styles.between}><Text style={styles.section}>{t('todayUsualMeal', { meal: mealName(slot) })}</Text><Text style={styles.sectionHint}>{t('todayLongPress')}</Text></View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.shortcutRow}>
        {lastMeal ? <Pressable onPress={() => router.push({ pathname: '/repeat-meal', params: { meal: slot, fromDateKey: lastMeal.dateKey, toDateKey: localDateKey() } })} style={[styles.shortcut, styles.shortcutRepeat, zh && styles.shortcutZh]}>
          <Icon name="backup" color={colors.amber} size={22} />
          <Text style={[styles.shortcutName, zh && styles.shortcutNameZh]} numberOfLines={zh ? 2 : 1}>{t('todayRepeatLast')}</Text>
          <Text style={[styles.shortcutMeta, zh && styles.shortcutMetaZh]} numberOfLines={2}>{t('todayRepeatMeta', { date: lastMeal.dateKey, meal: mealName(slot), names: mealItemNames(lastMeal.entries, foodIndex, language) })}</Text>
        </Pressable> : null}
        {shortcuts.map((food) => {
          const memory = portionMemory[food.id];
          return <Pressable key={food.id} onPress={() => quickLog(food)} onLongPress={() => router.push({ pathname: '/food/[id]', params: { id: food.id } })} style={({ pressed }) => [styles.shortcut, zh && styles.shortcutZh, pressed && styles.pressed]}>
            {zh ? <FoodThumb food={food} width={112} height={84} radius={12} /> : <FoodThumb food={food} size={40} />}
            <Text style={[styles.shortcutName, zh && styles.shortcutNameZh]} numberOfLines={zh ? 2 : 1}>{displayFoodName(food, language)}</Text>
            <Text style={[styles.shortcutMeta, zh && styles.shortcutMetaZh]} numberOfLines={1}>{describeServing(food, memory ? memory.servings * entryPortionShare(memory) : 1, language).label}</Text>
          </Pressable>;
        })}
      </ScrollView>
    </View> : null}

    {hideAdvice ? null : <Card style={[styles.insight, zh && styles.cardZh]}>
      <Text style={styles.insightKicker}>{t('todayNextMeal')}</Text>
      {flags.length ? <View style={styles.flagRow}>{flags.map((flag) => <Pill key={flag.label} icon={flag.icon} label={flag.label} tone={flag.tone} />)}</View>
        : <Text style={styles.insightText}>{todayEntries.length ? t('todayBalanced') : t('todayAskMeal', { meal: mealName(slot) })}</Text>}
      {todayEntries.length ? <Reveal label={t('todayHowToFix')}>{insight}</Reveal> : null}
      {todayEntries.length ? <Pressable onPress={() => setHideAdvice(true)} hitSlop={8}><Text style={styles.sectionHint}>{t('todaySkipAdvice')}</Text></Pressable> : null}
    </Card>}

    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.toolRow}>
      <Pill icon="pot" label={t('stackKitchen')} onPress={() => router.push('/kitchen')} />
      <Pill icon="store" label={t('todayEatOut')} onPress={() => router.push('/restaurant')} />
      <Pill icon="cup" label={t('todayMilkTea')} onPress={() => router.push('/drink')} />
      <Pill icon="calendar" label={t('plan')} onPress={() => router.push('/plan')} />
      <Pill icon="search" label={t('stackNearby')} onPress={() => router.push('/nearby')} />
      <Pill icon="chart" label={t('todayTrends')} onPress={() => router.push('/trends')} />
    </ScrollView>

    <Pressable onPress={() => router.push('/weekly')}>
      <Card style={[styles.weekly, zh && styles.cardZh]}>
        <View style={styles.weeklyHead}>
          <View style={styles.flex}>
            <Text style={styles.weeklyKicker}>{t('todayWeeklyKicker')}</Text>
            <Text style={styles.weeklyTitle}>{titleKey ? t(titleKey) : title.title}</Text>
          </View>
          <Donut value={variety.plants.length} target={VARIETY_GOAL} size={56} stroke={6} color={nutrientColors.fibre}>
            <Text style={styles.varietyValue}>{variety.plants.length}</Text>
          </Donut>
        </View>
        <Bars values={days.map((day) => day.energyKcal)} target={target} labels={dayLabels} highlight={days.length - 1} height={56} />
        <Text style={styles.weeklyLine}>{t('todayWeeklyLegend', { goal: VARIETY_GOAL })}</Text>
      </Card>
    </Pressable>

    <View style={styles.between}><Text style={styles.section}>{t('todayAte')}</Text><Pressable onPress={() => router.push('/(tabs)/log')}><Text style={styles.link}>{t('todayLogLink')}</Text></Pressable></View>
    <View style={zh ? styles.mealListZh : undefined}>
    {MEALS.map((meal, index) => {
      const mealEntries = todayEntries.filter((entry) => entry.meal === meal);
      const mealCards = cards.filter((card) => card.meal === meal);
      const mealTotal = totalForEntries(mealEntries, foodIndex);
      const first = mealEntries.map((entry) => foodIndex[entry.foodId]).find(Boolean);
      const isNow = meal === slot && !mealEntries.length;
      return <Pressable key={meal} onPress={() => mealEntries.length ? router.push('/(tabs)/log') : router.push('/quick-log')} style={[styles.mealRow, zh && styles.mealRowZh, zh && index < MEALS.length - 1 && styles.mealRowZhBorder, isNow && (zh ? styles.mealRowNowZh : styles.mealRowNow)]}>
        {/* Inside the divided list a full border would sit on the dividers, so the current meal gets a tint and an inner accent bar instead. */}
        {isNow && zh ? <View pointerEvents="none" style={styles.mealNowBarZh} /> : null}
        {first ? <FoodThumb food={first} size={44} /> : <View style={styles.mealDot}><Icon name="plus" color={isNow ? colors.brand : colors.inkMuted} size={18} /></View>}
        <View style={styles.flex}>
          <Text style={[styles.mealTitle, zh && styles.mealTitleZh]}>{mealName(meal)}</Text>
          <Text style={styles.mealFoods} numberOfLines={2}>{mealCards.length ? mealCards.map((card) => mealItemNames(card.entries, foodIndex, language)).join('；') : isNow ? t('todayLogNow') : t('todayNotLogged')}</Text>
        </View>
        {mealEntries.length ? <View style={styles.mealRight}>
          <Text style={styles.mealEnergy}>{formatEnergy(mealTotal.energyKcal, profile.energyUnit, 0, language)}</Text>
          <View style={styles.mealTrack}><View style={[styles.mealFill, { width: `${Math.min(100, percent(mealTotal.energyKcal, target))}%` }]} /></View>
        </View> : null}
      </Pressable>;
    })}
    </View>
    <Text style={styles.disclaimer}>{t('todayDisclaimer')}</Text>
  </Screen>;
}

function Macro({ label, value, target, color, language }: { label: string; value: number; target: number; color: string; language: AppLanguage }) {
  const share = percent(value, target);
  return <View style={styles.macro}>
    <Text style={styles.macroLabel}>{label}</Text>
    <Text style={styles.macroValue}>{formatNumber(value, 0, language)}<Text style={styles.macroTarget}>/{target}g</Text></Text>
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
  greetingZh: { color: '#192D27', fontSize: 30, fontWeight: '700', letterSpacing: -0.4 },
  eyebrow: { color: colors.inkMuted, fontSize: 13, marginTop: 2 },
  eyebrowZh: { color: '#5C6B64', fontSize: 14 },
  comeback: { backgroundColor: colors.amberSoft },
  comebackText: { color: colors.ink, fontSize: 14, lineHeight: 21 },
  hero: { backgroundColor: colors.brandDark, borderRadius: radii.lg, padding: spacing.xl, gap: spacing.md },
  heroZh: { backgroundColor: '#104F40', borderRadius: 16, padding: spacing.lg },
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
  actionsWrap: { flexWrap: 'wrap' },
  actionRow: { flexBasis: '45%', flexGrow: 1, flexDirection: 'row', justifyContent: 'flex-start', paddingHorizontal: spacing.md, gap: spacing.sm },
  action: { flex: 1, backgroundColor: colors.surface, borderRadius: radii.md, paddingVertical: spacing.md, alignItems: 'center', gap: 4 },
  actionPrimary: { backgroundColor: '#DDF0E2' },
  actionIcon: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.brandSoft, alignItems: 'center', justifyContent: 'center' },
  actionIconPrimary: { backgroundColor: '#B9E2C5' },
  actionLabel: { color: colors.ink, fontSize: 14, fontWeight: '800' },
  actionLabelPrimary: { color: colors.brandDark },
  actionHint: { color: colors.inkMuted, fontSize: 10 },
  actionHintPrimary: { color: colors.brandDark },
  actionZh: { backgroundColor: colors.white, borderWidth: 1, borderColor: '#E6EBE7', borderRadius: 14, paddingVertical: spacing.md },
  actionIconZh: { backgroundColor: 'transparent', width: 36, height: 36 },
  actionLabelZh: { color: '#192D27', fontSize: 13, fontWeight: '700' },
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
  shortcutZh: { width: 120, backgroundColor: colors.white, borderWidth: 1, borderColor: '#E6EBE7', borderRadius: 14, padding: 6, alignItems: 'stretch' },
  shortcutNameZh: { maxWidth: 108, fontSize: 13, textAlign: 'left' },
  shortcutMetaZh: { maxWidth: 108, fontSize: 11, textAlign: 'left' },
  cardZh: { borderWidth: 1, borderColor: '#E6EBE7', shadowOpacity: 0, elevation: 0 },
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
  mealListZh: { backgroundColor: colors.white, borderRadius: 16, borderWidth: 1, borderColor: '#E6EBE7', overflow: 'hidden' },
  mealRowZh: { backgroundColor: 'transparent', borderRadius: 0, paddingVertical: spacing.md },
  mealRowZhBorder: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: '#E6EBE7' },
  mealRowNowZh: { backgroundColor: colors.brandSoft },
  mealNowBarZh: { position: 'absolute', left: 0, top: 0, bottom: 0, width: 3, backgroundColor: colors.brand },
  mealTitleZh: { color: '#192D27', fontSize: 16 },
  mealEnergy: { color: colors.brandDark, fontSize: 13, fontWeight: '800' },
  disclaimer: { color: colors.inkMuted, fontSize: 11, lineHeight: 17, textAlign: 'center' },
  enTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  enBrand: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  enWordmark: { color: '#192D27', fontSize: 22, fontWeight: '700' },
  enTitleRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end' },
  enToday: { color: '#192D27', fontSize: 40, fontWeight: '600', fontFamily: fonts.serif },
  enDate: { color: colors.inkMuted, fontSize: 14, marginBottom: 8 },
  enEaten: { color: '#192D27', fontSize: 40, fontWeight: '700', letterSpacing: -1 },
  enTarget: { color: colors.inkMuted, fontSize: 18, fontWeight: '600' },
  enTrack: { height: 8, borderRadius: 4, backgroundColor: '#E6EBE7', overflow: 'hidden', marginTop: 10 },
  enFill: { height: '100%', backgroundColor: '#104F40' },
  enMeta: { color: colors.inkMuted, fontSize: 13, marginTop: 6 },
  enMacros: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 10 },
  enMacro: { color: '#192D27', fontSize: 15, fontWeight: '600' },
  enAdd: { minHeight: 54, borderRadius: 16, backgroundColor: '#104F40', alignItems: 'center', justifyContent: 'center' },
  enAddText: { color: colors.white, fontSize: 17, fontWeight: '700' },
  enSection: { color: '#192D27', fontSize: 22, fontWeight: '700', marginTop: 8 },
  enMeal: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: 12 },
  enMealBorder: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: '#E6EBE7' },
  enMealEmpty: { width: 48, height: 48, borderRadius: 24, backgroundColor: '#F3F5F3', alignItems: 'center', justifyContent: 'center' },
  enMealTitle: { color: '#192D27', fontSize: 16, fontWeight: '700' },
});
