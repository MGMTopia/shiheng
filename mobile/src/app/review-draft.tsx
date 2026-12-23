import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { FoodThumb } from '@/components/food-thumb';
import { Card, Chip, PrimaryButton, Screen, TextButton, Title } from '@/components/ui';
import { colors, overview, spacing } from '@/constants/theme';
import { useFoodRepository } from '@/data/food-repository-context';
import { displayFoodName, formatEnergy, localDateKey, nutrientsForServing } from '@/domain/nutrition';
import { describeServing } from '@/domain/units';
import { useI18n } from '@/i18n/use-i18n';
import { clearEnglishDraft, removeEnglishDraft, setEnglishDraftMeal, useEnglishDraft } from '@/services/english-draft';
import { useDiary, usePersonalFoods, useProfile } from '@/store/nutrition-store';
import type { MealType } from '@/types/nutrition';
import { chromeStyles } from '@/components/chrome';

const MEALS: MealType[] = ['breakfast', 'lunch', 'dinner', 'snack'];

function newGroupId(): string {
  return `draft-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
}

export default function ReviewDraftScreen() {
  const draft = useEnglishDraft();
  const { addEntry } = useDiary();
  const { customFoods } = usePersonalFoods();
  const { profile } = useProfile();
  const foods = useFoodRepository();
  const { t, language } = useI18n();
  const foodIndex = foods.getByIds(draft.map((item) => item.foodId), customFoods);
  const meal = draft[0]?.meal ?? 'lunch';
  const dateKey = draft[0]?.dateKey;
  const total = draft.reduce((sum, item) => {
    const food = foodIndex[item.foodId];
    return food ? sum + nutrientsForServing(food, item.servings).energyKcal * (item.portionShare ?? 1) : sum;
  }, 0);

  const confirm = () => {
    if (!draft.length) return;
    const mealGroupId = newGroupId();
    for (const item of draft) {
      addEntry({
        foodId: item.foodId,
        servings: item.servings,
        meal: item.meal,
        dateKey: item.dateKey,
        oilLevel: item.oilLevel,
        sharedWith: item.sharedWith,
        portionShare: item.portionShare,
        mealGroupId,
      });
    }
    clearEnglishDraft();
    router.replace(dateKey && dateKey !== localDateKey() ? { pathname: '/(tabs)/log', params: { dateKey } } : '/(tabs)');
  };

  return <Screen>
    <Title style={styles.title}>{t('reviewDraftTitle')}</Title>
    <Text style={styles.body}>{t('reviewDraftBody', { meal: t(meal) })}</Text>
    <View style={styles.meals}>{MEALS.map((item) => <Chip key={item} label={t(item)} active={meal === item} onPress={() => setEnglishDraftMeal(item)} />)}</View>
    {draft.map((item) => {
      const food = foodIndex[item.foodId];
      if (!food) return <Card key={item.foodId}><Text style={styles.body}>{t('repeatMissingName')}</Text><TextButton label={t('delete')} tone="danger" onPress={() => removeEnglishDraft(item.foodId)} /></Card>;
      return <Pressable key={item.foodId} onPress={() => router.push({ pathname: '/food/[id]', params: { id: food.id, draft: '1', dateKey: item.dateKey ?? '' } })}>
        <Card style={styles.row}>
          <FoodThumb food={food} size={52} />
          <View style={styles.flex}>
            <Text style={styles.name}>{displayFoodName(food, language)}</Text>
            <Text style={styles.meta}>{describeServing(food, item.servings, language).full}</Text>
          </View>
          <Text style={styles.energy}>{formatEnergy(nutrientsForServing(food, item.servings).energyKcal * (item.portionShare ?? 1), profile.energyUnit, 0, language)}</Text>
        </Card>
      </Pressable>;
    })}
    {!draft.length ? <Text style={styles.body}>{t('reviewDraftEmpty')}</Text> : null}
    <Text style={styles.total}>{formatEnergy(total, profile.energyUnit, 0, language)}</Text>
    <PrimaryButton label={t('reviewDraftConfirm', { count: draft.length })} onPress={confirm} disabled={!draft.length} />
    <TextButton label={t('cancel')} onPress={() => router.back()} />
  </Screen>;
}

const styles = chromeStyles(StyleSheet.create({
  title: { color: overview.ink, fontSize: 30, fontWeight: '700', letterSpacing: -0.4 },
  body: { color: colors.inkMuted, fontSize: 14, lineHeight: 21 },
  meals: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  flex: { flex: 1, gap: 3 },
  name: { color: overview.ink, fontSize: 16, fontWeight: '700' },
  meta: { color: colors.inkMuted, fontSize: 13 },
  energy: { color: overview.brand, fontSize: 13, fontWeight: '800' },
  total: { color: overview.ink, fontSize: 22, fontWeight: '800' },
}));
