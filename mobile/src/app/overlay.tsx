import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';
import { Card, LoadingScreen, Notice, PrimaryButton, Screen, SecondaryButton, Title } from '@/components/ui';
import { colors, spacing } from '@/constants/theme';
import { useFoodRepository } from '@/data/food-repository-context';
import { useI18n } from '@/i18n/use-i18n';
import { useKitchen, usePersonalFoods, useSession } from '@/store/nutrition-store';
import type { Nutrients } from '@/types/nutrition';
import type { MessageKey } from '@/i18n/messages';
import { chromeStyles } from '@/components/chrome';

type NutrientField = keyof Nutrients;

const FIELDS: { key: NutrientField; zh: string; enKey?: MessageKey; enSuffix: string }[] = [
  { key: 'energyKcal', zh: '能量 kcal', enKey: 'energy', enSuffix: ' kcal' },
  { key: 'proteinG', zh: '蛋白质 g', enKey: 'protein', enSuffix: ' g' },
  { key: 'carbsG', zh: '碳水 g', enKey: 'carbs', enSuffix: ' g' },
  { key: 'sugarG', zh: '其中糖 g', enSuffix: ' g' },
  { key: 'fatG', zh: '脂肪 g', enKey: 'fat', enSuffix: ' g' },
  { key: 'saturatedFatG', zh: '饱和脂肪 g', enKey: 'saturatedFat', enSuffix: ' g' },
  { key: 'fibreG', zh: '膳食纤维 g', enKey: 'fibre', enSuffix: ' g' },
  { key: 'sodiumMg', zh: '钠 mg', enKey: 'sodium', enSuffix: ' mg' },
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
  const { t, language } = useI18n();
  const copy = language === 'en' ? {
    missing: 'This food could not be found.',
    subtitle: 'This only changes display and calculations on this device. Official values stay, and you can restore them at any time.',
    name: 'Name',
    serving: 'Grams per serve',
    hint: 'Enter everything per 100 g, copied from the pack. Leave a field blank if you do not know it; it will not be treated as 0.',
    note: 'Note',
    notePlaceholder: 'e.g. corrected from this pack at home',
    save: 'Save on-device correction',
    invalid: (label: string) => `“${label}” is not a valid number.`,
    needEnergy: 'Energy is required.',
    sugarOfWhich: 'of which sugars',
    servingLabel: (grams: number) => `1 serve (${grams} g)`,
  } : {
    missing: '找不到这条食物。',
    subtitle: '只改你这台设备上的显示和计算。官方原值还在，随时可以切回。',
    name: '名称',
    serving: '一份多少克',
    hint: '以下都按每 100 g 填，照包装营养表抄。留空表示不知道，不会当成 0。',
    note: '备注',
    notePlaceholder: '例如：按家里这包改正',
    save: '保存本机改正',
    invalid: (label: string) => `「${label}」不是有效数字。`,
    needEnergy: '能量必须填写。',
    sugarOfWhich: '其中糖',
    servingLabel: (grams: number) => `1 份（${grams} g）`,
  };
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
  const fieldLabel = (field: typeof FIELDS[number]) => {
    if (language !== 'en') return field.zh;
    if (field.key === 'sugarG') return `${copy.sugarOfWhich}${field.enSuffix}`;
    return `${t(field.enKey!)}${field.enSuffix}`;
  };

  if (!food || !foodId) return <Screen><Card><Text style={styles.subtitle}>{copy.missing}</Text></Card></Screen>;

  return <Screen>
    <View>
      <Title style={styles.title}>{t('overlay')}</Title>
      <Text style={styles.subtitle}>{copy.subtitle}</Text>
    </View>
    <Card style={styles.gap}>
      <Text style={styles.label}>{copy.name}</Text>
      <TextInput value={nameZh} onChangeText={setNameZh} style={styles.input} />
      <Text style={styles.label}>{copy.serving}</Text>
      <TextInput value={serving} onChangeText={setServing} keyboardType="decimal-pad" style={styles.input} />
      <Text style={styles.hint}>{copy.hint}</Text>
      {FIELDS.map((field) => <View key={field.key} style={styles.fieldRow}>
        <Text style={[styles.label, styles.fieldLabel]}>{fieldLabel(field)}</Text>
        <TextInput
          value={values[field.key]}
          onChangeText={(text) => setValues((current) => ({ ...current, [field.key]: text }))}
          keyboardType="decimal-pad"
          style={[styles.input, styles.fieldInput]}
        />
      </View>)}
      <Text style={styles.label}>{copy.note}</Text>
      <TextInput value={note} onChangeText={setNote} placeholder={copy.notePlaceholder} placeholderTextColor={colors.inkMuted} style={styles.input} />
    </Card>
    {problem ? <Notice tone="error">{problem}</Notice> : null}
    <PrimaryButton label={copy.save} onPress={() => {
      const nutrients: Partial<Nutrients> = {};
      for (const field of FIELDS) {
        const text = values[field.key].trim();
        if (!text) continue;
        const parsed = Number(text);
        if (!Number.isFinite(parsed) || parsed < 0) {
          setProblem(copy.invalid(fieldLabel(field)));
          return;
        }
        nutrients[field.key] = parsed;
      }
      if (nutrients.energyKcal == null) {
        setProblem(copy.needEnergy);
        return;
      }
      const grams = Number(serving);
      saveOverlay({
        foodId,
        nameZh,
        servingGrams: Number.isFinite(grams) && grams > 0 ? grams : undefined,
        servingLabel: Number.isFinite(grams) && grams > 0 && grams !== food.servingGrams ? copy.servingLabel(grams) : existing?.servingLabel,
        nutrientsPer100g: nutrients,
        note,
        updatedAt: new Date().toISOString(),
      });
      router.back();
    }} />
    {existing ? <SecondaryButton label={t('restoreOfficial')} onPress={() => { clearOverlay(foodId); router.back(); }} /> : null}
  </Screen>;
}

const styles = chromeStyles(StyleSheet.create({
  title: { color: colors.ink, fontSize: 28, fontWeight: '800' },
  subtitle: { color: colors.inkMuted, fontSize: 13, marginTop: 5, lineHeight: 19 },
  gap: { gap: spacing.sm },
  label: { color: colors.ink, fontSize: 13, fontWeight: '700' },
  hint: { color: colors.inkMuted, fontSize: 12, lineHeight: 18 },
  fieldRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  fieldLabel: { width: 118 },
  fieldInput: { flex: 1 },
  input: { minHeight: 44, borderWidth: 1, borderColor: colors.border, borderRadius: 12, paddingHorizontal: spacing.md, color: colors.ink, backgroundColor: colors.surface },
}));
