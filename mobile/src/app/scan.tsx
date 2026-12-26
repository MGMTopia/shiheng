import { CameraView, useCameraPermissions } from 'expo-camera';
import * as Linking from 'expo-linking';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { appAlert } from '@/components/app-alert';
import { Icon } from '@/components/icons';
import { Card, Notice, PrimaryButton, Screen, SecondaryButton, Title } from '@/components/ui';
import { FoodRow } from '@/components/food-row';
import { BarcodeView } from '@/components/viz';
import { cancelScan, deliverScan } from '@/services/scan-bridge';
import { colors, radii, spacing } from '@/constants/theme';
import { useFoodRepository } from '@/data/food-repository-context';
import { digitsOnly, validGtin } from '@/domain/gtin';
import { openFoodFactsProductUrl, supermarketSearchLinks } from '@/domain/external-links';
import { sanitizePackagedNutrients } from '@/domain/nutrient-quality';
import { useI18n } from '@/i18n/use-i18n';
import { aiConfigured, saveAiSettings, useAiSettings } from '@/services/ai-settings';
import { lookupBarcodeOnline } from '@/services/online-lookup';
import { usePersonalFoods } from '@/store/nutrition-store';
import { chromeStyles } from '@/components/chrome';

type Phase =
  | { kind: 'scanning' }
  | { kind: 'online'; code: string }
  | { kind: 'miss'; code: string; reason: string };

export default function ScanScreen() {
  const { dateKey, pick } = useLocalSearchParams<{ dateKey?: string; pick?: string }>();
  const picking = pick === '1';
  const { customFoods, createCustomFood } = usePersonalFoods();
  const foods = useFoodRepository();
  const settings = useAiSettings();
  const { t, language } = useI18n();
  const [permission, requestPermission] = useCameraPermissions();
  const [manual, setManual] = useState('');
  const [message, setMessage] = useState('');
  const [torch, setTorch] = useState(false);
  const [phase, setPhase] = useState<Phase>({ kind: 'scanning' });
  const locked = useRef(false);
  const date = Array.isArray(dateKey) ? dateKey[0] : dateKey;

  const open = (id: string) => router.replace({ pathname: '/food/[id]', params: { id, ...(date ? { dateKey: date } : {}) } });

  useEffect(() => () => { if (picking) cancelScan(); }, [picking]);

  const lookupOnline = async (code: string) => {
    setPhase({ kind: 'online', code });
    const result = await lookupBarcodeOnline(code, language);
    if (result.status === 'found') {
      const assessed = sanitizePackagedNutrients(result.draft.nutrientsPer100g);
      if (assessed.reject) {
        setPhase({ kind: 'miss', code, reason: t('scanMissNoNutrition', { name: result.draft.nameEn || result.draft.nameZh }) });
        return;
      }
      const food = createCustomFood({ ...result.draft, nutrientsPer100g: assessed.nutrients }, {
        type: 'label', label: 'Open Food Facts community product data (saved on this device after lookup)', region: 'AU',
        confidence: 'estimate', updatedAt: new Date().toISOString().slice(0, 10), dataset: 'open-food-facts',
      });
      open(food.id);
      return;
    }
    setPhase({
      kind: 'miss', code,
      reason: result.status === 'no-nutrition' ? t('scanMissNoNutrition', { name: result.name ?? (t('scanMissTitle')) })
        : result.status === 'error' ? result.message
        : t('scanMissNone'),
    });
  };

  const lookup = async (raw: string) => {
    const code = digitsOnly(raw);
    if (code.length < 8) {
      setMessage(t('scanNeedDigits'));
      locked.current = false;
      return;
    }
    setMessage('');
    if (picking) {
      deliverScan(code);
      router.back();
      return;
    }
    const hit = foods.getByBarcode(code, customFoods);
    if (hit) {
      open(hit.id);
      return;
    }
    if (!settings.onlineBarcodeLookup) {
      appAlert(t('scanAskOnlineTitle'), t('scanAskOnlineBody'), [
        { text: t('scanAskNever'), style: 'cancel', onPress: () => setPhase({ kind: 'miss', code, reason: t('scanMissLocalOff') }) },
        { text: t('scanAskAlways'), onPress: () => {
          void saveAiSettings({ ...settings, onlineBarcodeLookup: true }).then(() => lookupOnline(code));
        } },
        // A single lookup is the main choice; turning lookups on for good is the secondary one.
        { text: t('scanAskOnce'), onPress: () => { void lookupOnline(code); } },
      ]);
      return;
    }
    await lookupOnline(code);
  };

  const onBarcodeScanned = ({ data }: { data: string }) => {
    if (locked.current || phase.kind !== 'scanning') return;
    locked.current = true;
    void lookup(data);
  };

  const rescan = () => {
    locked.current = false;
    setPhase({ kind: 'scanning' });
  };

  const scannedFoods = customFoods.filter((food) => food.barcode).slice(-5).reverse();
  const showCamera = Platform.OS !== 'web' && permission?.granted && phase.kind === 'scanning';
  const aiReady = aiConfigured(settings);

  return <Screen>
    <View><Title style={styles.title}>{picking ? t('scanPickTitle') : t('scanTitle')}</Title><Text style={styles.subtitle}>{picking ? t('scanPickSubtitle') : t('scanSubtitle')}</Text></View>

    {phase.kind === 'online' ? <Card style={styles.center}>
      <ActivityIndicator color={colors.brand} />
      <Text style={styles.body}>{t('scanOnlineWait', { code: phase.code })}</Text>
    </Card> : null}

    {phase.kind === 'miss' ? <Card style={styles.gap}>
      <Text style={styles.missTitle}>{t('scanMissTitle')}</Text>
      <Text style={styles.hint}>{phase.reason} {phase.code}{validGtin(phase.code) ? '' : t('scanChecksum')}</Text>
      {aiReady
        ? <PrimaryButton label={t('scanPhotoAi')} onPress={() => router.replace({ pathname: '/custom-food', params: { barcode: phase.code, photo: '1' } })} />
        : <Notice tone="warn">{t('scanNeedAi')}</Notice>}
      <SecondaryButton label={t('scanManual')} onPress={() => router.replace({ pathname: '/custom-food', params: { barcode: phase.code } })} />
      {supermarketSearchLinks(phase.code).map((item) => (
        <SecondaryButton key={item.id} label={t('scanSearchStore', { store: item.label })} onPress={() => { void Linking.openURL(item.url); }} />
      ))}
      <SecondaryButton label={t('scanOpenOff')} onPress={() => { void Linking.openURL(openFoodFactsProductUrl(phase.code)); }} />
      {!aiReady ? <SecondaryButton label={t('scanSetupAi')} onPress={() => router.push('/ai-settings')} /> : null}
      <Pressable onPress={rescan} style={styles.rescan}><Text style={styles.link}>{t('scanNext')}</Text></Pressable>
    </Card> : null}

    {phase.kind === 'scanning' && Platform.OS !== 'web' && !permission?.granted ? (
      <Card>
        <Text style={styles.body}>{t('scanNeedCamera')}</Text>
        <PrimaryButton label={permission?.canAskAgain === false ? t('scanCameraSettings') : t('scanAllowCamera')} onPress={() => { void requestPermission(); }} />
      </Card>
    ) : null}
    {showCamera ? (
      <View style={styles.cameraWrap}>
        <CameraView
          style={styles.camera}
          facing="back"
          enableTorch={torch}
          barcodeScannerSettings={{ barcodeTypes: ['ean13', 'ean8', 'upc_a', 'upc_e', 'itf14', 'code128'] }}
          onBarcodeScanned={onBarcodeScanned}
        />
        <View pointerEvents="none" style={styles.frame} />
        <Pressable onPress={() => setTorch((value) => !value)} style={[styles.torch, torch && styles.torchOn]}>
          <Icon name="flash" color={torch ? colors.ink : colors.white} size={18} filled={torch} />
        </Pressable>
      </View>
    ) : null}

    {phase.kind === 'scanning' ? <Card>
      <Text style={styles.label}>{t('scanManualLabel')}</Text>
      <View style={styles.manualRow}>
        <TextInput
          value={manual}
          onChangeText={setManual}
          placeholder="9300652010794"
          placeholderTextColor={colors.inkMuted}
          keyboardType="number-pad"
          style={styles.input}
          autoCapitalize="none"
          onSubmitEditing={() => { void lookup(manual); }}
        />
        <Pressable onPress={() => { void lookup(manual); }} style={styles.lookup}><Text style={styles.lookupText}>{t('scanLookup')}</Text></Pressable>
      </View>
      {message ? <Text style={styles.message}>{message}</Text> : null}
      <Text style={styles.hint}>{settings.onlineBarcodeLookup ? t('scanOnlineOn') : t('scanOnlineOff')}</Text>
    </Card> : null}

    {phase.kind === 'scanning' && !picking && scannedFoods.length ? <View style={styles.gap}>
      <Text style={styles.label}>{t('scanRecent')}</Text>
      <Card style={styles.list}>{scannedFoods.map((food) => <View key={food.id}>
        <FoodRow food={food} dense onPress={open} />
        {food.barcode ? <View style={styles.code}><BarcodeView code={food.barcode} height={28} /></View> : null}
      </View>)}</Card>
    </View> : null}
  </Screen>;
}

const styles = chromeStyles(StyleSheet.create({
  title: { color: colors.ink, fontSize: 28, fontWeight: '800', letterSpacing: -0.7 },
  subtitle: { color: colors.inkMuted, fontSize: 13, marginTop: 5, lineHeight: 19 },
  body: { color: colors.ink, fontSize: 14, lineHeight: 22, marginBottom: spacing.md },
  gap: { gap: spacing.md },
  center: { alignItems: 'center', gap: spacing.md },
  missTitle: { color: colors.ink, fontSize: 20, fontWeight: '800' },
  cameraWrap: { height: 320, borderRadius: radii.md, overflow: 'hidden', backgroundColor: colors.ink },
  camera: { flex: 1 },
  frame: { position: 'absolute', left: '12%', right: '12%', top: '32%', bottom: '32%', borderWidth: 2, borderColor: 'rgba(255,255,255,0.85)', borderRadius: 14 },
  torch: { position: 'absolute', right: 14, bottom: 14, width: 42, height: 42, borderRadius: 21, backgroundColor: 'rgba(0,0,0,0.45)', alignItems: 'center', justifyContent: 'center' },
  torchOn: { backgroundColor: colors.amberSoft },
  label: { color: colors.ink, fontSize: 13, fontWeight: '700', marginBottom: spacing.sm },
  manualRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  input: { flex: 1, minHeight: 44, borderWidth: 1, borderColor: colors.border, borderRadius: radii.sm, paddingHorizontal: spacing.md, color: colors.ink, backgroundColor: colors.surfaceMuted },
  lookup: { minHeight: 44, paddingHorizontal: spacing.lg, alignItems: 'center', justifyContent: 'center', borderRadius: radii.sm, backgroundColor: colors.brand },
  lookupText: { color: colors.white, fontSize: 15, fontWeight: '800' },
  message: { color: colors.red, fontSize: 12, marginTop: spacing.sm },
  hint: { color: colors.inkMuted, fontSize: 12, lineHeight: 18, marginTop: spacing.sm },
  link: { color: colors.brand, fontSize: 14, fontWeight: '800' },
  rescan: { alignItems: 'center', paddingVertical: spacing.sm },
  list: { paddingVertical: 0 },
  code: { paddingBottom: spacing.sm },
}));
