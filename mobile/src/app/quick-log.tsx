import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Image, Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { Icon } from '@/components/icons';
import { Card, Chip, Notice, PrimaryButton, Screen, SecondaryButton, SourceBadge } from '@/components/ui';
import { colors, radii, spacing } from '@/constants/theme';
import { useFoodRepository } from '@/data/food-repository-context';
import { aiSource, draftFromAiItem, matchQuickLogFood } from '@/domain/ai-match';
import { mealParsePrompt, mealParseSystem, normalizeMealResult, type AiMealItem } from '@/domain/ai-schema';
import { isUnspecifiedHotPot, parseMealLocally } from '@/domain/local-meal';
import { findMealIngredient } from '@/domain/meal-ingredients';
import { displayFoodName, entryIntake, foodSupportsOilLevel, formatEnergy, formatNumber, localDateKey, servingMassUnit, suggestedMealSlot } from '@/domain/nutrition';
import { quickLogPortion } from '@/domain/quick-log';
import { localizedShortSource } from '@/domain/source-copy';
import { AiError, askAiJson } from '@/services/ai-client';
import { aiConfigured, useAiSettings } from '@/services/ai-settings';
import { pickPhoto, type PickedPhoto } from '@/services/photo';
import { useI18n } from '@/i18n/use-i18n';
import { useDiary, usePersonalFoods, useProfile } from '@/store/nutrition-store';
import { listenOnce } from '@/services/speech';
import type { Food, MealType, OilLevel } from '@/types/nutrition';
import type { MessageKey } from '@/i18n/messages';

const EXAMPLES_ZH = [
  '早餐两片全麦吐司抹花生酱，一杯拿铁',
  '午餐火锅牛肉羊肉毛肚',
  '晚饭四个人吃番茄炒蛋、清蒸鱼、蒜蓉菜心，我吃了一碗米饭',
  '夜宵辛拉面一包加一个蛋',
];
const EXAMPLES_EN = [
  'Breakfast: two slices of wholemeal toast with peanut butter, and a latte',
  'Lunch hot pot beef lamb prawns chicken',
  'Dinner for four: tomato egg, steamed fish and garlic choy sum. I had a bowl of rice',
  'Late snack: one pack of Shin Ramyun plus an egg',
];
const MEALS: MealType[] = ['breakfast', 'lunch', 'dinner', 'snack'];

function newGroupId(): string {
  return `ai-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
}

type Row = {
  key: string; item: AiMealItem; grams: number; choice: string; candidates: Food[];
  included: boolean; oilLevel: OilLevel; portionShare: number; amountScope?: AiMealItem['amountScope']; wholeConfirmed?: boolean;
  reference?: true; ingredientsNeeded?: true; uncertainTranscript?: true;
};

export default function QuickLogScreen() {
  const params = useLocalSearchParams<{ mode?: string; dateKey?: string; text?: string }>();
  const dateKey = typeof params.dateKey === 'string' ? params.dateKey : undefined;
  const settings = useAiSettings();
  const ready = aiConfigured(settings);
  const foods = useFoodRepository();
  const { customFoods, createCustomFood } = usePersonalFoods();
  const { addEntry } = useDiary();
  const { profile } = useProfile();
  const { t, language, locale } = useI18n();
  const copy = language === 'en' ? {
    title: 'Log a meal',
    subtitleReady: 'Describe what you ate, or take a photo. Results are estimates and can be edited before logging.',
    subtitleLocal: 'Say or type foods and check the matches. This works without an AI key.',
    placeholder: 'e.g. lunch: a serve of beef noodles, a tea egg, and half a bottle of cola',
    removePhoto: 'Remove photo',
    takePhoto: 'Photo',
    library: 'Library',
    analysing: 'Reading',
    analyse: 'Read',
    hintReady: 'Tip: the microphone on the phone keyboard can dictate this.',
    hintLocal: 'You can also use keyboard dictation.',
    setupModel: 'Set up optional AI for photos',
    cameraFail: 'Could not open the camera.',
    photoProcess: 'The photo could not be processed. Try another one.',
    noItems: 'No foods were recognised. Try different wording or a clearer photo.',
    needInput: 'Say what you ate, or take a photo.',
    localFallback: 'The model did not connect, so the meal was split on this device. Only catalog values are used; unmatched items need you to pick a food.',
    readFail: 'Could not read this meal.',
    catalogPick: (name: string) => `Using catalog: ${name}`,
    pickClosest: 'Nothing in the library is an exact match. Tap the closest food below.',
    hotPotIngredients: 'Log the hot pot ingredients you ate. Add broth or dipping sauce if you had any.',
    hotPotSearch: 'Find a hot pot ingredient',
    hotPotPlaceholder: 'e.g. tofu, bok choy or broth',
    cookedReference: 'Cooked reference. Check the food and how much you ate.',
    uncertainPrawn: 'Did you say prawn? Choose the food below if it is right.',
    amountEstimate: 'Estimated amount',
    voiceLanguage: 'Speech language',
    voiceReview: 'Check the transcript, then tap Read. Speaking again replaces the text.',
    voiceAlternatives: 'Other transcripts',
    notFound: 'Not found in the library, so this item will not be logged. You can search or enter it yourself.',
    aiEstimate: 'AI estimate from a common method',
    skip: 'Skip',
    restore: 'Restore',
    protein: 'Protein',
    carbs: 'Carbs',
    fat: 'Fat',
    aiChip: 'AI estimate',
    mealTotal: 'My meal total',
    waiting: (count: number) => `${count} ${count === 1 ? 'item still needs' : 'items still need'} a matching food and will not be logged. Without a model, this device does not invent numbers.`,
    logMeal: (meal: string, count: number) => `Add to ${meal} (${count} ${count === 1 ? 'item' : 'items'})`,
    localSummary: (count: number) => `Split on this device into ${count} ${count === 1 ? 'item' : 'items'}. Nutrition uses catalog values only.`,
    englishPrompt: 'Please write the summary and food names in English. Keep structured fields unchanged.',
  } : {
    title: '记一餐',
    subtitleReady: '像发微信一样说吃了什么，或拍一张。结果是估算，记入前可以改。',
    subtitleLocal: '说出或打出食材，确认匹配后记入。无需配置 AI。',
    placeholder: '例如：午饭一份牛肉面，加了个卤蛋，喝了半瓶可乐',
    removePhoto: '移除照片',
    takePhoto: '拍照',
    library: '相册',
    analysing: '识别中',
    analyse: '识别',
    hintReady: '提示：手机键盘上的麦克风可以直接语音输入。',
    hintLocal: '也可以用手机键盘听写。',
    setupModel: '设置拍照识别（可选）',
    cameraFail: '无法打开相机。',
    photoProcess: '照片处理失败，请换一张再试。',
    noItems: '没有识别出食物，换个说法或拍清楚一点再试。',
    needInput: '说一句吃了什么，或者拍一张照片。',
    localFallback: '模型没接通，已改用本机拆句：只用食物库的数值，对不上的项需要你选。',
    readFail: '识别失败。',
    catalogPick: (name: string) => `用库里的：${name}`,
    pickClosest: '库里没有完全对上的，点下面选一个最接近的',
    hotPotIngredients: '火锅按你吃的食材记。如果喝了汤或吃了蘸料，可以单独加。',
    hotPotSearch: '查找火锅食材',
    hotPotPlaceholder: '例如：豆腐、小白菜或汤',
    cookedReference: '采用熟食参考，请确认食材和本人份量。',
    uncertainPrawn: '这里听成了 prong。如果你说的是虾，请在下面确认。',
    amountEstimate: '估算份量',
    voiceLanguage: '语音语言',
    voiceReview: '核对转写文字后，点「识别」。重说会替换当前文字。',
    voiceAlternatives: '其他转写结果',
    notFound: '库里没找到，这一项先不记。可以去「搜一搜」或手动建档',
    aiEstimate: 'AI 按常见做法估算',
    skip: '不记',
    restore: '恢复',
    protein: '蛋白质',
    carbs: '碳水',
    fat: '脂肪',
    aiChip: 'AI 估算',
    mealTotal: '我这一餐合计',
    waiting: (count: number) => `还有 ${count} 项没选对应的食物，不会记入。没接模型时本机不瞎估数。`,
    logMeal: (meal: string, count: number) => `记入${meal}（${count} 项）`,
    localSummary: (count: number) => `本机拆成 ${count} 项，营养只用食物库的数值。`,
    englishPrompt: '',
  };
  const examples = language === 'en' ? EXAMPLES_EN : EXAMPLES_ZH;
  const [text, setText] = useState(typeof params.text === 'string' ? params.text : '');
  const [photo, setPhoto] = useState<PickedPhoto | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [summary, setSummary] = useState('');
  const [rows, setRows] = useState<Row[]>([]);
  const [pickerKey, setPickerKey] = useState('');
  const [pickerQuery, setPickerQuery] = useState('');
  const [meal, setMeal] = useState<MealType>(suggestedMealSlot());
  const [mealDate, setMealDate] = useState(() => dateKey ?? localDateKey());
  const [sharedWith, setSharedWith] = useState(1);
  const [listening, setListening] = useState(false);
  const [voiceLanguage, setVoiceLanguage] = useState<typeof language>();
  const [speechTexts, setSpeechTexts] = useState<string[]>([]);
  const listeningRef = useRef(false);
  const saved = useRef(false);
  const autoPhoto = useRef(params.mode === 'photo');
  const targetDateLabel = new Intl.DateTimeFormat(locale, { month: 'short', day: 'numeric', weekday: 'short' }).format(new Date(`${mealDate}T12:00:00`));
  const amountLabel = (amountScope: Row['amountScope']) => amountScope === 'whole'
    ? (language === 'en' ? 'Whole dish amount' : '整盘量')
    : (language === 'en' ? 'My amount' : '我的量');

  const takePhoto = async (source: 'camera' | 'library') => {
    setError('');
    try {
      const picked = await pickPhoto(source, language);
      if (picked) setPhoto(picked);
    } catch (problem) {
      setError(localizeCaught(problem, language, t, copy.cameraFail, copy.photoProcess));
    }
  };

  useEffect(() => {
    if (autoPhoto.current && ready && Platform.OS !== 'web') {
      autoPhoto.current = false;
      void takePhoto('camera');
    }
    // Open the camera once when the photo shortcut is requested.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready]);

  const searchCatalog = useMemo(() => (query: string) => foods.search({ customFoods, query, source: 'all', limit: 4 }), [customFoods, foods]);
  const changeText = (next: string) => {
    setText(next);
    setRows([]);
    setSpeechTexts([]);
  };
  const pickerMatches = pickerKey && pickerQuery.trim() ? searchCatalog(pickerQuery.trim()) : [];

  const applyResult = (result: ReturnType<typeof normalizeMealResult>, targetDate: string) => {
    if (!result.items.length) {
      setError(copy.noItems);
      return;
    }
    setMealDate(targetDate);
    if (result.meal) setMeal(result.meal);
    const localSummary = result.summary?.match(/^本机拆成 (\d+) 项/);
    setSummary(localSummary ? copy.localSummary(Number(localSummary[1])) : (result.summary ?? ''));
    setRows(result.items.map((item, index) => {
      const match = matchQuickLogFood(item, searchCatalog, (id) => foods.getById(id, customFoods));
      // Without a model there is no real estimate, so a placeholder row needs a catalog pick:
      // take a candidate whose name clearly contains what was said, otherwise wait for the user.
      const close = item.placeholder && !match.best && !match.uncertainTranscript
        ? match.candidates.find((food) => displayFoodName(food).includes(item.nameZh) || displayFoodName(food, language).includes(item.nameEn || item.nameZh))
        : undefined;
      const pick = match.best ?? close;
      return {
        key: `${index}-${item.nameZh}`, item, grams: item.grams, choice: pick?.id ?? 'ai', candidates: match.candidates,
        included: true, oilLevel: 'normal', portionShare: 1, amountScope: item.amountScope,
        reference: match.reference, ingredientsNeeded: match.ingredientsNeeded, uncertainTranscript: match.uncertainTranscript,
      };
    }));
  };

  const analyse = async () => {
    if (!text.trim() && !photo) {
      setError(copy.needInput);
      return;
    }
    setBusy(true);
    setError('');
    setRows([]);
    setPickerKey('');
    setPickerQuery('');
    const targetDate = dateKey ?? localDateKey();
    const local = !photo && text.trim() ? parseMealLocally(text, language) : undefined;
    try {
      if (local && (!ready || local.items.some((item) => isUnspecifiedHotPot(item.nameZh))
        || (local.items.length > 0 && local.items.every((item) => findMealIngredient(item.nameZh)?.references)))) {
        applyResult(local, targetDate);
        return;
      }
      const prompt = mealParsePrompt(text, Boolean(photo), language);
      const raw = await askAiJson({ system: mealParseSystem(language), user: prompt, imageBase64: photo?.base64, language });
      const result = normalizeMealResult(raw);
      applyResult(!result.items.length && local ? local : result, targetDate);
    } catch (problem) {
      if (local) {
        applyResult(local, targetDate);
        setError(copy.localFallback);
        return;
      }
      setError(localizeCaught(problem, language, t, copy.readFail, copy.photoProcess));
    } finally {
      setBusy(false);
    }
  };

  const update = (key: string, patch: Partial<Row>) => setRows((current) => current.map((row) => row.key === key ? { ...row, ...patch } : row));
  const prepared = rows.map((row) => {
    const chosen = row.candidates.find((food) => food.id === row.choice);
    const pickFirst = !chosen && Boolean(row.item.placeholder);
    const draft = chosen || pickFirst ? undefined : draftFromAiItem(row.item, row.grams);
    const food = chosen ?? (draft ? { ...draft, id: row.key, source: aiSource() } : undefined);
    const oilLevel = food && foodSupportsOilLevel(food) && chosen ? row.oilLevel : undefined;
    const share = row.amountScope === 'whole' ? row.portionShare : 1;
    const portion = food ? quickLogPortion(food, row.grams, share, sharedWith, oilLevel) : undefined;
    const intake = food && portion ? entryIntake(food, { ...portion, id: row.key, meal, recordedAt: '' }) : undefined;
    return { row, chosen, pickFirst, draft, food, portion, intake };
  });
  const included = prepared.filter(({ row, portion }) => row.included && portion);
  const waiting = prepared.filter(({ row, pickFirst }) => row.included && pickFirst && !row.ingredientsNeeded).length;
  const needsShare = included.some(({ row }) => row.amountScope === 'whole' && !row.wholeConfirmed);
  const totalKcal = included.reduce((sum, { intake }) => sum + (intake?.energyKcal ?? 0), 0);
  const totalProtein = included.reduce((sum, { intake }) => sum + (intake?.proteinG ?? 0), 0);

  const listen = async () => {
    if (listeningRef.current) return;
    listeningRef.current = true;
    setListening(true);
    setError('');
    try {
      const result = await listenOnce(voiceLanguage ?? language);
      if (result.ok) {
        setText(result.texts[0]);
        setSpeechTexts(result.texts);
        setRows([]);
        setPickerKey('');
        setPickerQuery('');
      }
      else if (result.reason === 'denied') setError(t('voiceDenied'));
      else if (result.reason === 'unavailable') setError(t('voiceUnavailable'));
    } catch {
      setError(t('voiceUnavailable'));
    } finally {
      listeningRef.current = false;
      setListening(false);
    }
  };

  const save = () => {
    if (saved.current || !included.length || needsShare) return;
    saved.current = true;
    const groupId = newGroupId();
    for (const { draft, food, portion } of included) {
      if (!food || !portion) continue;
      const foodId = draft ? createCustomFood(draft, food.source).id : food.id;
      addEntry({ ...portion, foodId, meal, mealGroupId: groupId, dateKey: mealDate });
    }
    router.replace(dateKey || mealDate !== localDateKey() ? { pathname: '/(tabs)/log', params: { dateKey: mealDate } } : '/(tabs)');
  };

  return <Screen>
    <View>
      <Text style={styles.title}>{copy.title}</Text>
      <Text style={styles.subtitle}>{ready ? copy.subtitleReady : copy.subtitleLocal}</Text>
    </View>

    <Card style={styles.gap}>
      <TextInput
        value={text}
        onChangeText={changeText}
        editable={!busy && !listening}
        placeholder={copy.placeholder}
        placeholderTextColor={colors.inkMuted}
        multiline
        style={styles.input}
      />
      {!text && !rows.length ? <View style={styles.examples}>{examples.map((example) => <Chip key={example} label={example} onPress={() => changeText(example)} />)}</View> : null}
      {speechTexts.length && !rows.length ? <Text style={styles.hint}>{copy.voiceReview}</Text> : null}
      {speechTexts.length > 1 && !rows.length ? <View style={styles.examples}>
        <Text style={styles.hint}>{copy.voiceAlternatives}</Text>
        {speechTexts.map((transcript) => <Chip key={transcript} label={transcript.split('\n').at(-1) ?? transcript} active={text === transcript} onPress={busy ? undefined : () => setText(transcript)} />)}
      </View> : null}
      {photo ? <View style={styles.photoRow}>
        <Image source={{ uri: photo.uri }} style={styles.photo} resizeMode="cover" />
        <Pressable onPress={() => setPhoto(null)}><Text style={styles.link}>{copy.removePhoto}</Text></Pressable>
      </View> : null}
      <View style={styles.actions}>
        <Pressable accessibilityRole="button" onPress={() => { void listen(); }} disabled={listening || busy} style={styles.iconButton}><Icon name="sparkle" color={colors.brand} size={20} /><Text style={styles.iconText}>{t('voiceListen')}</Text></Pressable>
        <Pressable onPress={() => { void takePhoto('camera'); }} style={styles.iconButton}><Icon name="camera" color={colors.brand} size={20} /><Text style={styles.iconText}>{copy.takePhoto}</Text></Pressable>
        <Pressable onPress={() => { void takePhoto('library'); }} style={styles.iconButton}><Icon name="book" color={colors.brand} size={20} /><Text style={styles.iconText}>{copy.library}</Text></Pressable>
        <Pressable onPress={() => { void analyse(); }} disabled={busy || listening} style={[styles.go, busy && styles.disabled]}>
          {busy ? <ActivityIndicator color={colors.white} /> : <Icon name="sparkle" color={colors.white} size={18} />}
          <Text style={styles.goText}>{busy ? copy.analysing : copy.analyse}</Text>
        </Pressable>
      </View>
      <View style={styles.voiceLanguages}>
        <Text style={styles.hint}>{copy.voiceLanguage}</Text>
        <Chip label={t('chinese')} active={(voiceLanguage ?? language) === 'zh'} onPress={() => setVoiceLanguage('zh')} />
        <Chip label="English (AU)" active={(voiceLanguage ?? language) === 'en'} onPress={() => setVoiceLanguage('en')} />
      </View>
      <Text style={styles.hint}>{t('voicePrivacy')}</Text>
      <Text style={styles.hint}>{ready ? copy.hintReady : copy.hintLocal}</Text>
      {!ready ? <SecondaryButton label={copy.setupModel} onPress={() => router.push('/ai-settings')} /> : null}
    </Card>

    {error ? <Notice tone="error">{error}</Notice> : null}

    {rows.length ? <>
      {summary ? <Text style={styles.summary}>{summary}</Text> : null}
      <Text style={styles.hint}>{t('targetDateMeal', { date: mealDate === localDateKey() ? t('today') : targetDateLabel, meal: t(meal) })}</Text>
      <View style={styles.examples}>{MEALS.map((item) => <Chip key={item} label={t(item)} active={meal === item} onPress={() => setMeal(item)} />)}</View>
      <View style={styles.gramRow}>
        <Text style={styles.hint}>{t('sharePeople')}</Text>
        <Pressable onPress={() => setSharedWith((value) => Math.max(1, value - 1))} style={styles.step}><Icon name="minus" color={colors.brand} size={16} /></Pressable>
        <Text style={styles.rowTitle}>{sharedWith}</Text>
        <Pressable onPress={() => setSharedWith((value) => Math.min(12, value + 1))} style={styles.step}><Icon name="plus" color={colors.brand} size={16} /></Pressable>
      </View>
      {prepared.map(({ row, chosen, pickFirst, intake }) => {
        const unit = chosen ? servingMassUnit(chosen) : row.item.liquid ? 'ml' : 'g';
        const showSplit = sharedWith > 1 || row.amountScope === 'whole';
        const splitChoices = [...new Set([1 / Math.max(2, sharedWith), 0.5, 0.25, row.portionShare])].filter((share) => share < 1);
        const rowName = language === 'en' ? (row.item.nameEn || row.item.nameZh) : row.item.nameZh;
        return <Card key={row.key} style={[styles.rowCard, !row.included && styles.excluded]}>
          <View style={styles.rowHead}>
            <View style={styles.flex}>
              <Text style={styles.rowTitle}>{rowName}</Text>
              <Text style={styles.hint}>{chosen ? copy.catalogPick(displayFoodName(chosen, language))
                : row.ingredientsNeeded ? copy.hotPotIngredients
                  : row.uncertainTranscript ? copy.uncertainPrawn
                  : pickFirst ? (row.candidates.length ? copy.pickClosest : copy.notFound) : copy.aiEstimate}</Text>
              {chosen && row.reference ? <Text style={styles.hint}>{copy.cookedReference}</Text> : null}
            </View>
            {chosen ? <SourceBadge confidence={chosen.source.confidence} dataset={chosen.source.dataset} /> : pickFirst ? null : <SourceBadge confidence="estimate" dataset="ai-estimate" />}
            {row.ingredientsNeeded ? null : <Pressable onPress={() => update(row.key, { included: !row.included })} hitSlop={8}><Text style={[styles.link, !row.included && styles.muted]}>{row.included ? copy.skip : copy.restore}</Text></Pressable>}
          </View>
          {row.ingredientsNeeded && pickFirst ? null : <>
          <Text style={styles.hint}>{amountLabel(row.amountScope)}{row.item.estimatedAmount ? ` · ${copy.amountEstimate}` : ''}</Text>
          <View style={styles.gramRow}>
            <Pressable onPress={() => update(row.key, { grams: Math.max(1, Math.min(row.grams - 1, Math.round(row.grams * 0.8))) })} style={styles.step}><Icon name="minus" color={colors.brand} size={16} /></Pressable>
            <TextInput
              value={String(row.grams)}
              accessibilityLabel={amountLabel(row.amountScope)}
              onChangeText={(value) => { const parsed = Number(value); if (Number.isFinite(parsed) && parsed >= 1 && parsed <= 3000) update(row.key, { grams: Math.round(parsed) }); }}
              keyboardType="number-pad"
              style={styles.gramInput}
            />
            <Text style={styles.unit}>{unit}</Text>
            <Pressable onPress={() => update(row.key, { grams: Math.min(3000, Math.max(row.grams + 1, Math.round(row.grams * 1.25))) })} style={styles.step}><Icon name="plus" color={colors.brand} size={16} /></Pressable>
            <View style={styles.flex} />
            <Text style={styles.energy}>{intake ? formatEnergy(intake.energyKcal, profile.energyUnit, 0, language) : '—'}</Text>
          </View>
          </>}
          {intake ? <Text style={styles.hint}>{[[copy.protein, intake.proteinG], [copy.carbs, intake.carbsG], [copy.fat, intake.fatG]].map(([label, value]) => `${label} ${typeof value === 'number' ? `${formatNumber(value, 1, language)}g` : '—'}`).join(' · ')}{row.item.note ? ` · ${row.item.note}` : ''}</Text> : null}
          {pickFirst ? null : <Text style={styles.hint}>{t('sourceLine')} · {chosen ? localizedShortSource(chosen, language) : copy.aiEstimate}</Text>}
          {showSplit && !row.ingredientsNeeded ? <View style={styles.examples}>
            <Chip label={t('shareJustMine')} active={row.amountScope !== 'whole'} onPress={() => update(row.key, { amountScope: 'personal', portionShare: 1 })} />
            <Chip label={`${t('shareMine')} 100%`} active={row.amountScope === 'whole' && row.wholeConfirmed && row.portionShare === 1} onPress={() => update(row.key, { amountScope: 'whole', portionShare: 1, wholeConfirmed: true })} />
            {splitChoices.map((value) => (
              <Chip key={value} label={`${t('shareMine')} ${Math.round(value * 100)}%`} active={row.amountScope === 'whole' && row.portionShare === value} onPress={() => update(row.key, { amountScope: 'whole', portionShare: value, wholeConfirmed: true })} />
            ))}
          </View> : null}
          {row.amountScope === 'whole' && !row.ingredientsNeeded ? <Text style={styles.hint}>{row.wholeConfirmed
            ? `${amountLabel('personal')} · ${formatNumber(row.grams * row.portionShare, 1, language)} ${unit}`
            : (language === 'en' ? 'Choose your share to confirm this dish.' : '请选择本人份额。')}</Text> : null}
          {chosen && foodSupportsOilLevel(chosen) ? <View style={styles.examples}>
            {(['light', 'normal', 'restaurant'] as OilLevel[]).map((level) => (
              <Chip key={level} label={level === 'light' ? (language === 'en' ? 'Less oil' : '少油') : level === 'restaurant' ? (language === 'en' ? 'Restaurant oil' : '餐馆油') : (language === 'en' ? 'Usual oil' : '家常油')} active={row.oilLevel === level} onPress={() => update(row.key, { oilLevel: level })} />
            ))}
          </View> : null}
          {row.candidates.length ? <View style={styles.examples}>
            {row.item.placeholder ? null : <Chip label={copy.aiChip} active={row.choice === 'ai'} onPress={() => update(row.key, { choice: 'ai' })} tone="amber" />}
            {row.candidates.map((food) => <Chip key={food.id} label={displayFoodName(food, language)} active={row.choice === food.id} onPress={() => update(row.key, { choice: food.id, included: true })} />)}
          </View> : null}
          {pickFirst || row.reference ? <SecondaryButton label={row.ingredientsNeeded ? copy.hotPotSearch : t('searchFoodPlaceholder')} onPress={() => { setPickerKey(row.key); setPickerQuery(row.ingredientsNeeded ? '' : rowName); }} /> : null}
          {pickerKey === row.key ? <>
            <TextInput value={pickerQuery} onChangeText={setPickerQuery} placeholder={row.ingredientsNeeded ? copy.hotPotPlaceholder : undefined} accessibilityLabel={t('searchFoodPlaceholder')} style={styles.gramInput} />
            <View style={styles.examples}>{pickerMatches.map((food) => <Chip key={food.id} label={displayFoodName(food, language)} onPress={() => {
              if (row.ingredientsNeeded) {
                const key = newGroupId();
                setRows((current) => [...current, {
                  key, choice: food.id, candidates: [food], grams: food.servingGrams, included: true, oilLevel: 'normal', portionShare: 1,
                  item: { ...row.item, nameZh: food.nameZh, nameEn: food.nameEn, estimatedAmount: true },
                }]);
              } else {
                update(row.key, { choice: food.id, candidates: [food, ...row.candidates.filter((candidate) => candidate.id !== food.id)], included: true, reference: undefined });
              }
              setPickerKey('');
            }} />)}</View>
          </> : null}
        </Card>;
      })}
      <Card style={styles.totalCard}>
        <Text style={styles.totalLabel}>{copy.mealTotal}</Text>
        <Text style={styles.total}>{formatEnergy(totalKcal, profile.energyUnit, 0, language)} · {copy.protein} {formatNumber(totalProtein, 0, language)}g</Text>
      </Card>
      {waiting ? <Notice>{copy.waiting(waiting)}</Notice> : null}
      <PrimaryButton label={copy.logMeal(t(meal), included.length)} onPress={save} disabled={!included.length || needsShare} />
      <SecondaryButton label={t('cancel')} onPress={() => router.back()} />
    </> : null}
  </Screen>;
}

function localizeCaught(problem: unknown, language: 'zh' | 'en', t: (key: MessageKey) => string, fallback: string, photoProcess: string): string {
  const message = problem instanceof Error ? problem.message : fallback;
  if (language !== 'en') return message || fallback;
  if (message.includes('需要相机权限')) return t('cameraDenied');
  if (message.includes('照片处理失败')) return photoProcess;
  if (problem instanceof AiError) {
    if (problem.kind === 'not-configured') return t('aiMissingKey');
    if (problem.kind === 'network') return /超时/.test(problem.message) ? t('aiTimeout') : t('aiOffline');
    if (problem.kind === 'quota' || problem.kind === 'auth' || problem.kind === 'bad-output' || problem.kind === 'other') return t('aiFailed');
  }
  if (message.includes('超时')) return t('aiTimeout');
  if (message.includes('连不上') || message.includes('离线')) return t('aiOffline');
  if (/[\u4e00-\u9fff]/.test(message)) return t('aiFailed');
  return message || fallback;
}

const styles = StyleSheet.create({
  title: { color: colors.ink, fontSize: 28, fontWeight: '800', letterSpacing: -0.7 },
  subtitle: { color: colors.inkMuted, fontSize: 13, marginTop: 5, lineHeight: 19 },
  body: { color: colors.ink, fontSize: 14, lineHeight: 22 },
  gap: { gap: spacing.md },
  input: { minHeight: 96, textAlignVertical: 'top', color: colors.ink, fontSize: 16, lineHeight: 24, backgroundColor: colors.surfaceMuted, borderRadius: radii.sm, padding: spacing.md },
  examples: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  photoRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  photo: { width: 88, height: 88, borderRadius: radii.sm },
  actions: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: spacing.sm },
  voiceLanguages: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: spacing.sm },
  iconButton: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, paddingVertical: 10, borderRadius: radii.pill, backgroundColor: colors.brandSoft },
  iconText: { color: colors.brandDark, fontSize: 13, fontWeight: '700' },
  go: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 18, paddingVertical: 11, borderRadius: radii.pill, backgroundColor: colors.brand },
  goText: { color: colors.white, fontSize: 15, fontWeight: '800' },
  disabled: { opacity: 0.6 },
  flex: { flex: 1 },
  hint: { color: colors.inkMuted, fontSize: 12, lineHeight: 18 },
  link: { color: colors.brand, fontSize: 13, fontWeight: '800' },
  muted: { color: colors.inkMuted },
  summary: { color: colors.ink, fontSize: 15, fontWeight: '700' },
  rowCard: { gap: spacing.sm },
  excluded: { opacity: 0.45 },
  rowHead: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  rowTitle: { color: colors.ink, fontSize: 17, fontWeight: '800' },
  gramRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  step: { width: 34, height: 34, borderRadius: radii.pill, backgroundColor: colors.brandSoft, alignItems: 'center', justifyContent: 'center' },
  gramInput: { minWidth: 64, minHeight: 38, borderWidth: 1, borderColor: colors.border, borderRadius: radii.sm, textAlign: 'center', color: colors.ink, fontSize: 16, fontWeight: '800' },
  unit: { color: colors.inkMuted, fontSize: 13, fontWeight: '700' },
  energy: { color: colors.brandDark, fontSize: 15, fontWeight: '800' },
  totalCard: { backgroundColor: colors.brandDark, gap: 4 },
  totalLabel: { color: '#CFE3D6', fontSize: 12, fontWeight: '700' },
  total: { color: colors.white, fontSize: 20, fontWeight: '800' },
});
