import { memo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { FoodThumb } from '@/components/food-thumb';
import { Icon } from '@/components/icons';
import { SourceBadge } from '@/components/ui';
import { colors, radii, spacing } from '@/constants/theme';
import { catalogStatusLabels, displayFoodName, formatEnergyPair, formatNumber, nutrientsForServing } from '@/domain/nutrition';
import type { CatalogStatus, Food } from '@/types/nutrition';
import { describeServing } from '@/domain/units';
import { visibleStateTags } from '@/domain/food-state';

type FoodRowProps = { food: Food; onPress: (foodId: string) => void; catalogStatus?: CatalogStatus };

export const FoodRow = memo(function FoodRow({ food, onPress, catalogStatus = 'unseen' }: FoodRowProps) {
  const serving = nutrientsForServing(food);
  return <Pressable onPress={() => onPress(food.id)} style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
    <FoodThumb food={food} size={56} />
    <View style={styles.main}>
      <View style={styles.titleRow}><Text style={styles.title}>{displayFoodName(food)}</Text>{visibleStateTags(food).map((tag) => <Text key={tag} style={styles.state}>{tag}</Text>)}<SourceBadge confidence={food.source.confidence} dataset={food.source.dataset} />{catalogStatus !== 'unseen' && <Text style={styles.dex}>{catalogStatusLabels[catalogStatus]}</Text>}</View>
      <Text style={styles.subtitle}>{[displayFoodName(food) !== food.nameEn ? food.nameEn : null, food.brand, food.source.region === 'US' ? '美国对照' : null, describeServing(food).full, (food.alternateSources?.length ?? 0) > 0 ? `${(food.alternateSources?.length ?? 0) + 1} 个来源` : null].filter(Boolean).join(' · ')}</Text>
      <Text style={styles.meta}>{formatEnergyPair(serving.energyKcal)} · 蛋白质 {formatNumber(serving.proteinG, 1)}g</Text>
    </View><View style={styles.add}><Icon name="plus" color={colors.brand} size={18} /></View>
  </Pressable>;
}, (prev, next) => (
  prev.onPress === next.onPress
  && prev.catalogStatus === next.catalogStatus
  && prev.food.id === next.food.id
  && prev.food.nameZh === next.food.nameZh
  && prev.food.source.confidence === next.food.source.confidence
  && (prev.food.alternateSources?.length ?? 0) === (next.food.alternateSources?.length ?? 0)
));

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: spacing.md, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
  pressed: { opacity: 0.6 }, main: { flex: 1, gap: 4 }, titleRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, flexWrap: 'wrap' },
  title: { color: colors.ink, fontSize: 16, fontWeight: '700' }, subtitle: { color: colors.inkMuted, fontSize: 12 }, meta: { color: colors.brandDark, fontSize: 12, fontWeight: '600' },
  dex: { color: colors.brand, fontSize: 11, fontWeight: '700' },
  state: { color: colors.inkMuted, fontSize: 11, fontWeight: '600', borderWidth: StyleSheet.hairlineWidth, borderColor: colors.border, borderRadius: radii.pill, paddingHorizontal: 6, paddingVertical: 1 },
  add: { width: 36, height: 36, borderRadius: radii.pill, backgroundColor: colors.brandSoft, alignItems: 'center', justifyContent: 'center' },
});
