import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Icon } from '@/components/icons';
import { Card, Chip, LoadingScreen, Notice, PrimaryButton, Screen, SecondaryButton, TextButton, Title } from '@/components/ui';
import { colors, radii, spacing } from '@/constants/theme';
import { useFoodRepository } from '@/data/food-repository-context';
import { displayFoodName, entryIntake, entryPortionShare, foodSupportsOilLevel, formatEnergy, localDateKey } from '@/domain/nutrition';
import { draftRepeatMeal, mealEntriesForDate, writableRepeatItems, type RepeatDraftItem } from '@/domain/repeat-meal';
import { describeLoggedSource } from '@/domain/source-copy';
import { describeServing } from '@/domain/units';
import { useI18n } from '@/i18n/use-i18n';
import { useDiary, usePersonalFoods, useProfile, useSession } from '@/store/nutrition-store';
import type { MealType, OilLevel } from '@/types/nutrition';
import { chromeStyles } from '@/components/chrome';

function firstParam(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

function newGroupId(): string {
  return `repeat-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
}

function isMeal(value: string | undefined): value is MealType {
  return value === 'breakfast' || value === 'lunch' || value === 'dinner' || value === 'snack';
}

function formatDay(dateKey: string, locale: string): string {
  return new Intl.DateTimeFormat(locale, { month: 'short', day: 'numeric', weekday: 'short' }).format(new Date(`${dateKey}T12:00:00`));
}

export default function RepeatMealScreen() {
  const params = useLocalSearchParams<{ meal?: string; fromDateKey?: string; toDateKey?: string }>();
  const mealParam = firstParam(params.meal);
  const fromDateKey = firstParam(params.fromDateKey) ?? '';
  const toDateKey = firstParam(params.toDateKey) ?? localDateKey();
  const meal: MealType = isMeal(mealParam) ? mealParam : 'dinner';
  const { entries, addEntry } = useDiary();
  const { customFoods } = usePersonalFoods();
  const { profile } = useProfile();
  const { hydrated } = useSession();
  const foods = useFoodRepository();
  const { t, language, locale } = useI18n();
  const sourceEntries = useMemo(() => mealEntriesForDate(entries, meal, fromDateKey), [entries, fromDateKey, meal]);
  const foodIndex = foods.getByIds(sourceEntries.map((entry) => entry.foodId), customFoods);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<RepeatDraftItem[] | null>(null);
  const saved = useRef(false);
  const items = draft ?? draftRepeatMeal(sourceEntries, foodIndex);
  const writable = writableRepeatItems(items);
  const missingCount = items.filter((item) => item.missing).length;
  const todayKey = localDateKey();

  if (!hydrated) return <LoadingScreen />;

  const update = (key: string, patch: Partial<RepeatDraftItem>) => {
    setDraft(items.map((item) => item.key === key ? { ...item, ...patch } : item));
  };

  const save = () => {
    if (!writable.length || saved.current) return;
    saved.current = true;
    const mealGroupId = newGroupId();
    for (const item of writable) {
      addEntry({
        foodId: item.foodId,
        servings: item.servings,
        meal,
        dateKey: toDateKey,
        oilLevel: item.oilLevel,
        sharedWith: item.sharedWith,
        portionShare: item.portionShare,
        mealGroupId,
      });
    }
    router.replace({ pathname: '/(tabs)/log', params: { dateKey: toDateKey } });
  };

  if (!sourceEntries.length) {
    return <Screen>
      <Title style={styles.title}>{t('repeatTitle')}</Title>
      <Notice>{t('repeatEmpty')}</Notice>
      <SecondaryButton label={t('cancel')} onPress={() => router.back()} />
    </Screen>;
  }

  return <Screen>
    <View>
      <Title style={styles.title}>{t('repeatTitle')}</Title>
      <Text style={styles.subtitle}>{t('repeatFromTo', {
        from: `${formatDay(fromDateKey, locale)} · ${t(meal)}`,
        to: `${toDateKey === todayKey ? t('today') : formatDay(toDateKey, locale)} · ${t(meal)}`,
      })}</Text>
    </View>
    <Notice>{t('repeatKeepSource')}</Notice>
    {missingCount ? <Notice tone="warn">{t('repeatMissing', { count: missingCount })}</Notice> : null}

    {items.map((item) => {
      const food = foodIndex[item.foodId];
      const name = food ? displayFoodName(food, language) : t('repeatMissingName');
      const share = entryPortionShare(item);
      return <Card key={item.key} style={[styles.row, !item.included && styles.excluded]}>
        <View style={styles.head}>
          <View style={styles.flex}>
            <Text style={styles.name}>{name}</Text>
            <Text style={styles.meta}>{describeLoggedSource(food, item, language)}</Text>
          </View>
          {editing && !item.missing ? <TextButton label={item.included ? t('repeatSkip') : t('repeatRestore')} onPress={() => update(item.key, { included: !item.included })} /> : null}
        </View>
        {food && item.included ? <Text style={styles.energy}>{describeServing(food, item.servings * share, language).full} · {formatEnergy(entryIntake(food, { ...item, id: item.key, meal, recordedAt: '' }).energyKcal, profile.energyUnit, 0, language)}</Text> : null}
        {editing && food && item.included ? <>
          <View style={styles.stepRow}>
            <Pressable onPress={() => update(item.key, { servings: Math.max(0.5, Math.round((item.servings - 0.5) * 10) / 10) })} style={styles.step}><Icon name="minus" color={colors.brand} size={16} /></Pressable>
            <Text style={styles.serve}>{describeServing(food, item.servings, language).full}{share < 1 ? ` · ${t('wholeServe')}` : ''}</Text>
            <Pressable onPress={() => update(item.key, { servings: Math.min(5, Math.round((item.servings + 0.5) * 10) / 10) })} style={styles.step}><Icon name="plus" color={colors.brand} size={16} /></Pressable>
          </View>
          {(item.sharedWith ?? 1) > 1 || share < 0.99 ? <View style={styles.chips}>
            <Chip label={t('shareJustMine')} active={share >= 0.99} onPress={() => update(item.key, { portionShare: 1 })} />
            {[0.5, 0.25, 1 / 3].map((value) => (
              <Chip key={value} label={`${t('shareMine')} ${Math.round(value * 100)}%`} active={Math.abs(share - value) < 0.02} onPress={() => update(item.key, { portionShare: value })} />
            ))}
          </View> : null}
          {foodSupportsOilLevel(food) ? <View style={styles.chips}>
            {(['light', 'normal', 'restaurant'] as OilLevel[]).map((level) => (
              <Chip key={level} label={level === 'light' ? t('oilLight') : level === 'restaurant' ? t('oilRestaurant') : t('oilNormal')} active={(item.oilLevel ?? 'normal') === level} onPress={() => update(item.key, { oilLevel: level })} />
            ))}
          </View> : null}
        </> : null}
      </Card>;
    })}

    <Text style={styles.hint}>{t('repeatMealLocked', { meal: t(meal) })}</Text>

    {editing ? <PrimaryButton label={t('repeatSave', { count: writable.length })} onPress={save} disabled={!writable.length} />
      : <>
        <PrimaryButton label={t('repeatAsIs')} onPress={save} disabled={!writable.length || missingCount > 0} />
        <SecondaryButton label={t('repeatMakeChanges')} onPress={() => { setDraft(items); setEditing(true); }} />
      </>}
    <TextButton label={t('cancel')} onPress={() => router.back()} />
  </Screen>;
}

const styles = chromeStyles(StyleSheet.create({
  title: { color: colors.ink, fontSize: 28, fontWeight: '800', letterSpacing: -0.7 },
  subtitle: { color: colors.inkMuted, fontSize: 13, marginTop: 5, lineHeight: 19 },
  row: { gap: spacing.sm },
  excluded: { opacity: 0.55 },
  head: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md },
  flex: { flex: 1, gap: 4 },
  name: { color: colors.ink, fontSize: 16, fontWeight: '800' },
  meta: { color: colors.inkMuted, fontSize: 12, lineHeight: 18 },
  energy: { color: colors.brandDark, fontSize: 13, fontWeight: '700' },
  stepRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  step: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: radii.pill, backgroundColor: colors.brandSoft },
  serve: { color: colors.ink, fontSize: 14, fontWeight: '700', flex: 1 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  hint: { color: colors.inkMuted, fontSize: 12, lineHeight: 18 },
}));
