import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { Icon } from '@/components/icons';
import { Card, Notice, PrimaryButton, Screen } from '@/components/ui';
import { LABEL_READ_SYSTEM, normalizeLabelResult } from '@/domain/ai-schema';
import { askAiJson } from '@/services/ai-client';
import { aiConfigured, useAiSettings } from '@/services/ai-settings';
import { pickPhoto } from '@/services/photo';
import { awaitScan } from '@/services/scan-bridge';
import { colors, radii, spacing } from '@/constants/theme';
import { validateFoodDraft } from '@/domain/food-validation';
import { usePersonalFoods } from '@/store/nutrition-store';
import type { CustomFoodDraft, FoodCategory } from '@/types/nutrition';

const categories: { id: FoodCategory; label: string }[] = [
  { id: 'staple', label: '主食' }, { id: 'protein', label: '蛋白质' }, { id: 'vegetable', label: '蔬菜' },
  { id: 'fruit', label: '水果' }, { id: 'dairy', label: '奶类' }, { id: 'drink', label: '饮料' },
  { id: 'condiment', label: '调味' }, { id: 'mixed', label: '混合餐' }, { id: 'snack', label: '零食' },
];

const initial = {
  nameZh: '', nameEn: '', servingLabel: '1 份', servingGrams: '100', energyKcal: '', proteinG: '', carbsG: '', fatG: '', fibreG: '', sodiumMg: '', saturatedFatG: '', sugarG: '', brand: '', barcode: '',
};

function numeric(value: string) {
  const parsed = Number(value.replace(',', '.'));
  return Number.isFinite(parsed) ? parsed : Number.NaN;
}

export default function CustomFoodScreen() {
  const { barcode: barcodeParam, photo: photoParam, restaurant: restaurantParam, shop: shopParam, name: nameParam } = useLocalSearchParams<{ barcode?: string; photo?: string; restaurant?: string; shop?: string; name?: string }>();
  const barcodeSeed = Array.isArray(barcodeParam) ? barcodeParam[0] ?? '' : barcodeParam ?? '';
  const restaurant = restaurantParam === '1';
  const shopSeed = (Array.isArray(shopParam) ? shopParam[0] : shopParam) ?? '';
  const nameSeed = (Array.isArray(nameParam) ? nameParam[0] : nameParam) ?? '';
  const { createCustomFood } = usePersonalFoods();
  const ai = useAiSettings();
  const aiReady = aiConfigured(ai);
  const [form, setForm] = useState({ ...initial, barcode: barcodeSeed, brand: shopSeed, nameZh: nameSeed, ...(restaurant ? { servingGrams: '400' } : {}) });
  // Restaurants and many labels print values per serve; we store per 100 g.
  const [perServe, setPerServe] = useState(restaurant);
  const [category, setCategory] = useState<FoodCategory>(barcodeSeed && !restaurant ? 'snack' : 'mixed');
  const [error, setError] = useState('');
  const [energyInKj, setEnergyInKj] = useState(false);
  const [reading, setReading] = useState(false);
  const [readNote, setReadNote] = useState<{ tone: 'info' | 'error'; text: string } | null>(null);
  const [fromPhoto, setFromPhoto] = useState(false);
  const autoPhoto = useRef(photoParam === '1');

  const readLabel = async (source: 'camera' | 'library') => {
    setReadNote(null);
    try {
      const photo = await pickPhoto(source);
      if (!photo) return;
      setReading(true);
      const result = normalizeLabelResult(await askAiJson({
        system: LABEL_READ_SYSTEM,
        user: '请读取这张包装照片上的营养成分表。',
        imageBase64: photo.base64,
      }));
      if (!result) {
        setReadNote({ tone: 'error', text: '没读到营养成分表，请正对营养表、光线充足再拍一次。' });
        return;
      }
      const text = (value: number | null) => value == null ? '' : String(value);
      setForm((current) => ({
        ...current,
        nameZh: result.nameZh, nameEn: result.nameEn, brand: result.brand ?? current.brand,
        servingLabel: result.servingLabel, servingGrams: String(result.servingGrams),
        energyKcal: text(Math.round(result.per100g.energyKcal * 10) / 10), proteinG: text(result.per100g.proteinG), carbsG: text(result.per100g.carbsG),
        fatG: text(result.per100g.fatG), fibreG: text(result.per100g.fibreG), sodiumMg: text(result.per100g.sodiumMg),
        saturatedFatG: text(result.per100g.saturatedFatG), sugarG: text(result.per100g.sugarG),
        barcode: current.barcode || result.barcode || '',
      }));
      setEnergyInKj(false);
      setCategory(result.category);
      setFromPhoto(true);
      setReadNote({ tone: 'info', text: '已按营养表填好，请对照包装核对一下再保存。' });
    } catch (problem) {
      setReadNote({ tone: 'error', text: problem instanceof Error ? problem.message : '识别失败。' });
    } finally {
      setReading(false);
    }
  };

  useEffect(() => {
    if (autoPhoto.current && aiReady && Platform.OS !== 'web') {
      autoPhoto.current = false;
      void readLabel('camera');
    }
  }, [aiReady]);
  const set = (key: keyof typeof initial, value: string) => setForm((current) => ({ ...current, [key]: value }));
  const canSave = useMemo(() => form.nameZh.trim().length > 0 && numeric(form.servingGrams) > 0 && form.energyKcal.trim().length > 0, [form]);

  const save = () => {
    if (!canSave) {
      setError('请至少填写食品名称、份量克数和能量。');
      return;
    }
    const toPer100 = perServe ? 100 / numeric(form.servingGrams) : 1;
    const optional = (value: string) => value.trim() === '' ? null : Math.round(numeric(value) * toPer100 * 100) / 100;
    const draft: CustomFoodDraft = {
      nameZh: form.nameZh.trim(), nameEn: form.nameEn.trim() || form.nameZh.trim(), aliases: form.barcode.trim() ? [form.barcode.trim()] : [], category,
      servingLabel: form.servingLabel.trim() || '1 份', servingGrams: numeric(form.servingGrams), tags: restaurant ? ['custom', 'restaurant'] : ['custom'],
      brand: form.brand.trim() || undefined,
      barcode: form.barcode.trim() || undefined,
      nutrientsPer100g: {
        energyKcal: Math.round((energyInKj ? numeric(form.energyKcal) / 4.184 : numeric(form.energyKcal)) * toPer100 * 10) / 10,
        proteinG: optional(form.proteinG),
        carbsG: optional(form.carbsG),
        fatG: optional(form.fatG),
        fibreG: optional(form.fibreG),
        sodiumMg: optional(form.sodiumMg),
        saturatedFatG: optional(form.saturatedFatG),
        sugarG: optional(form.sugarG),
      },
    };
    const validation = validateFoodDraft(draft);
    if (!validation.valid) {
      setError(validation.errors.join(' '));
      return;
    }
    const created = createCustomFood({
      nameZh: validation.food.nameZh, nameEn: validation.food.nameEn,
      aliases: [...new Set([
        ...validation.food.aliases,
        ...(draft.brand ? [draft.brand] : []),
        ...(draft.barcode ? [draft.barcode] : []),
      ])],
      category: validation.food.category,
      servingLabel: validation.food.servingLabel, servingGrams: validation.food.servingGrams, nutrientsPer100g: validation.food.nutrientsPer100g, tags: validation.food.tags,
      brand: draft.brand, barcode: draft.barcode,
    }, restaurant ? {
      type: 'label', label: `${draft.brand ?? '餐馆'}公布的营养数据，由你录入`, region: 'AU',
      confidence: 'medium', updatedAt: new Date().toISOString().slice(0, 10), dataset: 'user-entry',
    } : fromPhoto ? {
      type: 'label', label: '按包装营养表拍照识别，并经你核对', region: 'AU',
      confidence: 'medium', updatedAt: new Date().toISOString().slice(0, 10), dataset: 'user-entry',
    } : undefined);
    router.replace({ pathname: '/food/[id]', params: { id: created.id } });
  };

  return <Screen>
    <View style={styles.heading}><Text style={styles.title}>{restaurant ? '添加餐馆菜' : '自己录入'}</Text><Text style={styles.subtitle}>{restaurant ? '连锁店菜单、外卖平台常有每份能量，照着填就是准确数据。' : '只存在本机。'}</Text></View>
    {!restaurant ? <Card style={styles.aiCard}>
      <View style={styles.aiHead}><Icon name="sparkle" color={colors.brandDark} size={20} /><Text style={styles.aiTitle}>拍营养成分表，自动填写</Text></View>
      {aiReady ? <>
        <Text style={styles.hint}>正对包装背面的 Nutrition Information 表拍一张，AI 读出每 100g 数值，你核对后保存。{form.barcode ? `条码 ${form.barcode} 会一起保存，下次扫码直接命中。` : ''}</Text>
        <View style={styles.aiActions}>
          <Pressable onPress={() => { void readLabel('camera'); }} disabled={reading} style={styles.aiButton}><Icon name="camera" color={colors.white} size={18} /><Text style={styles.aiButtonText}>拍照</Text></Pressable>
          <Pressable onPress={() => { void readLabel('library'); }} disabled={reading} style={[styles.aiButton, styles.aiButtonSoft]}><Text style={styles.aiButtonSoftText}>从相册选</Text></Pressable>
          {reading ? <ActivityIndicator color={colors.brand} /> : null}
        </View>
      </> : <Pressable onPress={() => router.push('/ai-settings')}><Text style={styles.hint}>设置免费 AI Key 后可用。<Text style={styles.link}>去设置 →</Text></Text></Pressable>}
      {readNote ? <Notice tone={readNote.tone}>{readNote.text}</Notice> : null}
    </Card> : null}
    <Card style={styles.form}>
      {restaurant ? <Field label="店名" value={form.brand} onChangeText={(value) => set('brand', value)} placeholder="例如 Mamak、一兰拉面" /> : null}
      <Field label={restaurant ? '菜名 *' : '中文名称 *'} value={form.nameZh} onChangeText={(value) => set('nameZh', value)} placeholder={restaurant ? '例如：招牌叻沙' : '例如：自制牛肉饭'} />
      <Field label="英文名称" value={form.nameEn} onChangeText={(value) => set('nameEn', value)} placeholder="选填" />
      <View style={styles.twoColumns}><View style={styles.column}><Field label="每份名称" value={form.servingLabel} onChangeText={(value) => set('servingLabel', value)} placeholder="1 份" /></View><View style={styles.column}><Field label="每份克数 *" value={form.servingGrams} onChangeText={(value) => set('servingGrams', value)} placeholder="100" keyboardType="decimal-pad" /></View></View>
      <Text style={styles.label}>分类</Text><View style={styles.chips}>{categories.map((item) => <Pressable key={item.id} onPress={() => setCategory(item.id)} style={[styles.chip, category === item.id && styles.chipActive]}><Text style={[styles.chipText, category === item.id && styles.chipTextActive]}>{item.label}</Text></Pressable>)}</View>
      {!restaurant ? <>
        <Field label="品牌" value={form.brand} onChangeText={(value) => set('brand', value)} placeholder="选填，例如 Coles" />
        <View style={styles.field}>
          <Text style={styles.label}>条码</Text>
          <View style={styles.barcodeRow}>
            <TextInput value={form.barcode} onChangeText={(value) => set('barcode', value)} placeholder="选填，扫一下最快" placeholderTextColor={colors.inkMuted} keyboardType="number-pad" style={[styles.input, styles.flex]} />
            <Pressable onPress={() => { awaitScan((code) => set('barcode', code)); router.push({ pathname: '/scan', params: { pick: '1' } }); }} style={styles.scanButton}><Icon name="barcode" color={colors.white} size={18} /><Text style={styles.aiButtonText}>扫码</Text></Pressable>
          </View>
        </View>
      </> : null}
      <View style={styles.unitSwitch}>
        <Pressable onPress={() => setPerServe(false)}><Text style={[styles.unitOption, !perServe && styles.unitOptionActive]}>按每 100g 填</Text></Pressable>
        <Pressable onPress={() => setPerServe(true)}><Text style={[styles.unitOption, perServe && styles.unitOptionActive]}>按每份（{form.servingGrams || '?'} g）填</Text></Pressable>
      </View>
      <Text style={styles.hint}>空着的营养素记为“暂无”，不会当成 0。</Text>
      <View style={styles.twoColumns}><View style={styles.column}><View style={styles.unitSwitch}><Pressable onPress={() => setEnergyInKj(false)}><Text style={[styles.unitOption, !energyInKj && styles.unitOptionActive]}>kcal</Text></Pressable><Pressable onPress={() => setEnergyInKj(true)}><Text style={[styles.unitOption, energyInKj && styles.unitOptionActive]}>kJ</Text></Pressable></View><Field label={energyInKj ? '能量 kJ *' : '能量 kcal *'} value={form.energyKcal} onChangeText={(value) => set('energyKcal', value)} placeholder="必填" keyboardType="decimal-pad" /><Field label="蛋白质 g" value={form.proteinG} onChangeText={(value) => set('proteinG', value)} placeholder="暂无数据" keyboardType="decimal-pad" /><Field label="碳水 g" value={form.carbsG} onChangeText={(value) => set('carbsG', value)} placeholder="暂无数据" keyboardType="decimal-pad" /><Field label="糖 g" value={form.sugarG} onChangeText={(value) => set('sugarG', value)} placeholder="暂无数据" keyboardType="decimal-pad" /></View><View style={styles.column}><Field label="脂肪 g" value={form.fatG} onChangeText={(value) => set('fatG', value)} placeholder="暂无数据" keyboardType="decimal-pad" /><Field label="饱和脂肪 g" value={form.saturatedFatG} onChangeText={(value) => set('saturatedFatG', value)} placeholder="暂无数据" keyboardType="decimal-pad" /><Field label="纤维 g" value={form.fibreG} onChangeText={(value) => set('fibreG', value)} placeholder="暂无数据" keyboardType="decimal-pad" /><Field label="钠 mg" value={form.sodiumMg} onChangeText={(value) => set('sodiumMg', value)} placeholder="暂无数据" keyboardType="decimal-pad" /></View></View>
      {error ? <Text style={styles.error}>{error}</Text> : null}
      <PrimaryButton label="保存到本机" onPress={save} disabled={!canSave} />
    </Card>
  </Screen>;
}

function Field({ label, ...props }: { label: string; value: string; onChangeText: (value: string) => void; placeholder: string; keyboardType?: 'default' | 'decimal-pad' }) {
  return <View style={styles.field}><Text style={styles.label}>{label}</Text><TextInput {...props} style={styles.input} placeholderTextColor={colors.inkMuted} autoCapitalize="none" /></View>;
}

const styles = StyleSheet.create({
  heading: { gap: 5 }, title: { color: colors.ink, fontSize: 28, fontWeight: '800', letterSpacing: -0.7 }, subtitle: { color: colors.inkMuted, fontSize: 13, lineHeight: 19 },
  form: { gap: spacing.md }, field: { gap: 6 }, label: { color: colors.ink, fontSize: 12, fontWeight: '700' }, hint: { color: colors.inkMuted, fontSize: 12, lineHeight: 18 }, input: { minHeight: 44, borderWidth: 1, borderColor: colors.border, borderRadius: radii.sm, paddingHorizontal: spacing.md, color: colors.ink, backgroundColor: colors.surfaceMuted },
  twoColumns: { flexDirection: 'row', gap: spacing.md }, column: { flex: 1, gap: spacing.md }, chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }, chip: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: radii.pill, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface }, chipActive: { backgroundColor: colors.brand, borderColor: colors.brand }, chipText: { color: colors.inkMuted, fontSize: 12, fontWeight: '600' }, chipTextActive: { color: colors.white }, error: { color: colors.red, fontSize: 12 },
  aiCard: { gap: spacing.md, backgroundColor: colors.brandSoft }, aiHead: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm }, aiTitle: { color: colors.brandDark, fontSize: 16, fontWeight: '800' },
  aiActions: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm }, aiButton: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 16, paddingVertical: 10, borderRadius: radii.pill, backgroundColor: colors.brand },
  aiButtonText: { color: colors.white, fontSize: 14, fontWeight: '800' }, aiButtonSoft: { backgroundColor: colors.surface }, aiButtonSoftText: { color: colors.brandDark, fontSize: 14, fontWeight: '700' },
  link: { color: colors.brand, fontWeight: '800' }, flex: { flex: 1 },
  barcodeRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  scanButton: { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 14, borderRadius: radii.sm, backgroundColor: colors.brand }, unitSwitch: { flexDirection: 'row', gap: spacing.md }, unitOption: { color: colors.inkMuted, fontSize: 12, fontWeight: '700' }, unitOptionActive: { color: colors.brand, textDecorationLine: 'underline' },
});
