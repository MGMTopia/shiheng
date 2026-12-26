import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Card, Chip, PrimaryButton, Screen, Title } from '@/components/ui';
import { colors, spacing } from '@/constants/theme';
import { DRINK_TEMPLATES, DRINK_TOPPINGS, SUGAR_LEVELS } from '@/data/drink-templates';
import { adjustDrink, drinkDraft } from '@/domain/drinks';
import { formatEnergy, formatNumber, suggestedMealSlot } from '@/domain/nutrition';
import { useI18n } from '@/i18n/use-i18n';
import { useDiary, usePersonalFoods, useProfile } from '@/store/nutrition-store';
import { chromeStyles } from '@/components/chrome';

export default function DrinkScreen() {
  const { createCustomFood } = usePersonalFoods();
  const { addEntry } = useDiary();
  const { profile } = useProfile();
  const { language } = useI18n();
  const copy = language === 'en' ? {
    title: 'Milk tea and drinks',
    subtitle: 'Pick a cup, then adjust sugar and toppings. Values are estimates so you can compare orders.',
    sugar: 'Sugar',
    toppings: 'Toppings',
    sugarLine: 'Sugar about {sugar} g in total (milk and toppings included) · added sugar about {added} g',
    hint: 'The unsweetened base and toppings use common recipes. Brands vary a lot. Prefer the pack nutrition panel when there is one.',
    compare: 'Want to compare with another cup?',
    log: 'Log this cup · {energy}',
  } : {
    title: '奶茶和饮品',
    subtitle: '先选一杯，再调糖度和配料。数值是估算，方便比较不同点法。',
    sugar: '糖度',
    toppings: '配料',
    sugarLine: '总糖约 {sugar} g（含奶和配料自带的糖）· 另加糖约 {added} g',
    hint: '无糖底和配料都按常见配方估算。品牌差异会很大，包装有营养表时以包装为准。',
    compare: '想和另一杯比一比？',
    log: '记入这一杯 · {energy}',
  };
  const fill = (template: string, params: Record<string, string | number>) => template.replace(/\{(\w+)\}/g, (_, name: string) => String(params[name] ?? `{${name}}`));
  const [drinkId, setDrinkId] = useState(DRINK_TEMPLATES[0].id);
  const [sugarId, setSugarId] = useState('30');
  const [toppings, setToppings] = useState<string[]>([]);
  const template = DRINK_TEMPLATES.find((item) => item.id === drinkId) ?? DRINK_TEMPLATES[0];
  const adjusted = useMemo(() => adjustDrink(template, sugarId, toppings), [sugarId, template, toppings]);
  const sugar = SUGAR_LEVELS.find((item) => item.id === sugarId) ?? SUGAR_LEVELS[2];
  const toppingLabel = DRINK_TOPPINGS.filter((item) => toppings.includes(item.id)).map((item) => language === 'en' ? item.labelEn : item.label).join('+');
  const resultLabel = `${language === 'en' ? template.nameEn : template.nameZh} · ${language === 'en' ? sugar.labelEn : sugar.label}${toppingLabel ? ` · ${toppingLabel}` : ''}`;

  const toggleTopping = (id: string) => {
    setToppings((current) => current.includes(id) ? current.filter((item) => item !== id) : [...current, id]);
  };

  const logDrink = () => {
    const created = createCustomFood(drinkDraft(template, sugarId, toppings, template.servingMl, language), {
      type: 'recipe',
      label: language === 'en' ? 'Drink estimated from sugar level and toppings, not a laboratory assay.' : '按糖度和配料估算的饮品，不是实验室实测。',
      region: 'AU/CN',
      confidence: 'estimate',
      updatedAt: new Date().toISOString().slice(0, 10),
      dataset: 'recipe-estimate',
    });
    addEntry({ foodId: created.id, servings: 1, meal: suggestedMealSlot() });
    router.replace('/(tabs)');
  };

  return <Screen footer={<PrimaryButton label={fill(copy.log, { energy: formatEnergy(adjusted.nutrients.energyKcal, profile.energyUnit, 0, language) })} onPress={logDrink} />}>
    <View>
      <Title style={styles.title}>{copy.title}</Title>
      <Text style={styles.subtitle}>{copy.subtitle}</Text>
    </View>
    <View style={styles.chips}>{DRINK_TEMPLATES.map((item) => <Chip key={item.id} label={language === 'en' ? item.nameEn : item.nameZh} active={item.id === drinkId} onPress={() => setDrinkId(item.id)} />)}</View>
    <Card style={styles.gap}>
      <Text style={styles.label}>{copy.sugar}</Text>
      <View style={styles.chips}>{SUGAR_LEVELS.map((item) => <Chip key={item.id} label={language === 'en' ? item.labelEn : item.label} active={item.id === sugarId} onPress={() => setSugarId(item.id)} />)}</View>
    </Card>
    <Card style={styles.gap}>
      <Text style={styles.label}>{copy.toppings}</Text>
      <View style={styles.chips}>{DRINK_TOPPINGS.map((item) => <Chip key={item.id} label={language === 'en' ? item.labelEn : item.label} active={toppings.includes(item.id)} onPress={() => toggleTopping(item.id)} />)}</View>
    </Card>
    <Card style={styles.gap}>
      <Text style={styles.result}>{resultLabel}</Text>
      <Text style={styles.energy}>{formatEnergy(adjusted.nutrients.energyKcal, profile.energyUnit, 0, language)}</Text>
      <Text style={styles.meta}>{fill(copy.sugarLine, { sugar: formatNumber(adjusted.nutrients.sugarG, 1, language), added: formatNumber(adjusted.sugarG, 1, language) })}</Text>
      <Text style={styles.hint}>{copy.hint}</Text>
    </Card>
    <Pressable onPress={() => router.push('/compare')}><Text style={styles.link}>{copy.compare}</Text></Pressable>
  </Screen>;
}

const styles = chromeStyles(StyleSheet.create({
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
}));
