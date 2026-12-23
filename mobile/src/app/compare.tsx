import { useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';
import { Card, Screen, Title } from '@/components/ui';
import { colors, spacing } from '@/constants/theme';
import { useFoodRepository } from '@/data/food-repository-context';
import { compareFoods } from '@/domain/compare';
import { displayFoodName, formatEnergy, formatNumber } from '@/domain/nutrition';
import { useI18n } from '@/i18n/use-i18n';
import { usePersonalFoods, useProfile } from '@/store/nutrition-store';
import { chromeStyles } from '@/components/chrome';

export default function CompareScreen() {
  const params = useLocalSearchParams<{ left?: string; right?: string }>();
  const foods = useFoodRepository();
  const { customFoods } = usePersonalFoods();
  const { profile } = useProfile();
  const { t, language } = useI18n();
  const copy = language === 'en' ? {
    subtitle: 'Type two food names and compare energy, protein and sodium for one default serve.',
    left: 'First food',
    right: 'Second food',
    needBoth: 'Both sides need a matching food before they can be compared.',
    protein: 'Protein {value} g',
    sodium: 'Sodium {value} mg',
    lineEnergy: '{left} is {leftEnergy} a serve, {right} is {rightEnergy} a serve.',
    sameEnergy: 'The two serves are about the same energy.',
    moreEnergy: '{name} has about {delta} more a serve.',
    sameProtein: 'Protein is similar.',
    moreProtein: '{name} has more protein.',
    sameSodium: 'Sodium is similar.',
    moreSodium: '{name} has more sodium.',
    defaultLeft: 'Mapo tofu',
    defaultRight: 'Hamburger',
  } : {
    subtitle: '输入两个食物名，按默认一份对照能量、蛋白质和钠。',
    left: '第一个食物',
    right: '第二个食物',
    needBoth: '两边都要搜到食物才能比较。',
    protein: '蛋白质 {value} g',
    sodium: '钠 {value} mg',
    lineEnergy: '{left} 一份 {leftEnergy}，{right} 一份 {rightEnergy}。',
    sameEnergy: '两份能量差不多。',
    moreEnergy: '{name} 一份大约多 {delta}。',
    sameProtein: '蛋白质接近。',
    moreProtein: '{name} 蛋白质更多。',
    sameSodium: '钠接近。',
    moreSodium: '{name} 钠更高。',
    defaultLeft: '麻婆豆腐',
    defaultRight: '汉堡',
  };
  const fill = (template: string, params: Record<string, string | number>) => template.replace(/\{(\w+)\}/g, (_, name: string) => String(params[name] ?? `{${name}}`));
  const [leftQuery, setLeftQuery] = useState(typeof params.left === 'string' ? params.left : copy.defaultLeft);
  const [rightQuery, setRightQuery] = useState(typeof params.right === 'string' ? params.right : copy.defaultRight);
  const left = foods.search({ customFoods, query: leftQuery, source: 'all', limit: 1 })[0];
  const right = foods.search({ customFoods, query: rightQuery, source: 'all', limit: 1 })[0];
  const result = useMemo(() => (left && right ? compareFoods(left, right, profile.energyUnit) : null), [left, profile.energyUnit, right]);
  const lines = left && right && result ? (() => {
    const leftName = displayFoodName(left, language);
    const rightName = displayFoodName(right, language);
    const energyDelta = result.left.energyKcal - result.right.energyKcal;
    const proteinDelta = (result.left.proteinG ?? 0) - (result.right.proteinG ?? 0);
    const sodiumDelta = (result.left.sodiumMg ?? 0) - (result.right.sodiumMg ?? 0);
    return [
      fill(copy.lineEnergy, { left: leftName, leftEnergy: formatEnergy(result.left.energyKcal, profile.energyUnit, 0, language), right: rightName, rightEnergy: formatEnergy(result.right.energyKcal, profile.energyUnit, 0, language) }),
      energyDelta === 0 ? copy.sameEnergy : fill(copy.moreEnergy, { name: energyDelta > 0 ? leftName : rightName, delta: formatEnergy(Math.abs(energyDelta), profile.energyUnit, 0, language) }),
      proteinDelta === 0 ? copy.sameProtein : fill(copy.moreProtein, { name: proteinDelta > 0 ? leftName : rightName }),
      sodiumDelta === 0 ? copy.sameSodium : fill(copy.moreSodium, { name: sodiumDelta > 0 ? leftName : rightName }),
    ];
  })() : [];

  return <Screen>
    <View>
      <Title style={styles.title}>{t('stackCompare')}</Title>
      <Text style={styles.subtitle}>{copy.subtitle}</Text>
    </View>
    <TextInput value={leftQuery} onChangeText={setLeftQuery} placeholder={copy.left} placeholderTextColor={colors.inkMuted} style={styles.input} />
    <TextInput value={rightQuery} onChangeText={setRightQuery} placeholder={copy.right} placeholderTextColor={colors.inkMuted} style={styles.input} />
    {left && right && result ? <>
      <View style={styles.row}>
        <FoodCard name={displayFoodName(left, language)} energy={formatEnergy(result.left.energyKcal, profile.energyUnit, 0, language)} protein={fill(copy.protein, { value: formatNumber(result.left.proteinG, 1, language) })} sodium={fill(copy.sodium, { value: formatNumber(result.left.sodiumMg, 0, language) })} />
        <FoodCard name={displayFoodName(right, language)} energy={formatEnergy(result.right.energyKcal, profile.energyUnit, 0, language)} protein={fill(copy.protein, { value: formatNumber(result.right.proteinG, 1, language) })} sodium={fill(copy.sodium, { value: formatNumber(result.right.sodiumMg, 0, language) })} />
      </View>
      <Card style={styles.gap}>{lines.map((line) => <Text key={line} style={styles.line}>{line}</Text>)}</Card>
    </> : <Card><Text style={styles.subtitle}>{copy.needBoth}</Text></Card>}
  </Screen>;
}

function FoodCard({ name, energy, protein, sodium }: { name: string; energy: string; protein: string; sodium: string }) {
  return <Card style={styles.card}>
    <Text style={styles.name}>{name}</Text>
    <Text style={styles.energy}>{energy}</Text>
    <Text style={styles.meta}>{protein}</Text>
    <Text style={styles.meta}>{sodium}</Text>
  </Card>;
}

const styles = chromeStyles(StyleSheet.create({
  title: { color: colors.ink, fontSize: 28, fontWeight: '800' },
  subtitle: { color: colors.inkMuted, fontSize: 13, marginTop: 5, lineHeight: 19 },
  input: { minHeight: 48, borderWidth: 1, borderColor: colors.border, borderRadius: 14, paddingHorizontal: spacing.lg, backgroundColor: colors.surface, color: colors.ink },
  row: { flexDirection: 'row', gap: spacing.sm },
  card: { flex: 1, gap: 4 },
  name: { color: colors.ink, fontSize: 15, fontWeight: '800' },
  energy: { color: colors.brandDark, fontSize: 18, fontWeight: '900' },
  meta: { color: colors.inkMuted, fontSize: 12 },
  gap: { gap: 8 },
  line: { color: colors.ink, fontSize: 14, lineHeight: 21 },
}));
