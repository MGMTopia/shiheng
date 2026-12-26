import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Image, Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { rowMotion } from '@/components/motion';
import { Icon } from '@/components/icons';
import { Card, Chip, Notice, PrimaryButton, Screen, SecondaryButton, SourceBadge, Title } from '@/components/ui';
import { colors, english, radii, spacing } from '@/constants/theme';
import { useFoodRepository } from '@/data/food-repository-context';
import { aiSource, draftFromAiItem, draftFromManualEnergy, manualEnergySource, matchQuickLogFood } from '@/domain/ai-match';
import { mealParsePrompt, mealParseSystem, normalizeMealResult, type AiMealItem } from '@/domain/ai-schema';
import { mealItemFromText, parseMealLocally } from '@/domain/local-meal';
import { KJ_PER_KCAL, displayFoodName, entryIntake, foodSupportsOilLevel, formatEnergy, formatNumber, localDateKey, servingMassUnit, suggestedMealSlot } from '@/domain/nutrition';
import { joinItemNames, quickLogPortion, sharedPeopleFromText, splitItemChoices } from '@/domain/quick-log';
import { localizedShortSource } from '@/domain/source-copy';
import { readMealText, type SystemStatus } from '@/domain/system-meal';
import { AiError, askAiJson } from '@/services/ai-client';
import { aiConfigured, useAiSettings } from '@/services/ai-settings';
import { pickPhoto, type PickedPhoto } from '@/services/photo';
import { useI18n } from '@/i18n/use-i18n';
import { useDiary, usePersonalFoods, useProfile } from '@/store/nutrition-store';
import { listenOnce } from '@/services/speech';
import { systemMealModel } from '@/services/system-meal-model';
import type { Food, MealType, OilLevel } from '@/types/nutrition';
import type { MessageKey } from '@/i18n/messages';
import { chromeStyles } from '@/components/chrome';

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
  manualKcal?: number;
  reference?: true; ingredientsNeeded?: true; uncertainTranscript?: true; ambiguous?: true;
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
  const en = language === 'en';
  const copy = language === 'en' ? {
    title: 'Log a meal',
    subtitle: 'Say or type what you ate, then check the foods and portions before logging.',
    placeholder: 'e.g. lunch: a serve of beef noodles, a tea egg, and half a bottle of cola',
    removePhoto: 'Remove photo',
    takePhoto: 'Photo',
    library: 'Library',
    analysing: 'Reading',
    analyse: 'Read',
    hintReady: 'Tip: the microphone on the phone keyboard can dictate this.',
    hintLocal: 'You can also use keyboard dictation.',
    photoNeedsAi: 'Photo recognition needs a free AI key. Without one you can still type or speak the meal.',
    photoSetup: 'Set up AI (about a minute)',
    setupModel: 'Set up a custom model (optional)',
    useCustomModel: 'Read with my custom model',
    customDisclosure: 'This button sends the current text and any attached photo to your configured provider.',
    systemSummary: 'Read by the Android system model. Nutrition comes from your food library.',
    offlineReasons: { unavailable: 'No Android system model is available on this phone right now.', downloadable: 'The Android system model still needs to be downloaded.', downloading: 'The Android system model is downloading.', busy: 'The Android system model is busy.', failed: 'The Android system model could not read this text.' },
    enableSystem: 'Download Android meal model',
    downloadDisclosure: 'Android downloads the model. Meal text stays on this device.',
    downloading: 'Android model downloading. You can keep logging offline.',
    downloaded: 'Android model ready. Tap Read to try it.',
    downloadFailed: 'The Android model could not be downloaded. You can keep logging offline.',
    cameraFail: 'Could not open the camera.',
    photoProcess: 'The photo could not be processed. Try another one.',
    noItems: 'No foods were recognised. Try different wording or a clearer photo.',
    needInput: 'Say or type what you ate.',
    localFallback: 'The custom model did not respond. The offline reader was used.',
    readFail: 'Could not read this meal.',
    catalogPick: (name: string) => `Using catalog: ${name}`,
    pickClosest: 'Nothing in the library is an exact match. Tap the closest food below.',
    pickAmbiguous: 'Several foods match. Choose the one you ate.',
    hotPotIngredients: 'Log the hot pot ingredients you ate. Add broth or dipping sauce if you had any.',
    hotPotSearch: 'Find a hot pot ingredient',
    hotPotPlaceholder: 'e.g. tofu, bok choy or broth',
    cookedReference: 'Cooked reference. Check the food and how much you ate.',
    uncertainPrawn: 'Did you say prawn? Choose the food below if it is right.',
    amountEstimate: 'Estimated amount',
    voiceLanguage: 'Speech language',
    voiceReview: 'Check the transcript, then tap Read. Speaking again replaces the text.',
    voiceAlternatives: 'Other transcripts',
    notFound: 'Not found in the library. Search, enter the energy yourself, or skip it.',
    manualOpen: 'Enter the energy myself',
    manualLabel: (unit: string) => `Energy of what you ate (${unit})`,
    manualOk: 'Use this',
    manualClear: 'Search instead',
    manualSource: 'Energy entered by you',
    manualUsing: 'Using the energy you entered. Other nutrients are unknown.',
    aiEstimate: 'AI estimate from a common method',
    skip: 'Skip',
    restore: 'Restore',
    split: 'Split',
    splitHint: 'Split where?',
    merge: 'Merge these two',
    protein: 'Protein',
    carbs: 'Carbs',
    fat: 'Fat',
    aiChip: 'AI estimate',
    mealTotal: 'My meal total',
    waiting: (count: number) => `${count} ${count === 1 ? 'item still needs' : 'items still need'} a matching food and will not be logged.`,
    logMeal: (meal: string, count: number, skipped = 0) => `Add to ${meal} (${count} ${count === 1 ? 'item' : 'items'}${skipped ? `, skipping ${skipped}` : ''})`,
    localSummary: (count: number) => `Split on this device into ${count} ${count === 1 ? 'item' : 'items'}. Nutrition uses catalog values only.`,
  } : {
    title: '记一餐',
    subtitle: '说出或打出吃了什么，核对食物和份量后记入。',
    placeholder: '例如：午饭一份牛肉面，加了个卤蛋，喝了半瓶可乐',
    removePhoto: '移除照片',
    takePhoto: '拍照',
    library: '相册',
    analysing: '识别中',
    analyse: '识别',
    hintReady: '提示：手机键盘上的麦克风可以直接语音输入。',
    hintLocal: '也可以用手机键盘听写。',
    photoNeedsAi: '拍照认菜需要先接一个免费的 AI Key。没接也能照常打字或说一说记餐。',
    photoSetup: '去设置 AI（约 1 分钟）',
    setupModel: '设置自定义模型（可选）',
    useCustomModel: '用我的自定义模型识别',
    customDisclosure: '点击此按钮会把当前文字和所选照片发给你配置的服务商。',
    systemSummary: '已用 Android 系统模型识别。营养数值来自食物库。',
    offlineReasons: { unavailable: '这台手机目前没有可用的安卓系统模型。', downloadable: '安卓系统模型还需下载。', downloading: '安卓系统模型正在下载。', busy: '安卓系统模型正忙。', failed: '安卓系统模型这次没能解析这段文字。' },
    enableSystem: '下载安卓记餐模型',
    downloadDisclosure: '安卓系统负责下载模型，记餐文字留在手机上。',
    downloading: '安卓模型下载中，可以继续离线记餐。',
    downloaded: '安卓模型已就绪，点「识别」即可使用。',
    downloadFailed: '安卓模型下载失败，可以继续离线记餐。',
    cameraFail: '无法打开相机。',
    photoProcess: '照片处理失败，请换一张再试。',
    noItems: '没有识别出食物，换个说法或拍清楚一点再试。',
    needInput: '请说出或打出吃了什么。',
    localFallback: '自定义模型未响应，已用离线识别。',
    readFail: '识别失败。',
    catalogPick: (name: string) => `用库里的：${name}`,
    pickClosest: '库里没有完全对上的，点下面选一个最接近的',
    pickAmbiguous: '有几个可能的食物，选你实际吃的那一个。',
    hotPotIngredients: '火锅按你吃的食材记。如果喝了汤或吃了蘸料，可以单独加。',
    hotPotSearch: '查找火锅食材',
    hotPotPlaceholder: '例如：豆腐、小白菜或汤',
    cookedReference: '采用熟食参考，请确认食材和本人份量。',
    uncertainPrawn: '这里听成了 prong。如果你说的是虾，请在下面确认。',
    amountEstimate: '估算份量',
    voiceLanguage: '语音语言',
    voiceReview: '核对转写文字后，点「识别」。重说会替换当前文字。',
    voiceAlternatives: '其他转写结果',
    notFound: '库里没找到。可以搜一搜、自己填热量，或者不记这一项',
    manualOpen: '自己填热量',
    manualLabel: (unit: string) => `你吃的这份的热量（${unit}）`,
    manualOk: '就按这个',
    manualClear: '改回搜索',
    manualSource: '你填写的热量',
    manualUsing: '按你填的热量计入，其他营养素未知。',
    aiEstimate: 'AI 按常见做法估算',
    skip: '不记',
    restore: '恢复',
    split: '拆开',
    splitHint: '从哪里断开？',
    merge: '合并上下两项',
    protein: '蛋白质',
    carbs: '碳水',
    fat: '脂肪',
    aiChip: 'AI 估算',
    mealTotal: '我这一餐合计',
    waiting: (count: number) => `还有 ${count} 项没选对应的食物，不会记入。`,
    logMeal: (meal: string, count: number, skipped = 0) => `记入${meal}（${count} 项${skipped ? `，跳过 ${skipped} 项` : ''}）`,
    localSummary: (count: number) => `本机拆成 ${count} 项，营养只用食物库的数值。`,
  };
  const examples = language === 'en' ? EXAMPLES_EN : EXAMPLES_ZH;
  const [text, setText] = useState(typeof params.text === 'string' ? params.text : '');
  const [photo, setPhoto] = useState<PickedPhoto | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [systemStatus, setSystemStatus] = useState<'downloadable' | 'downloading' | 'downloaded' | 'download-failed'>();
  const [summary, setSummary] = useState('');
  const [offlineReason, setOfflineReason] = useState<SystemStatus>();
  const [rows, setRows] = useState<Row[]>([]);
  const [pickerKey, setPickerKey] = useState('');
  const [manualKey, setManualKey] = useState('');
  const [manualText, setManualText] = useState('');
  const [pickerQuery, setPickerQuery] = useState('');
  const [splittingKey, setSplittingKey] = useState('');
  const [meal, setMeal] = useState<MealType>(suggestedMealSlot());
  const [mealDate, setMealDate] = useState(() => dateKey ?? localDateKey());
  const [sharedWith, setSharedWith] = useState(1);
  const [listening, setListening] = useState(false);
  const [voiceLanguage, setVoiceLanguage] = useState<typeof language>();
  const [speechTexts, setSpeechTexts] = useState<string[]>([]);
  const listeningRef = useRef(false);
  const readingRef = useRef(false);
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
  const mealTerms = (transcript: string) => {
    const normalized = transcript.normalize('NFKC');
    if (normalized.length > 700) return [];
    const fromCustom = customFoods.flatMap((food) => [food.nameZh, food.nameEn, ...food.aliases])
      .filter((term) => term.length >= 2 && normalized.toLowerCase().includes(term.toLowerCase()));
    return [...foods.mealTerms(normalized), ...fromCustom];
  };
  const changeText = (next: string) => {
    setText(next);
    setRows([]);
    setSpeechTexts([]);
  };
  const pickerMatches = pickerKey && pickerQuery.trim() ? searchCatalog(pickerQuery.trim()) : [];

  const applyResult = (result: ReturnType<typeof normalizeMealResult>, targetDate: string, source: 'system' | 'offline' | 'custom') => {
    if (!result.items.length) {
      setError(copy.noItems);
      return;
    }
    setMealDate(targetDate);
    if (result.meal) setMeal(result.meal);
    setSummary(source === 'system' ? copy.systemSummary : source === 'offline' ? copy.localSummary(result.items.length) : (result.summary ?? ''));
    setSplittingKey('');
    setRows(result.items.map((item, index) => makeRow(item, `${index}-${item.nameZh}`, source === 'system')));
  };

  const makeRow = (item: AiMealItem, key: string, servingWhenEstimated = false): Row => {
    const match = matchQuickLogFood(item, searchCatalog, (id) => foods.getById(id, customFoods));
    const pick = match.best;
    return {
      key, item, grams: servingWhenEstimated && item.estimatedAmount && pick ? pick.servingGrams : item.grams,
      choice: pick?.id ?? 'ai', candidates: match.candidates,
      included: true, oilLevel: 'normal', portionShare: 1, amountScope: item.amountScope,
      reference: match.reference, ingredientsNeeded: match.ingredientsNeeded, uncertainTranscript: match.uncertainTranscript, ambiguous: match.ambiguous,
    };
  };
  const nameOf = (row: Row) => language === 'en' ? (row.item.nameEn || row.item.nameZh) : row.item.nameZh;
  // Hand fixes for a wrong split. The new text is matched again but never split again.
  const mergeWithNext = (index: number) => {
    const first = rows[index];
    const second = rows[index + 1];
    const item = first && second ? mealItemFromText(joinItemNames(nameOf(first), nameOf(second))) : undefined;
    if (!item) return;
    setPickerKey('');
    setSplittingKey('');
    setRows((current) => [...current.slice(0, index), makeRow(item, newGroupId()), ...current.slice(index + 2)]);
  };
  const splitRow = (key: string, parts: [string, string]) => {
    const items = parts.map((part) => mealItemFromText(part));
    if (items.some((item) => !item)) return;
    setPickerKey('');
    setSplittingKey('');
    setRows((current) => current.flatMap((row) => row.key === key ? items.map((item) => makeRow(item as AiMealItem, newGroupId())) : [row]));
  };

  const analyse = async (source: 'default' | 'custom') => {
    if (readingRef.current || listeningRef.current) return;
    const transcript = text.trim();
    if (!transcript && !(source === 'custom' && photo)) {
      setError(copy.needInput);
      return;
    }
    if (source === 'custom' && !ready) return;
    readingRef.current = true;
    setBusy(true);
    setError('');
    setOfflineReason(undefined);
    setRows([]);
    setPickerKey('');
    setPickerQuery('');
    const targetDate = dateKey ?? localDateKey();
    const people = sharedPeopleFromText(transcript);
    if (people > 1) setSharedWith(people);
    try {
      if (source === 'default') {
        const model = systemMealModel;
        const draft = await readMealText(transcript, language, model ? (prompt) => model.read(prompt) : undefined, mealTerms);
        applyResult(draft.result, targetDate, draft.source);
        if (draft.source === 'system') setSystemStatus(undefined);
        else {
          if (Platform.OS === 'android') setOfflineReason(draft.status);
          if (draft.status === 'downloadable' || draft.status === 'downloading') setSystemStatus(draft.status);
        }
        return;
      }
      const prompt = mealParsePrompt(transcript, Boolean(photo), language);
      const raw = await askAiJson({ system: mealParseSystem(language), user: prompt, imageBase64: photo?.base64, language });
      const result = normalizeMealResult(raw);
      if (!result.items.length && transcript && !photo) {
        applyResult(parseMealLocally(transcript, language, mealTerms(transcript)), targetDate, 'offline');
      } else {
        applyResult(result, targetDate, 'custom');
      }
    } catch (problem) {
      if (source === 'custom' && transcript && !photo) {
        applyResult(parseMealLocally(transcript, language, mealTerms(transcript)), targetDate, 'offline');
        setError(copy.localFallback);
        return;
      }
      setError(localizeCaught(problem, language, t, copy.readFail, copy.photoProcess));
    } finally {
      readingRef.current = false;
      setBusy(false);
    }
  };

  const downloadSystemModel = async () => {
    if (!systemMealModel || systemStatus !== 'downloadable') return;
    setSystemStatus('downloading');
    try {
      const status = await systemMealModel.download();
      setSystemStatus(status === 'available' ? 'downloaded' : status === 'downloading' ? 'downloading' : 'download-failed');
    } catch {
      setSystemStatus('download-failed');
    }
  };

  const update = (key: string, patch: Partial<Row>) => setRows((current) => current.map((row) => row.key === key ? { ...row, ...patch } : row));
  const prepared = rows.map((row) => {
    const chosen = row.candidates.find((food) => food.id === row.choice);
    const manual = !chosen && row.item.placeholder && !row.ingredientsNeeded && row.manualKcal ? row.manualKcal : undefined;
    const pickFirst = !chosen && Boolean(row.item.placeholder) && !manual;
    const draft = chosen || pickFirst ? undefined : manual ? draftFromManualEnergy(row.item, row.grams, manual) : draftFromAiItem(row.item, row.grams);
    const food = chosen ?? (draft ? { ...draft, id: row.key, source: manual ? manualEnergySource(copy.manualSource) : aiSource() } : undefined);
    const oilLevel = food && foodSupportsOilLevel(food) && chosen ? row.oilLevel : undefined;
    const share = row.amountScope === 'whole' ? row.portionShare : 1;
    const portion = food ? quickLogPortion(food, row.grams, share, sharedWith, oilLevel) : undefined;
    const intake = food && portion ? entryIntake(food, { ...portion, id: row.key, meal, recordedAt: '' }) : undefined;
    return { row, chosen, pickFirst, manual: Boolean(manual), draft, food, portion, intake };
  });
  const included = prepared.filter(({ row, portion }) => row.included && portion);
  const waiting = prepared.filter(({ row, pickFirst }) => row.included && pickFirst && !row.ingredientsNeeded).length;
  const needsShare = included.some(({ row }) => row.amountScope === 'whole' && !row.wholeConfirmed);
  const mealsLogged = [...new Set(included.map(({ row }) => row.item.meal ?? meal))];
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
    // One group per meal, so a sentence naming lunch and dinner becomes two meals in the diary.
    const groups = new Map<MealType, string>();
    for (const { row, draft, food, portion } of included) {
      if (!food || !portion) continue;
      const foodId = draft ? createCustomFood(draft, food.source).id : food.id;
      const entryMeal = row.item.meal ?? meal;
      if (!groups.has(entryMeal)) groups.set(entryMeal, newGroupId());
      addEntry({ ...portion, foodId, meal: entryMeal, mealGroupId: groups.get(entryMeal), dateKey: mealDate });
    }
    router.replace(dateKey || mealDate !== localDateKey() ? { pathname: '/(tabs)/log', params: { dateKey: mealDate } } : '/(tabs)');
  };

  return <Screen>
    <View>
      <Title style={styles.title}>{copy.title}</Title>
      <Text style={styles.subtitle}>{copy.subtitle}</Text>
    </View>

    <Card style={styles.gap}>
      <TextInput
        value={text}
        onChangeText={changeText}
        editable={!busy && !listening}
        placeholder={copy.placeholder}
        placeholderTextColor={colors.inkMuted}
        multiline
        style={[styles.input, en && styles.inputEn]}
      />
      {speechTexts.length && !rows.length ? <Text style={styles.hint}>{copy.voiceReview}</Text> : null}
      {speechTexts.length > 1 && !rows.length ? <View style={styles.examples}>
        <Text style={styles.hint}>{copy.voiceAlternatives}</Text>
        {speechTexts.map((transcript) => <Chip key={transcript} label={transcript.split('\n').at(-1) ?? transcript} active={text === transcript} onPress={busy ? undefined : () => setText(transcript)} />)}
      </View> : null}
      {photo ? <View style={styles.photoRow}>
        <Image source={{ uri: photo.uri }} style={styles.photo} resizeMode="cover" />
        <Pressable onPress={() => setPhoto(null)} disabled={busy}><Text style={styles.link}>{copy.removePhoto}</Text></Pressable>
      </View> : null}
      <View style={styles.actions}>
        <Pressable accessibilityRole="button" onPress={() => { void listen(); }} disabled={listening || busy} style={[styles.iconButton, en && styles.iconButtonEn]}><Icon name="sparkle" color={en ? english.brand : colors.brand} size={20} /><Text style={[styles.iconText, en && styles.iconTextEn]}>{t('voiceListen')}</Text></Pressable>
        {ready ? <Pressable onPress={() => { void takePhoto('camera'); }} disabled={busy || listening} style={[styles.iconButton, en && styles.iconButtonEn]}><Icon name="camera" color={en ? english.brand : colors.brand} size={20} /><Text style={[styles.iconText, en && styles.iconTextEn]}>{copy.takePhoto}</Text></Pressable> : null}
        {ready ? <Pressable onPress={() => { void takePhoto('library'); }} disabled={busy || listening} style={[styles.iconButton, en && styles.iconButtonEn]}><Icon name="book" color={en ? english.brand : colors.brand} size={20} /><Text style={[styles.iconText, en && styles.iconTextEn]}>{copy.library}</Text></Pressable> : null}
        <Pressable accessibilityRole="button" onPress={() => { void analyse('default'); }} disabled={busy || listening || (!text.trim() && Boolean(photo))} style={[styles.go, en && styles.goEn, busy && styles.disabled]}>
          {busy ? <ActivityIndicator color={colors.white} /> : <Icon name="sparkle" color={colors.white} size={18} />}
          <Text style={styles.goText}>{busy ? copy.analysing : copy.analyse}</Text>
        </Pressable>
      </View>
      {/* Examples sit below the buttons, so picking one does not move the recognise button. */}
      {!text && !rows.length ? <View style={styles.examples}>{examples.map((example) => <Chip key={example} label={example} onPress={() => changeText(example)} />)}</View> : null}
      <View style={styles.voiceLanguages}>
        <Text style={styles.hint}>{copy.voiceLanguage}</Text>
        <Chip label={t('chinese')} active={(voiceLanguage ?? language) === 'zh'} onPress={() => setVoiceLanguage('zh')} />
        <Chip label="English (AU)" active={(voiceLanguage ?? language) === 'en'} onPress={() => setVoiceLanguage('en')} />
      </View>
      <Text style={styles.hint}>{t('voicePrivacy')}</Text>
      <Text style={styles.hint}>{ready ? copy.hintReady : copy.hintLocal}</Text>
      {!ready && params.mode === 'photo' ? <>
        <Notice>{copy.photoNeedsAi}</Notice>
        <SecondaryButton label={copy.photoSetup} onPress={() => router.push('/ai-settings')} />
      </> : null}
      {systemStatus === 'downloadable' ? <>
        <Text style={styles.hint}>{copy.downloadDisclosure}</Text>
        <SecondaryButton label={copy.enableSystem} onPress={() => { void downloadSystemModel(); }} disabled={busy || listening} />
      </> : systemStatus ? <Text style={styles.hint}>{systemStatus === 'downloaded' ? copy.downloaded : systemStatus === 'downloading' ? copy.downloading : copy.downloadFailed}</Text> : null}
      {ready ? <>
        <Text style={styles.hint}>{copy.customDisclosure}</Text>
        <SecondaryButton label={copy.useCustomModel} onPress={() => { void analyse('custom'); }} disabled={busy || listening || (!text.trim() && !photo)} />
      </> : <SecondaryButton label={copy.setupModel} onPress={() => router.push('/ai-settings')} />}
    </Card>

    {error ? <Notice tone="error">{error}</Notice> : null}

    {rows.length ? <>
      {summary ? <Text style={styles.summary}>{summary}</Text> : null}
      {offlineReason ? <Text style={styles.hint}>{copy.offlineReasons[offlineReason]}</Text> : null}
      <Text style={styles.hint}>{t('targetDateMeal', { date: mealDate === localDateKey() ? t('today') : targetDateLabel, meal: t(meal) })}</Text>
      <View style={styles.examples}>{MEALS.map((item) => <Chip key={item} label={t(item)} active={meal === item} onPress={() => setMeal(item)} />)}</View>
      <View style={styles.gramRow}>
        <Text style={styles.hint}>{t('sharePeople')}</Text>
        <Pressable accessibilityRole="button" accessibilityLabel={`${t('sharePeople')} −1`} onPress={() => setSharedWith((value) => Math.max(1, value - 1))} style={styles.step}><Icon name="minus" color={colors.brand} size={16} /></Pressable>
        <Text style={styles.rowTitle}>{sharedWith}</Text>
        <Pressable accessibilityRole="button" accessibilityLabel={`${t('sharePeople')} +1`} onPress={() => setSharedWith((value) => Math.min(12, value + 1))} style={styles.step}><Icon name="plus" color={colors.brand} size={16} /></Pressable>
      </View>
      {prepared.map(({ row, chosen, pickFirst, manual, intake }, index) => {
        const unit = chosen ? servingMassUnit(chosen) : row.item.liquid ? 'ml' : 'g';
        const showSplit = sharedWith > 1 || row.amountScope === 'whole';
        const splitChoices = [...new Set([1 / Math.max(2, sharedWith), 0.5, 0.25, row.portionShare])].filter((share) => share < 1);
        const rowName = nameOf(row);
        const splits = row.ingredientsNeeded ? [] : splitItemChoices(rowName);
        const next = prepared[index + 1]?.row;
        const canMerge = Boolean(next) && !row.ingredientsNeeded && !next?.ingredientsNeeded;
        const candidateLabels = row.candidates.map((food) => displayFoodName(food, language));
        return <Animated.View key={row.key} {...rowMotion}><Card style={[styles.rowCard, !row.included && styles.excluded]}>
          <View style={styles.rowHead}>
            <View style={styles.flex}>
              <Text style={styles.rowTitle}>{rowName}</Text>
              {row.item.meal && row.item.meal !== meal ? <Text style={styles.hint}>{t(row.item.meal)}</Text> : null}
              <Text style={styles.hint}>{chosen ? copy.catalogPick(displayFoodName(chosen, language))
                : row.ingredientsNeeded ? copy.hotPotIngredients
                  : row.uncertainTranscript ? copy.uncertainPrawn
                  : pickFirst ? (row.ambiguous ? copy.pickAmbiguous : row.candidates.length ? copy.pickClosest : copy.notFound) : manual ? copy.manualSource : copy.aiEstimate}</Text>
              {chosen && row.reference ? <Text style={styles.hint}>{copy.cookedReference}</Text> : null}
            </View>
            {chosen ? <SourceBadge confidence={chosen.source.confidence} dataset={chosen.source.dataset} /> : pickFirst ? null : <SourceBadge confidence="estimate" dataset={manual ? 'user-entry' : 'ai-estimate'} />}
            {splits.length ? <Pressable accessibilityRole="button" onPress={() => setSplittingKey(splittingKey === row.key ? '' : row.key)} hitSlop={8}><Text style={styles.link}>{copy.split}</Text></Pressable> : null}
            {row.ingredientsNeeded ? null : <Pressable onPress={() => update(row.key, { included: !row.included })} hitSlop={8}><Text style={[styles.link, !row.included && styles.muted]}>{row.included ? copy.skip : copy.restore}</Text></Pressable>}
          </View>
          {splittingKey === row.key ? <View style={styles.examples}>
            <Text style={styles.hint}>{copy.splitHint}</Text>
            {splits.map((parts) => <Chip key={parts.join('|')} label={`${parts[0]} | ${parts[1]}`} onPress={() => splitRow(row.key, parts)} />)}
            <Chip label={t('cancel')} onPress={() => setSplittingKey('')} />
          </View> : null}
          {row.ingredientsNeeded && pickFirst ? null : <>
          <Text style={styles.hint}>{amountLabel(row.amountScope)}{row.item.estimatedAmount ? ` · ${copy.amountEstimate}` : ''}</Text>
          <View style={styles.gramRow}>
            <Pressable accessibilityRole="button" accessibilityLabel={`${amountLabel(row.amountScope)} −`} onPress={() => update(row.key, { grams: Math.max(1, Math.min(row.grams - 1, Math.round(row.grams * 0.8))) })} style={styles.step}><Icon name="minus" color={colors.brand} size={16} /></Pressable>
            <TextInput
              value={String(row.grams)}
              accessibilityLabel={amountLabel(row.amountScope)}
              onChangeText={(value) => { const parsed = Number(value); if (Number.isFinite(parsed) && parsed >= 1 && parsed <= 3000) update(row.key, { grams: Math.round(parsed) }); }}
              keyboardType="number-pad"
              style={styles.gramInput}
            />
            <Text style={styles.unit}>{unit}</Text>
            <Pressable accessibilityRole="button" accessibilityLabel={`${amountLabel(row.amountScope)} +`} onPress={() => update(row.key, { grams: Math.min(3000, Math.max(row.grams + 1, Math.round(row.grams * 1.25))) })} style={styles.step}><Icon name="plus" color={colors.brand} size={16} /></Pressable>
            <View style={styles.flex} />
            <Text style={styles.energy}>{intake ? formatEnergy(intake.energyKcal, profile.energyUnit, 0, language) : '—'}</Text>
          </View>
          </>}
          {intake ? <Text style={styles.hint}>{[[copy.protein, intake.proteinG], [copy.carbs, intake.carbsG], [copy.fat, intake.fatG]].map(([label, value]) => `${label} ${typeof value === 'number' ? `${formatNumber(value, 1, language)}g` : '—'}`).join(' · ')}{row.item.note ? ` · ${row.item.note}` : ''}</Text> : null}
          {pickFirst ? null : <Text style={styles.hint}>{t('sourceLine')} · {chosen ? localizedShortSource(chosen, language) : manual ? copy.manualSource : copy.aiEstimate}</Text>}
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
            {row.candidates.map((food, index) => {
              const name = candidateLabels[index];
              const duplicate = candidateLabels.some((other, otherIndex) => otherIndex !== index && other === name);
              const label = duplicate ? `${name} · ${language === 'zh' && food.nameEn !== name ? food.nameEn : localizedShortSource(food, language)}` : name;
              return <Chip key={food.id} label={label} active={row.choice === food.id} onPress={() => update(row.key, { choice: food.id, included: true })} />;
            })}
          </View> : null}
          {pickFirst || row.reference ? <SecondaryButton label={row.ingredientsNeeded ? copy.hotPotSearch : t('searchFoodPlaceholder')} onPress={() => { setPickerKey(row.key); setPickerQuery(row.ingredientsNeeded ? '' : rowName); }} /> : null}
          {pickFirst && !row.ingredientsNeeded ? (manualKey === row.key ? <View style={styles.examples}>
            <Text style={styles.hint}>{copy.manualLabel(profile.energyUnit === 'kj' ? 'kJ' : 'kcal')}</Text>
            <TextInput value={manualText} onChangeText={setManualText} keyboardType="decimal-pad" accessibilityLabel={copy.manualOpen} style={styles.gramInput} />
            <Chip label={copy.manualOk} onPress={() => {
              const value = Number(manualText.replace(',', '.'));
              if (!Number.isFinite(value) || value <= 0 || value > 20000) return;
              update(row.key, { manualKcal: profile.energyUnit === 'kj' ? value / KJ_PER_KCAL : value, included: true });
              setManualKey('');
            }} />
            <Chip label={t('cancel')} onPress={() => setManualKey('')} />
          </View> : <SecondaryButton label={copy.manualOpen} onPress={() => { setManualKey(row.key); setManualText(''); setPickerKey(''); }} />) : null}
          {row.manualKcal && !chosen ? <>
            <Text style={styles.hint}>{copy.manualUsing}</Text>
            <Pressable onPress={() => update(row.key, { manualKcal: undefined })} hitSlop={8}><Text style={styles.link}>{copy.manualClear}</Text></Pressable>
          </> : null}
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
        </Card>
        {canMerge ? <Pressable accessibilityRole="button" accessibilityLabel={copy.merge} onPress={() => mergeWithNext(index)} hitSlop={6} style={[styles.merge, en && styles.mergeEn]}>
          <Text style={styles.mergeText}>↕ {copy.merge}</Text>
        </Pressable> : null}
        </Animated.View>;
      })}
      <Card style={styles.totalCard}>
        <Text style={styles.totalLabel}>{copy.mealTotal}</Text>
        <Text style={styles.total}>{formatEnergy(totalKcal, profile.energyUnit, 0, language)} · {copy.protein} {formatNumber(totalProtein, 0, language)}g</Text>
      </Card>
      {waiting ? <Notice>{copy.waiting(waiting)}</Notice> : null}
      <PrimaryButton label={copy.logMeal(mealsLogged.length > 1 ? mealsLogged.map((item) => t(item)).join(language === 'en' ? ' & ' : '、') : t(mealsLogged[0] ?? meal), included.length, waiting)} onPress={save} disabled={!included.length || needsShare} />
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

const styles = chromeStyles(StyleSheet.create({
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
  merge: { alignSelf: 'center', paddingHorizontal: 14, paddingVertical: 6, marginVertical: -4, borderRadius: radii.pill, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface },
  mergeText: { color: colors.brand, fontSize: 12, fontWeight: '800' },
  inputEn: { backgroundColor: english.background, borderWidth: 1, borderColor: english.line },
  iconButtonEn: { backgroundColor: english.background, borderWidth: 1, borderColor: english.line, borderRadius: 12 },
  iconTextEn: { color: english.ink, fontWeight: '600' },
  goEn: { backgroundColor: english.brand, borderRadius: 12 },
  mergeEn: { borderRadius: 10, borderColor: english.line },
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
}));
