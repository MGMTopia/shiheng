import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Icon } from '@/components/icons';
import { Card, PrimaryButton, Screen, TextButton, Title } from '@/components/ui';
import { colors, radii, spacing } from '@/constants/theme';
import { useFoodRepository } from '@/data/food-repository-context';
import {
  dateKeyToRecordedAt, defaultPortionShare, displayFoodName, foodSupportsOilLevel, formatEnergyPair, localDateKey,
  portionChoices, shiftDateKey,
} from '@/domain/nutrition';
import { useI18n } from '@/i18n/use-i18n';
import { useDiary, usePersonalFoods } from '@/store/nutrition-store';
import type { MealType, OilLevel } from '@/types/nutrition';
import { describeServing } from '@/domain/units';
import { describeLoggedSource } from '@/domain/source-copy';
import type { MessageKey } from '@/i18n/messages';
import { chromeStyles } from '@/components/chrome';

const meals: MealType[] = ['breakfast', 'lunch', 'dinner', 'snack'];
const oilLevels: OilLevel[] = ['light', 'normal', 'restaurant'];

export default function LogEntryScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { entries, updateEntry, deleteEntry } = useDiary();
  const { customFoods } = usePersonalFoods();
  const foods = useFoodRepository();
  const { t, language } = useI18n();
  const copy = language === 'en' ? {
    missing: 'This entry could not be found.',
    date: 'Date',
    prevDay: 'Previous day',
    nextDay: 'Next day',
    today: 'Today',
    backfill: 'Backfill',
    portion: 'Portion',
    oil: 'Oil',
    shared: 'Shared dish',
    people: (count: number) => `${count} ${count === 1 ? 'person' : 'people'}`,
    meal: 'Meal',
    hint: (energy: string) => `${energy} / 100g. To change the food, go back to search, add it again, then delete this entry.`,
    save: 'Save changes',
    deleteThis: 'Delete this entry',
  } : {
    missing: '找不到这条记录。',
    date: '日期',
    prevDay: '前一天',
    nextDay: '后一天',
    today: '今天',
    backfill: '补记',
    portion: '份量',
    oil: '用油',
    shared: '合菜',
    people: (count: number) => `${count} 人`,
    meal: '餐次',
    hint: (energy: string) => `${energy} / 100g。更换食物可返回搜索后重新添加，再删除这条。`,
    save: '保存修改',
    deleteThis: '删除这条',
  };
  const entry = entries.find((item) => item.id === id);
  const foodIndex = foods.getByIds(entry ? [entry.foodId] : [], customFoods);
  const food = entry ? foodIndex[entry.foodId] : undefined;
  const [servings, setServings] = useState(entry?.servings ?? 1);
  const [meal, setMeal] = useState<MealType>(entry?.meal ?? 'lunch');
  const [dateKey, setDateKey] = useState(entry ? localDateKey(new Date(entry.recordedAt)) : localDateKey());
  const [oilLevel, setOilLevel] = useState<OilLevel>(entry?.oilLevel ?? 'normal');
  const [sharedWith, setSharedWith] = useState(entry?.sharedWith ?? 1);
  const [portionShare, setPortionShare] = useState(entry?.portionShare ?? 1);
  const showOil = food ? foodSupportsOilLevel(food) : false;
  const todayKey = localDateKey();

  const save = () => {
    if (!entry) return;
    updateEntry(entry.id, {
      servings,
      meal,
      recordedAt: dateKeyToRecordedAt(dateKey, new Date(entry.recordedAt)),
      oilLevel: showOil ? oilLevel : undefined,
      sharedWith,
      portionShare,
    });
    router.back();
  };

  if (!entry || !food) {
    return <Screen><Card><Text style={styles.missing}>{copy.missing}</Text></Card></Screen>;
  }

  return <Screen>
    <View><Title style={styles.title}>{t('stackLogEntry')}</Title><Text style={styles.subtitle}>{displayFoodName(food, language)}</Text><Text style={styles.hint}>{describeLoggedSource(food, entry, language)}</Text></View>
    <View style={styles.section}><Text style={styles.label}>{copy.date}</Text>
      <View style={styles.row}>
        <Pressable onPress={() => setDateKey(shiftDateKey(dateKey, -1))} style={styles.step}><Text style={styles.stepText}>{t('logPrevDay')}</Text></Pressable>
        <Text style={styles.date}>{dateKey}{dateKey === todayKey ? ` · ${t('today')}` : dateKey < todayKey ? ` · ${copy.backfill}` : ''}</Text>
        <Pressable onPress={() => setDateKey(shiftDateKey(dateKey, 1))} style={styles.step}><Text style={styles.stepText}>{t('logNextDay')}</Text></Pressable>
      </View>
    </View>
    <View style={styles.section}><Text style={styles.label}>{copy.portion}</Text>
      <View style={styles.row}>
        <Pressable onPress={() => setServings((value) => Math.max(0.5, value - 0.5))} style={styles.step}><Icon name="minus" color={colors.brand} size={16} /></Pressable>
        <Text style={styles.date}>{describeServing(food, servings, language).full}</Text>
        <Pressable onPress={() => setServings((value) => Math.min(5, value + 0.5))} style={styles.step}><Icon name="plus" color={colors.brand} size={16} /></Pressable>
      </View>
    </View>
    {showOil ? <View style={styles.section}><Text style={styles.label}>{copy.oil}</Text><View style={styles.chips}>{oilLevels.map((level) => <Pressable key={level} onPress={() => setOilLevel(level)} style={[styles.chip, oilLevel === level && styles.chipActive]}><Text style={[styles.chipText, oilLevel === level && styles.chipTextActive]}>{oilLevelLabel(level, t)}</Text></Pressable>)}</View></View> : null}
    <View style={styles.section}><Text style={styles.label}>{copy.shared}</Text>
      <View style={styles.row}>
        <Pressable onPress={() => { const people = Math.max(1, sharedWith - 1); setSharedWith(people); setPortionShare(defaultPortionShare(people)); }} style={styles.step}><Icon name="minus" color={colors.brand} size={16} /></Pressable>
        <Text style={styles.date}>{copy.people(sharedWith)}</Text>
        <Pressable onPress={() => { const people = Math.min(8, sharedWith + 1); setSharedWith(people); setPortionShare(defaultPortionShare(people)); }} style={styles.step}><Icon name="plus" color={colors.brand} size={16} /></Pressable>
      </View>
      <View style={styles.chips}>{portionChoices.map((choice) => <Pressable key={choice.label} onPress={() => setPortionShare(choice.value)} style={[styles.chip, Math.abs(portionShare - choice.value) < 0.02 && styles.chipActive]}><Text style={[styles.chipText, Math.abs(portionShare - choice.value) < 0.02 && styles.chipTextActive]}>{choice.value === 1 ? t('wholeServe') : choice.label}</Text></Pressable>)}</View>
    </View>
    <View style={styles.section}><Text style={styles.label}>{copy.meal}</Text><View style={styles.chips}>{meals.map((item) => <Pressable key={item} onPress={() => setMeal(item)} style={[styles.chip, meal === item && styles.chipActive]}><Text style={[styles.chipText, meal === item && styles.chipTextActive]}>{t(item)}</Text></Pressable>)}</View></View>
    <Text style={styles.hint}>{copy.hint(formatEnergyPair(food.nutrientsPer100g.energyKcal, language))}</Text>
    <PrimaryButton label={copy.save} onPress={save} />
    <TextButton label={copy.deleteThis} tone="danger" onPress={() => { deleteEntry(entry.id); router.back(); }} />
  </Screen>;
}

function oilLevelLabel(level: OilLevel, t: (key: MessageKey) => string): string {
  if (level === 'light') return t('oilLight');
  if (level === 'restaurant') return t('oilRestaurant');
  return t('oilNormal');
}

const styles = chromeStyles(StyleSheet.create({
  title: { color: colors.ink, fontSize: 28, fontWeight: '800' }, subtitle: { color: colors.inkMuted, fontSize: 14, marginTop: 4 },
  section: { gap: spacing.sm }, label: { color: colors.ink, fontSize: 15, fontWeight: '700' },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.md },
  date: { color: colors.ink, fontSize: 15, fontWeight: '700' },
  step: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: radii.pill, backgroundColor: colors.brandSoft },
  stepText: { color: colors.brand, fontWeight: '700' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  chip: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: radii.pill, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border },
  chipActive: { backgroundColor: colors.brand, borderColor: colors.brand },
  chipText: { color: colors.inkMuted, fontSize: 13, fontWeight: '700' }, chipTextActive: { color: colors.white },
  hint: { color: colors.inkMuted, fontSize: 12, lineHeight: 18 }, missing: { color: colors.red, textAlign: 'center' },
}));
