import { memo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { FoodThumb } from '@/components/food-thumb';
import { Icon } from '@/components/icons';
import { MacroBar, SourceMark } from '@/components/viz';
import { colors, radii, spacing } from '@/constants/theme';
import { displayFoodName, formatEnergy, nutrientsForServing } from '@/domain/nutrition';
import { sourceKind } from '@/domain/source-kind';
import type { AppLanguage, CatalogStatus, EnergyUnit, Food } from '@/types/nutrition';
import { describeServing } from '@/domain/units';
import { visibleStateTags } from '@/domain/food-state';
import { t } from '@/i18n/messages';
import { useProfile } from '@/store/nutrition-store';
import { chromeStyles } from '@/components/chrome';

type FoodRowProps = { food: Food; onPress: (foodId: string) => void; catalogStatus?: CatalogStatus; dense?: boolean };

/** The one food card: every source looks the same; only the small mark on the right differs. */
export function FoodRow(props: FoodRowProps) {
  const { energyUnit, language } = useProfile().profile;
  return <FoodRowInner {...props} unit={energyUnit} language={language} />;
}

const FoodRowInner = memo(function FoodRowInner({ food, onPress, catalogStatus = 'unseen', dense = false, unit, language }: FoodRowProps & { unit: EnergyUnit; language: AppLanguage }) {
  const serving = nutrientsForServing(food);
  const name = displayFoodName(food, language);
  const sources = (food.alternateSources?.length ?? 0) + 1;
  return <Pressable onPress={() => onPress(food.id)} style={({ pressed }) => [styles.row, dense && styles.rowDense, pressed && styles.pressed]}>
    <FoodThumb food={food} size={dense ? 44 : 52} />
    <View style={styles.main}>
      <View style={styles.titleRow}>
        <Text style={styles.title} numberOfLines={1}>{name}</Text>
        {visibleStateTags(food, language).slice(0, 2).map((tag) => <Text key={tag} style={styles.state}>{tag}</Text>)}
      </View>
      {name !== food.nameEn && !dense ? <Text style={styles.english} numberOfLines={1}>{[food.brand, food.nameEn].filter(Boolean).join(' · ')}</Text> : null}
      <View style={styles.metaRow}>
        <Text style={styles.energy}>{formatEnergy(serving.energyKcal, unit, 0, language)}</Text>
        <Text style={styles.portion} numberOfLines={1}>/ {describeServing(food, 1, language).label}</Text>
        <MacroBar nutrients={serving} height={4} style={styles.macro} />
      </View>
    </View>
    <View style={styles.side}>
      <SourceMark kind={sourceKind(food as Food & { custom?: boolean })} />
      {sources > 1 ? <Text style={styles.count}>{language === 'en' ? `${sources} sources` : `${sources} 源`}</Text> : catalogStatus !== 'unseen' ? <Text style={styles.count}>{catalogStatus === 'verified' ? t(language, 'catalogVerified') : t(language, 'catalogLogged')}</Text> : <Icon name="plus" color={colors.brand} size={16} />}
    </View>
  </Pressable>;
}, (prev, next) => (
  prev.onPress === next.onPress
  &&   prev.unit === next.unit
  && prev.language === next.language
  && prev.dense === next.dense
  && prev.catalogStatus === next.catalogStatus
  && prev.food.id === next.food.id
  && prev.food.nameZh === next.food.nameZh
  && prev.food.servingGrams === next.food.servingGrams
  && prev.food.nutrientsPer100g.energyKcal === next.food.nutrientsPer100g.energyKcal
  && (prev.food.alternateSources?.length ?? 0) === (next.food.alternateSources?.length ?? 0)
));

const styles = chromeStyles(StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: spacing.md, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
  rowDense: { paddingVertical: spacing.sm },
  pressed: { opacity: 0.6 },
  main: { flex: 1, gap: 3, minWidth: 0 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  title: { color: colors.ink, fontSize: 16, fontWeight: '700', flexShrink: 1 },
  state: { color: colors.inkMuted, fontSize: 10, fontWeight: '700', backgroundColor: colors.surfaceMuted, borderRadius: radii.pill, paddingHorizontal: 6, paddingVertical: 1, overflow: 'hidden' },
  english: { color: colors.inkMuted, fontSize: 11 },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  energy: { color: colors.brandDark, fontSize: 13, fontWeight: '800' },
  portion: { color: colors.inkMuted, fontSize: 12, flexShrink: 1 },
  macro: { width: 54, marginLeft: 'auto' },
  side: { alignItems: 'center', gap: 6, minWidth: 28 },
  count: { color: colors.inkMuted, fontSize: 10, fontWeight: '700' },
}));
