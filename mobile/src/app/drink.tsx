import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Card, Chip, PrimaryButton, Screen } from '@/components/ui';
import { colors, spacing } from '@/constants/theme';
import { DRINK_TEMPLATES, DRINK_TOPPINGS, SUGAR_LEVELS } from '@/data/drink-templates';
import { adjustDrink, drinkDraft } from '@/domain/drinks';
import { formatEnergy, formatNumber, suggestedMealSlot } from '@/domain/nutrition';
import { useDiary, usePersonalFoods, useProfile } from '@/store/nutrition-store';

export default function DrinkScreen() {
  const { createCustomFood } = usePersonalFoods();
  const { addEntry } = useDiary();
  const { profile } = useProfile();
  const [drinkId, setDrinkId] = useState(DRINK_TEMPLATES[0].id);
  const [sugarId, setSugarId] = useState('30');
  const [toppings, setToppings] = useState<string[]>([]);
  const template = DRINK_TEMPLATES.find((item) => item.id === drinkId) ?? DRINK_TEMPLATES[0];
  const adjusted = useMemo(() => adjustDrink(template, sugarId, toppings), [sugarId, template, toppings]);

  const toggleTopping = (id: string) => {
    setToppings((current) => current.includes(id) ? current.filter((item) => item !== id) : [...current, id]);
  };

  const logDrink = () => {
    const created = createCustomFood(drinkDraft(template, sugarId, toppings), {
      type: 'recipe',
      label: '按糖度和配料估算的饮品，不是实验室实测。',
      region: 'AU/CN',
      confidence: 'estimate',
      updatedAt: new Date().toISOString().slice(0, 10),
      dataset: 'recipe-estimate',
    });
    addEntry({ foodId: created.id, servings: 1, meal: suggestedMealSlot() });
    router.replace('/(tabs)');
  };

  return <Screen footer={<PrimaryButton label={`记入这一杯 · ${formatEnergy(adjusted.nutrients.energyKcal, profile.energyUnit)}`} onPress={logDrink} />}>
    <View>
      <Text style={styles.title}>奶茶和饮品</Text>
      <Text style={styles.subtitle}>先选一杯，再调糖度和配料。数值是估算，方便比较不同点法。</Text>
    </View>
    <View style={styles.chips}>{DRINK_TEMPLATES.map((item) => <Chip key={item.id} label={profile.language === 'en' ? item.nameEn : item.nameZh} active={item.id === drinkId} onPress={() => setDrinkId(item.id)} />)}</View>
    <Card style={styles.gap}>
      <Text style={styles.label}>糖度</Text>
      <View style={styles.chips}>{SUGAR_LEVELS.map((item) => <Chip key={item.id} label={profile.language === 'en' ? item.labelEn : item.label} active={item.id === sugarId} onPress={() => setSugarId(item.id)} />)}</View>
    </Card>
    <Card style={styles.gap}>
      <Text style={styles.label}>配料</Text>
      <View style={styles.chips}>{DRINK_TOPPINGS.map((item) => <Chip key={item.id} label={profile.language === 'en' ? item.labelEn : item.label} active={toppings.includes(item.id)} onPress={() => toggleTopping(item.id)} />)}</View>
    </Card>
    <Card style={styles.gap}>
      <Text style={styles.result}>{adjusted.label}</Text>
      <Text style={styles.energy}>{formatEnergy(adjusted.nutrients.energyKcal, profile.energyUnit)}</Text>
      <Text style={styles.meta}>糖约 {formatNumber(adjusted.nutrients.sugarG, 1)} g · 添加糖约 {formatNumber(adjusted.sugarG, 1)} g</Text>
      <Text style={styles.hint}>无糖底和配料都按常见配方估算。品牌差异会很大，包装有营养表时以包装为准。</Text>
    </Card>
    <Pressable onPress={() => router.push('/compare')}><Text style={styles.link}>想和另一杯比一比？</Text></Pressable>
  </Screen>;
}

const styles = StyleSheet.create({
  title: { color: colors.ink, fontSize: 28, fontWeight: '800' },
  subtitle: { color: colors.inkMuted, fontSize: 13, marginTop: 5, lineHeight: 19 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  gap: { gap: spacing.md },
  label: { color: colors.ink, fontSize: 15, fontWeight: '800' },
  result: { color: colors.ink, fontSize: 18, fontWeight: '800' },
  energy: { color: colors.brandDark, fontSize: 28, fontWeight: '900' },
  meta: { color: colors.ink, fontSize: 14 },
  hint: { color: colors.inkMuted, fontSize: 12, lineHeight: 18 },
  link: { color: colors.brand, fontSize: 14, fontWeight: '700' },
});
