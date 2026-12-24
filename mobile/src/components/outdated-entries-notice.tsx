import { StyleSheet, Text, View } from 'react-native';
import { TextButton } from '@/components/ui';
import { colors, radii, spacing } from '@/constants/theme';
import { buildEntrySnapshot, snapshotIsOutdated } from '@/domain/nutrition';
import { useDiary } from '@/store/nutrition-store';
import type { AppLanguage, Food } from '@/types/nutrition';

/**
 * Past entries keep the values they were logged with. When this food's values have since
 * changed (a library update or the person's own correction), offer to count those entries again.
 */
export function OutdatedEntriesNotice({ food, language }: { food: Food; language: AppLanguage }) {
  const { entries, setEntrySnapshots } = useDiary();
  const outdated = entries.filter((entry) => entry.foodId === food.id && snapshotIsOutdated(entry, food));
  if (!outdated.length) return null;
  const en = language === 'en';
  const apply = () => {
    const takenAt = new Date().toISOString();
    setEntrySnapshots(Object.fromEntries(outdated.map((entry) => [entry.id, buildEntrySnapshot(food, entry, takenAt)])));
  };
  return <View style={styles.box}>
    <Text style={styles.text}>{en
      ? `This food's values have changed since you logged it. ${outdated.length} past ${outdated.length === 1 ? 'entry still counts' : 'entries still count'} the old values.`
      : `这项食物的数值已更新。过去有 ${outdated.length} 条记录仍按记录时的数值计入。`}</Text>
    <TextButton label={en ? 'Use the new values for those entries' : '把这些记录改用新数值'} onPress={apply} />
  </View>;
}

const styles = StyleSheet.create({
  box: { borderRadius: radii.sm, backgroundColor: colors.amberSoft, padding: spacing.md, gap: spacing.xs },
  text: { color: colors.ink, fontSize: 14, lineHeight: 20 },
});
