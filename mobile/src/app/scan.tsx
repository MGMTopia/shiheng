import { CameraView, useCameraPermissions } from 'expo-camera';
import * as Linking from 'expo-linking';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { Icon } from '@/components/icons';
import { Card, Notice, PrimaryButton, Screen, SecondaryButton } from '@/components/ui';
import { FoodRow } from '@/components/food-row';
import { BarcodeView } from '@/components/viz';
import { cancelScan, deliverScan } from '@/services/scan-bridge';
import { colors, radii, spacing } from '@/constants/theme';
import { useFoodRepository } from '@/data/food-repository-context';
import { digitsOnly, validGtin } from '@/domain/gtin';
import { openFoodFactsProductUrl, supermarketSearchLinks } from '@/domain/external-links';
import { aiConfigured, useAiSettings } from '@/services/ai-settings';
import { lookupBarcodeOnline } from '@/services/online-lookup';
import { usePersonalFoods } from '@/store/nutrition-store';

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
  const [permission, requestPermission] = useCameraPermissions();
  const [manual, setManual] = useState('');
  const [message, setMessage] = useState('');
  const [torch, setTorch] = useState(false);
  const [phase, setPhase] = useState<Phase>({ kind: 'scanning' });
  const locked = useRef(false);
  const date = Array.isArray(dateKey) ? dateKey[0] : dateKey;

  const open = (id: string) => router.replace({ pathname: '/food/[id]', params: { id, ...(date ? { dateKey: date } : {}) } });

  useEffect(() => () => { if (picking) cancelScan(); }, [picking]);

  const lookup = async (raw: string) => {
    const code = digitsOnly(raw);
    if (code.length < 8) {
      setMessage('请输入至少 8 位数字条码。');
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
      setPhase({ kind: 'miss', code, reason: '本机库里没有这件商品（联网查询已关闭）。' });
      return;
    }
    setPhase({ kind: 'online', code });
    const result = await lookupBarcodeOnline(code);
    if (result.status === 'found') {
      const food = createCustomFood(result.draft, {
        type: 'label', label: 'Open Food Facts 社区商品数据（联网查到后存在本机）', region: 'AU',
        confidence: 'estimate', updatedAt: new Date().toISOString().slice(0, 10), dataset: 'open-food-facts',
      });
      open(food.id);
      return;
    }
    setPhase({
      kind: 'miss', code,
      reason: result.status === 'no-nutrition' ? `公共商品库有「${result.name ?? '这件商品'}」，但没有营养数据。`
        : result.status === 'error' ? result.message
        : '本机和公共商品库都没有这件商品。',
    });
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
    <View><Text style={styles.title}>{picking ? '扫条码' : '扫一扫'}</Text><Text style={styles.subtitle}>{picking ? '对准包装条码，读到后自动填回。' : '本机 → 公共商品库 → 拍营养表建档。存过一次，下次秒中。'}</Text></View>

    {phase.kind === 'online' ? <Card style={styles.center}>
      <ActivityIndicator color={colors.brand} />
      <Text style={styles.body}>本机没有 {phase.code}，正在联网查询…</Text>
    </Card> : null}

    {phase.kind === 'miss' ? <Card style={styles.gap}>
      <Text style={styles.missTitle}>没找到这件商品</Text>
      <Text style={styles.hint}>{phase.reason} 条码 {phase.code}{validGtin(phase.code) ? '' : '（校验位不对，可能扫错了）'}</Text>
      {aiReady
        ? <PrimaryButton label="拍营养成分表，AI 自动建档" onPress={() => router.replace({ pathname: '/custom-food', params: { barcode: phase.code, photo: '1' } })} />
        : <Notice tone="warn">设置免费 AI Key 后，可以拍营养表自动建档，不用手抄。</Notice>}
      <SecondaryButton label="手动填写营养表" onPress={() => router.replace({ pathname: '/custom-food', params: { barcode: phase.code } })} />
      {supermarketSearchLinks(phase.code).map((item) => (
        <SecondaryButton key={item.id} label={`在 ${item.label} 搜这个条码`} onPress={() => { void Linking.openURL(item.url); }} />
      ))}
      <SecondaryButton label="在 Open Food Facts 查看" onPress={() => { void Linking.openURL(openFoodFactsProductUrl(phase.code)); }} />
      {!aiReady ? <SecondaryButton label="设置 AI 助手" onPress={() => router.push('/ai-settings')} /> : null}
      <Pressable onPress={rescan} style={styles.rescan}><Text style={styles.link}>扫下一件</Text></Pressable>
    </Card> : null}

    {phase.kind === 'scanning' && Platform.OS !== 'web' && !permission?.granted ? (
      <Card>
        <Text style={styles.body}>扫描需要相机权限，只用于读取包装条码。</Text>
        <PrimaryButton label={permission?.canAskAgain === false ? '请在系统设置中打开相机' : '允许使用相机'} onPress={() => { void requestPermission(); }} />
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
      <Text style={styles.label}>扫不出来？手动输入条码</Text>
      <View style={styles.manualRow}>
        <TextInput
          value={manual}
          onChangeText={setManual}
          placeholder="例如 9300652010794"
          placeholderTextColor={colors.inkMuted}
          keyboardType="number-pad"
          style={styles.input}
          autoCapitalize="none"
          onSubmitEditing={() => { void lookup(manual); }}
        />
        <Pressable onPress={() => { void lookup(manual); }} style={styles.lookup}><Text style={styles.lookupText}>查找</Text></Pressable>
      </View>
      {message ? <Text style={styles.message}>{message}</Text> : null}
      <Text style={styles.hint}>{settings.onlineBarcodeLookup ? '联网查询已开启：只发送条码数字。' : '联网查询已关闭，可在「我的 → AI 助手与联网查询」打开。'}</Text>
    </Card> : null}

    {phase.kind === 'scanning' && !picking && scannedFoods.length ? <View style={styles.gap}>
      <Text style={styles.label}>扫过的商品</Text>
      <Card style={styles.list}>{scannedFoods.map((food) => <View key={food.id}>
        <FoodRow food={food} dense onPress={open} />
        {food.barcode ? <View style={styles.code}><BarcodeView code={food.barcode} height={28} /></View> : null}
      </View>)}</Card>
    </View> : null}
  </Screen>;
}

const styles = StyleSheet.create({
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
});
