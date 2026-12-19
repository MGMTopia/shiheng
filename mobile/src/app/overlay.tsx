import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';
import { Card, LoadingScreen, Notice, PrimaryButton, Screen, SecondaryButton } from '@/components/ui';
import { colors, spacing } from '@/constants/theme';
import { useFoodRepository } from '@/data/food-repository-context';
import { useKitchen, usePersonalFoods, useSession } from '@/store/nutrition-store';
import type { Nutrients } from '@/types/nutrition';

type NutrientField = keyof Nutrients;

const FIELDS: { key: NutrientField; label: string }[] = [
  { key: 'energyKcal', label: '能量 kcal' },
  { key: 'proteinG', label: '蛋白质 g' },
  { key: 'carbsG', label: '碳水 g' },
  { key: 'sugarG', label: '其中糖 g' },
  { key: 'fatG', label: '脂肪 g' },
  { key: 'saturatedFatG', label: '饱和脂肪 g' },
  { key: 'fibreG', label: '膳食纤维 g' },
  { key: 'sodiumMg', label: '钠 mg' },
];

export default function OverlayScreen() {
  const { hydrated } = useSession();
  // The form copies saved values once, so it must not start before saved data has loaded.
  if (!hydrated) return <LoadingScreen />;
  return <OverlayForm />;
}

function OverlayForm() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const foods = useFoodRepository();
  const { customFoods } = usePersonalFoods();
  const { overlays, saveOverlay, clearOverlay } = useKitchen();
  const foodId = Array.isArray(id) ? id[0] : id;
  const food = foodId ? foods.getById(foodId, customFoods) : undefined;
  const existing = overlays.find((item) => item.foodId === foodId);
  const [nameZh, setNameZh] = useState(existing?.nameZh ?? food?.nameZh ?? '');
  const start = (key: NutrientField) => {
    const value = existing?.nutrientsPer100g?.[key] ?? food?.nutrientsPer100g[key];
    return value == null ? '' : String(Math.round(value * 10) / 10);
  };
  const [values, setValues] = useState<Record<NutrientField, string>>(() => Object.fromEntries(FIELDS.map((field) => [field.key, start(field.key)])) as Record<NutrientField, string>);
  const [serving, setServing] = useState(String(existing?.servingGrams ?? food?.servingGrams ?? ''));
  const [note, setNote] = useState(existing?.note ?? '');
  const [problem, setProblem] = useState('');

  if (!food || !foodId) return <Screen><Card><Text style={styles.subtitle}>找不到这条食物。</Text></Card></Screen>;

  return <Screen>
    <View>
      <Text style={styles.title}>改正这条</Text>
      <Text style={styles.subtitle}>只改你这台设备上的显示和计算。官方原值还在，随时可以切回。</Text>
    </View>
    <Card style={styles.gap}>
      <Text style={styles.label}>名称</Text>
      <TextInput value={nameZh} onChangeText={setNameZh} style={styles.input} />
      <Text style={styles.label}>一份多少克</Text>
      <TextInput value={serving} onChangeText={setServing} keyboardType="decimal-pad" style={styles.input} />
      <Text style={styles.hint}>以下都按每 100 g 填，照包装营养表抄。留空表示不知道，不会当成 0。</Text>
      {FIELDS.map((field) => <View key={field.key} style={styles.fieldRow}>
        <Text style={[styles.label, styles.fieldLabel]}>{field.label}</Text>
        <TextInput
          value={values[field.key]}
          onChangeText={(text) => setValues((current) => ({ ...current, [field.key]: text }))}
          keyboardType="decimal-pad"
          style={[styles.input, styles.fieldInput]}
        />
      </View>)}
      <Text style={styles.label}>备注</Text>
      <TextInput value={note} onChangeText={setNote} placeholder="例如：按家里这包改正" placeholderTextColor={colors.inkMuted} style={styles.input} />
    </Card>
    {problem ? <Notice tone="error">{problem}</Notice> : null}
    <PrimaryButton label="保存本机改正" onPress={() => {
      const nutrients: Partial<Nutrients> = {};
      for (const field of FIELDS) {
        const text = values[field.key].trim();
        if (!text) continue;
        const parsed = Number(text);
        if (!Number.isFinite(parsed) || parsed < 0) {
          setProblem(`「${field.label}」不是有效数字。`);
          return;
        }
        nutrients[field.key] = parsed;
      }
      if (nutrients.energyKcal == null) {
        setProblem('能量必须填写。');
        return;
      }
      const grams = Number(serving);
      saveOverlay({
        foodId,
        nameZh,
        servingGrams: Number.isFinite(grams) && grams > 0 ? grams : undefined,
        servingLabel: Number.isFinite(grams) && grams > 0 && grams !== food.servingGrams ? `1 份（${grams} g）` : existing?.servingLabel,
        nutrientsPer100g: nutrients,
        note,
        updatedAt: new Date().toISOString(),
      });
      router.back();
    }} />
    {existing ? <SecondaryButton label="切回官方原值" onPress={() => { clearOverlay(foodId); router.back(); }} /> : null}
  </Screen>;
}

const styles = StyleSheet.create({
  title: { color: colors.ink, fontSize: 28, fontWeight: '800' },
  subtitle: { color: colors.inkMuted, fontSize: 13, marginTop: 5, lineHeight: 19 },
  gap: { gap: spacing.sm },
  label: { color: colors.ink, fontSize: 13, fontWeight: '700' },
  hint: { color: colors.inkMuted, fontSize: 12, lineHeight: 18 },
  fieldRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  fieldLabel: { width: 96 },
  fieldInput: { flex: 1 },
  input: { minHeight: 44, borderWidth: 1, borderColor: colors.border, borderRadius: 12, paddingHorizontal: spacing.md, color: colors.ink, backgroundColor: colors.surface },
});
