import { useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';
import { Card, Screen } from '@/components/ui';
import { colors, spacing } from '@/constants/theme';
import { useFoodRepository } from '@/data/food-repository-context';
import { compareFoods } from '@/domain/compare';
import { displayFoodName, formatEnergy, formatNumber } from '@/domain/nutrition';
import { usePersonalFoods, useProfile } from '@/store/nutrition-store';

export default function CompareScreen() {
  const params = useLocalSearchParams<{ left?: string; right?: string }>();
  const foods = useFoodRepository();
  const { customFoods } = usePersonalFoods();
  const { profile } = useProfile();
  const [leftQuery, setLeftQuery] = useState(typeof params.left === 'string' ? params.left : '麻婆豆腐');
  const [rightQuery, setRightQuery] = useState(typeof params.right === 'string' ? params.right : '汉堡');
  const left = foods.search({ customFoods, query: leftQuery, source: 'all', limit: 1 })[0];
  const right = foods.search({ customFoods, query: rightQuery, source: 'all', limit: 1 })[0];
  const result = useMemo(() => (left && right ? compareFoods(left, right, profile.energyUnit) : null), [left, profile.energyUnit, right]);

  return <Screen>
    <View>
      <Text style={styles.title}>比一比</Text>
      <Text style={styles.subtitle}>输入两个食物名，按默认一份对照能量、蛋白质和钠。</Text>
    </View>
    <TextInput value={leftQuery} onChangeText={setLeftQuery} placeholder="第一个食物" placeholderTextColor={colors.inkMuted} style={styles.input} />
    <TextInput value={rightQuery} onChangeText={setRightQuery} placeholder="第二个食物" placeholderTextColor={colors.inkMuted} style={styles.input} />
    {left && right && result ? <>
      <View style={styles.row}>
        <FoodCard name={displayFoodName(left, profile.language)} energy={formatEnergy(result.left.energyKcal, profile.energyUnit)} protein={result.left.proteinG} sodium={result.left.sodiumMg} />
        <FoodCard name={displayFoodName(right, profile.language)} energy={formatEnergy(result.right.energyKcal, profile.energyUnit)} protein={result.right.proteinG} sodium={result.right.sodiumMg} />
      </View>
      <Card style={styles.gap}>{result.lines.map((line) => <Text key={line} style={styles.line}>{line}</Text>)}</Card>
    </> : <Card><Text style={styles.subtitle}>两边都要搜到食物才能比较。</Text></Card>}
  </Screen>;
}

function FoodCard({ name, energy, protein, sodium }: { name: string; energy: string; protein: number | null; sodium: number | null }) {
  return <Card style={styles.card}>
    <Text style={styles.name}>{name}</Text>
    <Text style={styles.energy}>{energy}</Text>
    <Text style={styles.meta}>蛋白质 {formatNumber(protein, 1)} g</Text>
    <Text style={styles.meta}>钠 {formatNumber(sodium, 0)} mg</Text>
  </Card>;
}

const styles = StyleSheet.create({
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
});
