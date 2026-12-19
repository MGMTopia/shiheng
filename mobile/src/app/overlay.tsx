import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';
import { Card, PrimaryButton, Screen, SecondaryButton } from '@/components/ui';
import { colors, spacing } from '@/constants/theme';
import { useFoodRepository } from '@/data/food-repository-context';
import { useKitchen, usePersonalFoods } from '@/store/nutrition-store';

export default function OverlayScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const foods = useFoodRepository();
  const { customFoods } = usePersonalFoods();
  const { overlays, saveOverlay, clearOverlay } = useKitchen();
  const foodId = Array.isArray(id) ? id[0] : id;
  const food = foodId ? foods.getById(foodId, customFoods) : undefined;
  const existing = overlays.find((item) => item.foodId === foodId);
  const [nameZh, setNameZh] = useState(existing?.nameZh ?? food?.nameZh ?? '');
  const [energy, setEnergy] = useState(String(existing?.nutrientsPer100g?.energyKcal ?? food?.nutrientsPer100g.energyKcal ?? ''));
  const [sodium, setSodium] = useState(String(existing?.nutrientsPer100g?.sodiumMg ?? food?.nutrientsPer100g.sodiumMg ?? ''));
  const [note, setNote] = useState(existing?.note ?? '');

  if (!food || !foodId) return <Screen><Card><Text style={styles.subtitle}>找不到这条食物。</Text></Card></Screen>;

  return <Screen>
    <View>
      <Text style={styles.title}>改正这条</Text>
      <Text style={styles.subtitle}>只改你这台设备上的显示和计算。官方原值还在，随时可以切回。</Text>
    </View>
    <Card style={styles.gap}>
      <Text style={styles.label}>名称</Text>
      <TextInput value={nameZh} onChangeText={setNameZh} style={styles.input} />
      <Text style={styles.label}>每 100 g 能量 kcal</Text>
      <TextInput value={energy} onChangeText={setEnergy} keyboardType="decimal-pad" style={styles.input} />
      <Text style={styles.label}>每 100 g 钠 mg</Text>
      <TextInput value={sodium} onChangeText={setSodium} keyboardType="decimal-pad" style={styles.input} />
      <Text style={styles.label}>备注</Text>
      <TextInput value={note} onChangeText={setNote} placeholder="例如：按家里这包改正" placeholderTextColor={colors.inkMuted} style={styles.input} />
    </Card>
    <PrimaryButton label="保存本机改正" onPress={() => {
      saveOverlay({
        foodId,
        nameZh,
        nutrientsPer100g: {
          energyKcal: Number(energy),
          sodiumMg: Number(sodium),
        },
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
  input: { minHeight: 44, borderWidth: 1, borderColor: colors.border, borderRadius: 12, paddingHorizontal: spacing.md, color: colors.ink, backgroundColor: colors.surface },
});
