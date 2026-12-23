import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { Icon } from '@/components/icons';
import { Card, Notice, PrimaryButton, Screen, Title } from '@/components/ui';
import { labelReadSystem, normalizeLabelResult } from '@/domain/ai-schema';
import { askAiJson } from '@/services/ai-client';
import { aiConfigured, useAiSettings } from '@/services/ai-settings';
import { pickPhoto } from '@/services/photo';
import { awaitScan } from '@/services/scan-bridge';
import { colors, radii, spacing } from '@/constants/theme';
import { validateFoodDraft } from '@/domain/food-validation';
import { useI18n } from '@/i18n/use-i18n';
import { usePersonalFoods } from '@/store/nutrition-store';
import type { CustomFoodDraft, FoodCategory } from '@/types/nutrition';
import type { MessageKey } from '@/i18n/messages';
import { chromeStyles } from '@/components/chrome';

const categories: { id: FoodCategory; key: MessageKey }[] = [
  { id: 'staple', key: 'categoryStaple' }, { id: 'protein', key: 'categoryProtein' }, { id: 'vegetable', key: 'categoryVegetable' },
  { id: 'fruit', key: 'categoryFruit' }, { id: 'dairy', key: 'categoryDairy' }, { id: 'drink', key: 'categoryDrink' },
  { id: 'condiment', key: 'categoryCondiment' }, { id: 'mixed', key: 'categoryMixed' }, { id: 'snack', key: 'categorySnack' },
];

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
  const { t, language } = useI18n();
  const copy = language === 'en' ? {
    titleRestaurant: 'Add a restaurant dish',
    titleMine: 'Enter it yourself',
    subtitleRestaurant: 'Chain menus and delivery apps often list energy per serve. Copy those figures for accurate data.',
    subtitleMine: 'Stored on this device only.',
    photoTitle: 'Photograph the nutrition panel to fill this in',
    photoHint: (barcode: string) => `Take a photo of the Nutrition Information table on the back of the pack. AI reads the per 100 g values, then you check them before saving.${barcode ? ` Barcode ${barcode} is saved with it, so the next scan can match.` : ''}`,
    takePhoto: 'Take photo',
    fromLibrary: 'Choose from library',
    needAi: 'Add a free AI key to use this. ',
    goSettings: 'Go to settings →',
    shopName: 'Shop name',
    shopPlaceholder: 'e.g. Mamak, Ichiran',
    dishName: 'Dish name *',
    foodName: 'Food name *',
    dishPlaceholder: 'e.g. signature laksa',
    foodPlaceholder: 'e.g. homemade beef rice',
    englishName: 'English name',
    optional: 'Optional',
    servingName: 'Serve name',
    servingGrams: 'Grams per serve *',
    defaultServe: '1 serve',
    category: 'Category',
    brand: 'Brand',
    brandPlaceholder: 'Optional, e.g. Coles',
    barcode: 'Barcode',
    barcodePlaceholder: 'Optional. Scanning is fastest',
    scan: 'Scan',
    per100: 'Enter per 100 g',
    perServe: (grams: string) => `Enter per serve (${grams || '?'} g)`,
    emptyHint: 'Blank nutrients are stored as unknown, not as 0.',
    energyKj: 'Energy kJ *',
    energyKcal: 'Energy kcal *',
    required: 'Required',
    noData: 'No data',
    protein: 'Protein g',
    carbs: 'Carbs g',
    sugar: 'Sugar g',
    fat: 'Fat g',
    satFat: 'Saturated fat g',
    fibre: 'Fibre g',
    sodium: 'Sodium mg',
    save: 'Save on this device',
    needFields: 'Enter at least the food name, serving grams and energy.',
    labelPrompt: 'Please read the nutrition information panel on this pack photo.',
    labelMiss: 'The nutrition panel could not be read. Face the table, use good light, and try again.',
    labelOk: 'Filled from the nutrition panel. Check it against the pack before saving.',
    readFail: 'Could not read the photo.',
    photoProcess: 'The photo could not be processed. Try another one.',
    restaurantSource: (brand: string) => `${brand} published nutrition, entered by you`,
    photoSource: 'Read from a pack photo, then checked by you',
    restaurantFallback: 'Restaurant',
  } : {
    titleRestaurant: '添加餐馆菜',
    titleMine: '自己录入',
    subtitleRestaurant: '连锁店菜单、外卖平台常有每份能量，照着填就是准确数据。',
    subtitleMine: '只存在本机。',
    photoTitle: '拍营养成分表，自动填写',
    photoHint: (barcode: string) => `正对包装背面的 Nutrition Information 表拍一张，AI 读出每 100g 数值，你核对后保存。${barcode ? `条码 ${barcode} 会一起保存，下次扫码直接命中。` : ''}`,
    takePhoto: '拍照',
    fromLibrary: '从相册选',
    needAi: '设置免费 AI Key 后可用。',
    goSettings: '去设置 →',
    shopName: '店名',
    shopPlaceholder: '例如 Mamak、一兰拉面',
    dishName: '菜名 *',
    foodName: '中文名称 *',
    dishPlaceholder: '例如：招牌叻沙',
    foodPlaceholder: '例如：自制牛肉饭',
    englishName: '英文名称',
    optional: '选填',
    servingName: '每份名称',
    servingGrams: '每份克数 *',
    defaultServe: '1 份',
    category: '分类',
    brand: '品牌',
    brandPlaceholder: '选填，例如 Coles',
    barcode: '条码',
    barcodePlaceholder: '选填，扫一下最快',
    scan: '扫码',
    per100: '按每 100g 填',
    perServe: (grams: string) => `按每份（${grams || '?'} g）填`,
    emptyHint: '空着的营养素记为“暂无”，不会当成 0。',
    energyKj: '能量 kJ *',
    energyKcal: '能量 kcal *',
    required: '必填',
    noData: '暂无数据',
    protein: '蛋白质 g',
    carbs: '碳水 g',
    sugar: '糖 g',
    fat: '脂肪 g',
    satFat: '饱和脂肪 g',
    fibre: '纤维 g',
    sodium: '钠 mg',
    save: '保存到本机',
    needFields: '请至少填写食品名称、份量克数和能量。',
    labelPrompt: '请读取这张包装照片上的营养成分表。',
    labelMiss: '没读到营养成分表，请正对营养表、光线充足再拍一次。',
    labelOk: '已按营养表填好，请对照包装核对一下再保存。',
    readFail: '识别失败。',
    photoProcess: '照片处理失败，请换一张再试。',
    restaurantSource: (brand: string) => `${brand}公布的营养数据，由你录入`,
    photoSource: '按包装营养表拍照识别，并经你核对',
    restaurantFallback: '餐馆',
  };
  const [form, setForm] = useState({
    nameZh: nameSeed, nameEn: '', servingLabel: copy.defaultServe, servingGrams: restaurant ? '400' : '100',
    energyKcal: '', proteinG: '', carbsG: '', fatG: '', fibreG: '', sodiumMg: '', saturatedFatG: '', sugarG: '',
    brand: shopSeed, barcode: barcodeSeed,
  });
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
      const photo = await pickPhoto(source, language);
      if (!photo) return;
      setReading(true);
      const result = normalizeLabelResult(await askAiJson({
        system: labelReadSystem(language),
        user: copy.labelPrompt,
        imageBase64: photo.base64,
        language,
      }));
      if (!result) {
        setReadNote({ tone: 'error', text: copy.labelMiss });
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
      setReadNote({ tone: 'info', text: copy.labelOk });
    } catch (problem) {
      setReadNote({ tone: 'error', text: localizeCaught(problem, language, t, copy.readFail, copy.photoProcess) });
    } finally {
      setReading(false);
    }
  };

  useEffect(() => {
    if (autoPhoto.current && aiReady && Platform.OS !== 'web') {
      autoPhoto.current = false;
      void readLabel('camera');
    }
    // Open the camera once when the label-photo shortcut is requested.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [aiReady]);
  const set = (key: keyof typeof form, value: string) => setForm((current) => ({ ...current, [key]: value }));
  const canSave = useMemo(() => form.nameZh.trim().length > 0 && numeric(form.servingGrams) > 0 && form.energyKcal.trim().length > 0, [form]);

  const save = () => {
    if (!canSave) {
      setError(copy.needFields);
      return;
    }
    const toPer100 = perServe ? 100 / numeric(form.servingGrams) : 1;
    const optional = (value: string) => value.trim() === '' ? null : Math.round(numeric(value) * toPer100 * 100) / 100;
    const draft: CustomFoodDraft = {
      nameZh: form.nameZh.trim(), nameEn: form.nameEn.trim() || form.nameZh.trim(), aliases: form.barcode.trim() ? [form.barcode.trim()] : [], category,
      servingLabel: form.servingLabel.trim() || copy.defaultServe, servingGrams: numeric(form.servingGrams), tags: restaurant ? ['custom', 'restaurant'] : ['custom'],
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
      setError(validation.errors.map((item) => localizeValidation(item, t)).join(' '));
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
      type: 'label', label: copy.restaurantSource(draft.brand ?? copy.restaurantFallback), region: 'AU',
      confidence: 'medium', updatedAt: new Date().toISOString().slice(0, 10), dataset: 'user-entry',
    } : fromPhoto ? {
      type: 'label', label: copy.photoSource, region: 'AU',
      confidence: 'medium', updatedAt: new Date().toISOString().slice(0, 10), dataset: 'user-entry',
    } : undefined);
    router.replace({ pathname: '/food/[id]', params: { id: created.id } });
  };

  return <Screen>
    <View style={styles.heading}><Title style={styles.title}>{restaurant ? copy.titleRestaurant : t('searchCustom')}</Title><Text style={styles.subtitle}>{restaurant ? copy.subtitleRestaurant : copy.subtitleMine}</Text></View>
    {!restaurant ? <Card style={styles.aiCard}>
      <View style={styles.aiHead}><Icon name="sparkle" color={colors.brandDark} size={20} /><Text style={styles.aiTitle}>{copy.photoTitle}</Text></View>
      {aiReady ? <>
        <Text style={styles.hint}>{copy.photoHint(form.barcode)}</Text>
        <View style={styles.aiActions}>
          <Pressable onPress={() => { void readLabel('camera'); }} disabled={reading} style={styles.aiButton}><Icon name="camera" color={colors.white} size={18} /><Text style={styles.aiButtonText}>{copy.takePhoto}</Text></Pressable>
          <Pressable onPress={() => { void readLabel('library'); }} disabled={reading} style={[styles.aiButton, styles.aiButtonSoft]}><Text style={styles.aiButtonSoftText}>{copy.fromLibrary}</Text></Pressable>
          {reading ? <ActivityIndicator color={colors.brand} /> : null}
        </View>
      </> : <Pressable onPress={() => router.push('/ai-settings')}><Text style={styles.hint}>{copy.needAi}<Text style={styles.link}>{copy.goSettings}</Text></Text></Pressable>}
      {readNote ? <Notice tone={readNote.tone}>{readNote.text}</Notice> : null}
    </Card> : null}
    <Card style={styles.form}>
      {restaurant ? <Field label={copy.shopName} value={form.brand} onChangeText={(value) => set('brand', value)} placeholder={copy.shopPlaceholder} /> : null}
      <Field label={restaurant ? copy.dishName : copy.foodName} value={form.nameZh} onChangeText={(value) => set('nameZh', value)} placeholder={restaurant ? copy.dishPlaceholder : copy.foodPlaceholder} />
      <Field label={copy.englishName} value={form.nameEn} onChangeText={(value) => set('nameEn', value)} placeholder={copy.optional} />
      <View style={styles.twoColumns}><View style={styles.column}><Field label={copy.servingName} value={form.servingLabel} onChangeText={(value) => set('servingLabel', value)} placeholder={copy.defaultServe} /></View><View style={styles.column}><Field label={copy.servingGrams} value={form.servingGrams} onChangeText={(value) => set('servingGrams', value)} placeholder="100" keyboardType="decimal-pad" /></View></View>
      <Text style={styles.label}>{t('searchCategory')}</Text><View style={styles.chips}>{categories.map((item) => <Pressable key={item.id} onPress={() => setCategory(item.id)} style={[styles.chip, category === item.id && styles.chipActive]}><Text style={[styles.chipText, category === item.id && styles.chipTextActive]}>{t(item.key)}</Text></Pressable>)}</View>
      {!restaurant ? <>
        <Field label={copy.brand} value={form.brand} onChangeText={(value) => set('brand', value)} placeholder={copy.brandPlaceholder} />
        <View style={styles.field}>
          <Text style={styles.label}>{copy.barcode}</Text>
          <View style={styles.barcodeRow}>
            <TextInput value={form.barcode} onChangeText={(value) => set('barcode', value)} placeholder={copy.barcodePlaceholder} placeholderTextColor={colors.inkMuted} keyboardType="number-pad" style={[styles.input, styles.flex]} />
            <Pressable onPress={() => { awaitScan((code) => set('barcode', code)); router.push({ pathname: '/scan', params: { pick: '1' } }); }} style={styles.scanButton}><Icon name="barcode" color={colors.white} size={18} /><Text style={styles.aiButtonText}>{t('searchScan')}</Text></Pressable>
          </View>
        </View>
      </> : null}
      <View style={styles.unitSwitch}>
        <Pressable onPress={() => setPerServe(false)}><Text style={[styles.unitOption, !perServe && styles.unitOptionActive]}>{copy.per100}</Text></Pressable>
        <Pressable onPress={() => setPerServe(true)}><Text style={[styles.unitOption, perServe && styles.unitOptionActive]}>{copy.perServe(form.servingGrams)}</Text></Pressable>
      </View>
      <Text style={styles.hint}>{copy.emptyHint}</Text>
      <View style={styles.twoColumns}><View style={styles.column}><View style={styles.unitSwitch}><Pressable onPress={() => setEnergyInKj(false)}><Text style={[styles.unitOption, !energyInKj && styles.unitOptionActive]}>kcal</Text></Pressable><Pressable onPress={() => setEnergyInKj(true)}><Text style={[styles.unitOption, energyInKj && styles.unitOptionActive]}>kJ</Text></Pressable></View><Field label={energyInKj ? copy.energyKj : copy.energyKcal} value={form.energyKcal} onChangeText={(value) => set('energyKcal', value)} placeholder={copy.required} keyboardType="decimal-pad" /><Field label={copy.protein} value={form.proteinG} onChangeText={(value) => set('proteinG', value)} placeholder={t('noData')} keyboardType="decimal-pad" /><Field label={copy.carbs} value={form.carbsG} onChangeText={(value) => set('carbsG', value)} placeholder={t('noData')} keyboardType="decimal-pad" /><Field label={copy.sugar} value={form.sugarG} onChangeText={(value) => set('sugarG', value)} placeholder={t('noData')} keyboardType="decimal-pad" /></View><View style={styles.column}><Field label={copy.fat} value={form.fatG} onChangeText={(value) => set('fatG', value)} placeholder={t('noData')} keyboardType="decimal-pad" /><Field label={copy.satFat} value={form.saturatedFatG} onChangeText={(value) => set('saturatedFatG', value)} placeholder={t('noData')} keyboardType="decimal-pad" /><Field label={copy.fibre} value={form.fibreG} onChangeText={(value) => set('fibreG', value)} placeholder={t('noData')} keyboardType="decimal-pad" /><Field label={copy.sodium} value={form.sodiumMg} onChangeText={(value) => set('sodiumMg', value)} placeholder={t('noData')} keyboardType="decimal-pad" /></View></View>
      {error ? <Text style={styles.error}>{error}</Text> : null}
      <PrimaryButton label={copy.save} onPress={save} disabled={!canSave} />
    </Card>
  </Screen>;
}

function localizeValidation(message: string, t: (key: MessageKey, params?: Record<string, string | number>) => string): string {
  if (message === '请输入食物名称。') return t('customNeedName');
  if (message === '请输入默认份量名称。') return t('customNeedServing');
  if (message === '份量克重应在0到5000克之间。') return t('customServingRange');
  if (message === '请填写每100克能量。') return t('customNeedEnergy');
  if (message === '每100克能量不能超过1000千卡。') return t('customEnergyMax');
  if (message === '每100克宏量营养素不能超过100克。') return t('customMacroMax');
  const negative = message.match(/^(.+)必须是非负数。$/);
  if (negative) return t('customNutrientNegative', { key: negative[1] });
  return message;
}

function localizeCaught(problem: unknown, language: 'zh' | 'en', t: (key: MessageKey) => string, fallback: string, photoProcess: string): string {
  const message = problem instanceof Error ? problem.message : fallback;
  if (language !== 'en') return message;
  if (message.includes('需要相机权限')) return t('cameraDenied');
  if (message.includes('照片处理失败')) return photoProcess;
  if (message.includes('还没有设置 AI') || message.includes('还没有可用的 AI Key')) return t('aiMissingKey');
  if (message.includes('超时')) return t('aiTimeout');
  if (message.includes('连不上 AI') || message.includes('当前离线')) return t('aiOffline');
  if (/[\u4e00-\u9fff]/.test(message)) return t('aiFailed');
  return message;
}

function Field({ label, ...props }: { label: string; value: string; onChangeText: (value: string) => void; placeholder: string; keyboardType?: 'default' | 'decimal-pad' }) {
  return <View style={styles.field}><Text style={styles.label}>{label}</Text><TextInput {...props} style={styles.input} placeholderTextColor={colors.inkMuted} autoCapitalize="none" /></View>;
}

const styles = chromeStyles(StyleSheet.create({
  heading: { gap: 5 }, title: { color: colors.ink, fontSize: 28, fontWeight: '800', letterSpacing: -0.7 }, subtitle: { color: colors.inkMuted, fontSize: 13, lineHeight: 19 },
  form: { gap: spacing.md }, field: { gap: 6 }, label: { color: colors.ink, fontSize: 12, fontWeight: '700' }, hint: { color: colors.inkMuted, fontSize: 12, lineHeight: 18 }, input: { minHeight: 44, borderWidth: 1, borderColor: colors.border, borderRadius: radii.sm, paddingHorizontal: spacing.md, color: colors.ink, backgroundColor: colors.surfaceMuted },
  twoColumns: { flexDirection: 'row', gap: spacing.md }, column: { flex: 1, gap: spacing.md }, chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }, chip: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: radii.pill, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface }, chipActive: { backgroundColor: colors.brand, borderColor: colors.brand }, chipText: { color: colors.inkMuted, fontSize: 12, fontWeight: '600' }, chipTextActive: { color: colors.white }, error: { color: colors.red, fontSize: 12 },
  aiCard: { gap: spacing.md, backgroundColor: colors.brandSoft }, aiHead: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm }, aiTitle: { color: colors.brandDark, fontSize: 16, fontWeight: '800' },
  aiActions: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm }, aiButton: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 16, paddingVertical: 10, borderRadius: radii.pill, backgroundColor: colors.brand },
  aiButtonText: { color: colors.white, fontSize: 14, fontWeight: '800' }, aiButtonSoft: { backgroundColor: colors.surface }, aiButtonSoftText: { color: colors.brandDark, fontSize: 14, fontWeight: '700' },
  link: { color: colors.brand, fontWeight: '800' }, flex: { flex: 1 },
  barcodeRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  scanButton: { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 14, borderRadius: radii.sm, backgroundColor: colors.brand }, unitSwitch: { flexDirection: 'row', gap: spacing.md }, unitOption: { color: colors.inkMuted, fontSize: 12, fontWeight: '700' }, unitOptionActive: { color: colors.brand, textDecorationLine: 'underline' },
}));
