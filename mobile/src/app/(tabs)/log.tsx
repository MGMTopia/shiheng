import { router, useLocalSearchParams } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { rowMotion } from '@/components/motion';
import { useState } from 'react';
import { appAlert } from '@/components/app-alert';
import { Card, LoadingScreen, PrimaryButton, Screen, SectionTitle, TextButton, Title } from '@/components/ui';
import { StorageRecoveryBanner } from '@/components/storage-recovery-banner';
import { colors, overview, spacing } from '@/constants/theme';
import { useFoodRepository } from '@/data/food-repository-context';
import { closestPortionLabel, displayFoodName, entriesForDate, entryPortionShare, foodGroupServes, formatEnergy, formatEnergyPair, formatNumber, latestMealBefore, localDateKey, mealCardsForDate, shiftDateKey, totalForEntries, withSnapshotFoods } from '@/domain/nutrition';
import { useI18n } from '@/i18n/use-i18n';
import { useDiary, usePersonalFoods, useProfile, useRecipes, useSession } from '@/store/nutrition-store';
import type { AppLanguage, Food, FoodLogEntry, MealType, OilLevel } from '@/types/nutrition';
import { describeServing } from '@/domain/units';
import { describeLoggedSource } from '@/domain/source-copy';
import { chromeStyles } from '@/components/chrome';

const meals: MealType[] = ['breakfast', 'lunch', 'dinner', 'snack'];

function mealItemNames(entries: FoodLogEntry[], foodIndex: Record<string, Food>, language: AppLanguage): string {
  return entries.map((entry) => {
    const food = foodIndex[entry.foodId];
    return food ? displayFoodName(food, language) : null;
  }).filter(Boolean).join(language === 'en' ? ', ' : '、');
}

function oilLabel(level: OilLevel, t: (key: 'oilLight' | 'oilNormal' | 'oilRestaurant') => string): string {
  return level === 'light' ? t('oilLight') : level === 'restaurant' ? t('oilRestaurant') : t('oilNormal');
}

function portionShareLabel(value: number, wholeServe: string): string {
  const label = closestPortionLabel(value);
  return label === '整份' ? wholeServe : label;
}

function formatLogDate(dateKey: string, locale: string): string {
  return new Intl.DateTimeFormat(locale, { year: 'numeric', month: 'short', day: 'numeric', weekday: 'short' }).format(new Date(`${dateKey}T12:00:00`));
}

export default function LogScreen() {
  const { entries, deleteEntry, copyMeal, undoDelete, undoLabel } = useDiary();
  const { profile } = useProfile();
  const { customFoods } = usePersonalFoods();
  const { saveRecipeFromMeal } = useRecipes();
  const { hydrated } = useSession();
  const foods = useFoodRepository();
  const { t, tn, language, locale } = useI18n();
  const zh = language === 'zh';
  const params = useLocalSearchParams<{ dateKey?: string }>();
  const paramDate = Array.isArray(params.dateKey) ? params.dateKey[0] : params.dateKey;
  const [dateKey, setDateKey] = useState(paramDate && /^\d{4}-\d{2}-\d{2}$/.test(paramDate) ? paramDate : localDateKey());
  const [copiedIds, setCopiedIds] = useState<string[]>([]);
  const [seenParam, setSeenParam] = useState(paramDate);
  if (paramDate && paramDate !== seenParam && /^\d{4}-\d{2}-\d{2}$/.test(paramDate)) {
    setSeenParam(paramDate);
    setDateKey(paramDate);
  }
  if (!hydrated) return <LoadingScreen />;
  const todayKey = localDateKey();
  const yesterdayKey = shiftDateKey(dateKey, -1);
  const today = entriesForDate(entries, dateKey);
  const foodIndex = withSnapshotFoods(foods.getByIds(entries.map((entry) => entry.foodId), customFoods), entries);
  const total = totalForEntries(today, foodIndex);
  const groups = foodGroupServes(today, foodIndex);
  const cards = mealCardsForDate(entries, dateKey);
  const isToday = dateKey === todayKey;
  const dateLabel = isToday ? t('today') : formatLogDate(dateKey, locale);
  const undoCount = undoLabel?.match(/(\d+)/)?.[1];
  const undoText = undoLabel ? (undoCount ? tn('undoOne', 'undoMany', Number(undoCount)) : t('undoOne')) : null;

  return <Screen>
    <StorageRecoveryBanner />
    <View><Title style={[styles.title, zh && styles.titleZh]}>{isToday ? t('logTitle') : t('logBackfillTitle', { date: dateLabel })}</Title><Text style={styles.subtitle}>{t('logSubtitle')}</Text></View>
    <View style={styles.dateRow}>
      <TextButton label={t('logPrevDay')} onPress={() => setDateKey(shiftDateKey(dateKey, -1))} />
      <Text style={styles.dateLabel}>{dateLabel}</Text>
      <TextButton label={dateKey < todayKey ? t('logNextDay') : t('today')} onPress={() => setDateKey(dateKey < todayKey ? shiftDateKey(dateKey, 1) : todayKey)} />
    </View>
    {undoText ? <Card style={styles.yesterdayCard}><Text style={styles.yesterdayTitle}>{undoText}</Text><TextButton label={t('undo')} onPress={undoDelete} /></Card> : null}
    {copiedIds.length ? <Card style={styles.yesterdayCard}><Text style={styles.yesterdayTitle}>{t('logCopiedCount', { count: copiedIds.length })}</Text><TextButton label={t('undo')} onPress={() => { copiedIds.forEach((id) => deleteEntry(id)); setCopiedIds([]); }} /></Card> : null}
    {isToday ? <TextButton label={t('logBackfillYesterday')} onPress={() => router.push({ pathname: '/(tabs)/search', params: { dateKey: shiftDateKey(todayKey, -1) } })} /> : null}
    <Card style={styles.summary}>
      <View style={styles.energyHeader}><View><Text style={styles.summaryLabel}>{t('logTotalEnergy')}</Text><Text style={styles.summaryEnergy}>{formatEnergy(total.energyKcal, profile.energyUnit, 0, language)}</Text></View><Text style={styles.itemCount}>{tn('logItemCountOne', 'logItemCountOther', today.length)}</Text></View>
      <Text style={styles.pair}>{formatEnergyPair(total.energyKcal, language)}</Text>
      <Text style={styles.groupLine}>{t('logGroupLine', {
        veg: formatNumber(groups.vegetableServes, 1, language),
        vegTarget: profile.targets.vegetableServes,
        fruit: formatNumber(groups.fruitServes, 1, language),
        grain: formatNumber(groups.grainServes, 1, language),
        grainTarget: profile.targets.grainServes,
        protein: formatNumber(groups.proteinServes, 1, language),
        proteinTarget: profile.targets.proteinServes,
        sodium: formatNumber(total.sodiumMg, 0, language),
      })}</Text>
    </Card>

    {meals.map((meal) => {
      const previous = latestMealBefore(entries, meal, dateKey);
      const mealCards = cards.filter((card) => card.meal === meal);
      const mealEntries = today.filter((entry) => entry.meal === meal);
      const mealTotal = totalForEntries(mealEntries, foodIndex);
      return <View key={meal} style={styles.mealSection}>
        <SectionTitle action={<View style={styles.mealActions}><Text style={styles.mealEnergy}>{mealEntries.length ? formatEnergy(mealTotal.energyKcal, profile.energyUnit, 0, language) : ''}</Text>{mealEntries.length > 0 && <TextButton label={t('logCopyMeal')} onPress={() => setCopiedIds(copyMeal(meal, dateKey, todayKey))} />}</View>}>{t(meal)}</SectionTitle>
        {previous && localDateKey(new Date(previous.entries[0].recordedAt)) === yesterdayKey ? (
          <Card style={styles.yesterdayCard}>
            <Text style={styles.yesterdayTitle}>{t('logPreviousDay', { names: mealItemNames(previous.entries, foodIndex, language) })}</Text>
            <View style={styles.mealActions}>
              <TextButton label={isToday ? t('logCopyToToday') : t('logCopyToDay')} onPress={() => setCopiedIds(copyMeal(meal, previous.dateKey, dateKey))} />
              <TextButton label={t('logMakeChanges')} onPress={() => router.push({ pathname: '/repeat-meal', params: { meal, fromDateKey: previous.dateKey, toDateKey: dateKey } })} />
            </View>
          </Card>
        ) : null}
        <Card style={styles.mealCard}>
          {mealEntries.length === 0 ? <Text style={styles.empty}>{t('logNotYet')}</Text> : mealCards.map((card, cardIndex) => (
            <Animated.View key={card.id} {...rowMotion} style={cardIndex < mealCards.length - 1 ? styles.cardBlock : undefined}>
              {card.entries.map((entry, index) => {
                const food = foodIndex[entry.foodId];
                if (!food) return <View key={entry.id} style={[styles.entryRow, index < card.entries.length - 1 && styles.entryBorder]}>
                  <View style={styles.entryMain}>
                    <Text style={styles.entryName}>{t('repeatMissingName')}</Text>
                    <Text style={styles.entryMeta}>{describeLoggedSource(undefined, entry, language)}</Text>
                  </View>
                  <View style={styles.entryActions}><TextButton label={t('delete')} tone="danger" onPress={() => deleteEntry(entry.id)} /></View>
                </View>;
                const share = entryPortionShare(entry);
                const people = entry.sharedWith ?? 1;
                const oil = entry.oilLevel && entry.oilLevel !== 'normal' ? oilLabel(entry.oilLevel, t) : null;
                return <View key={entry.id} style={[styles.entryRow, index < card.entries.length - 1 && styles.entryBorder]}>
                  <View style={styles.entryMain}>
                    <Text style={styles.entryName}>{displayFoodName(food, language)}</Text>
                    <Text style={styles.entryMeta}>
                      {food.tags.includes('snapshot') ? `× ${Math.round(entry.servings * share * 100) / 100}` : describeServing(food, entry.servings * share, language).full}
                      {people > 1 ? ` · ${t('logShared', { people, share: portionShareLabel(share, t('wholeServe')) })}` : ''}
                      {oil ? ` · ${oil}` : ''}
                    </Text>
                    <Text style={styles.entryMeta}>{describeLoggedSource(food, entry, language)}</Text>
                  </View>
                  <View style={styles.entryActions}><TextButton label={t('logEdit')} onPress={() => router.push({ pathname: '/log-entry/[id]', params: { id: entry.id } })} /><TextButton label={t('delete')} tone="danger" onPress={() => deleteEntry(entry.id)} /></View>
                </View>;
              })}
            </Animated.View>
          ))}
        </Card>
        {mealEntries.length > 0 ? <TextButton label={t('logSaveRecipe')} onPress={() => {
          const recipe = saveRecipeFromMeal(meal, dateKey);
          if (recipe) appAlert(t('logSavedTitle'), t('logSavedBody', { name: language === 'en' ? (recipe.nameEn || recipe.nameZh) : recipe.nameZh }));
        }} /> : null}
      </View>;
    })}
    <PrimaryButton label={isToday ? t('logAddMore') : t('logBackfill')} onPress={() => router.push({ pathname: '/(tabs)/search', params: { dateKey } })} />
  </Screen>;
}

const styles = chromeStyles(StyleSheet.create({
  title: { color: colors.ink, fontSize: 28, fontWeight: '800', letterSpacing: -0.7 }, titleZh: { color: overview.ink, fontSize: 30, fontWeight: '700', letterSpacing: -0.4 }, subtitle: { color: colors.inkMuted, fontSize: 13, marginTop: 5, lineHeight: 19 },
  summary: { gap: spacing.sm }, energyHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' }, summaryLabel: { color: colors.inkMuted, fontSize: 12, fontWeight: '600' },
  summaryEnergy: { color: colors.ink, fontSize: 32, fontWeight: '800', marginTop: 2 }, pair: { color: colors.inkMuted, fontSize: 12 },
  groupLine: { color: colors.ink, fontSize: 12, lineHeight: 18 },
  itemCount: { color: colors.brand, fontSize: 12, fontWeight: '700', backgroundColor: colors.brandSoft, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 999 },
  mealSection: { gap: spacing.sm }, mealActions: { flexDirection: 'row', alignItems: 'center', gap: spacing.md }, mealEnergy: { color: colors.inkMuted, fontSize: 12, fontWeight: '600' }, mealCard: { paddingVertical: 3 },
  dateRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }, dateLabel: { color: colors.ink, fontSize: 15, fontWeight: '700' },
  yesterdayCard: { backgroundColor: colors.brandSoft, borderColor: '#C1DBC8', gap: spacing.sm },
  yesterdayTitle: { flex: 1, color: colors.ink, fontSize: 13, fontWeight: '600' },
  cardBlock: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border, marginBottom: spacing.sm, paddingBottom: spacing.sm },
  entryRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: spacing.md }, entryBorder: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border }, entryMain: { flex: 1, gap: 3 },
  entryName: { color: colors.ink, fontSize: 15, fontWeight: '700' }, entryMeta: { color: colors.inkMuted, fontSize: 12, lineHeight: 18 }, entryActions: { flexDirection: 'row', alignItems: 'center', gap: spacing.md }, empty: { color: colors.inkMuted, fontSize: 13, textAlign: 'center', paddingVertical: spacing.lg },
}));
