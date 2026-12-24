import { type ComponentType, type PropsWithChildren, type ReactNode, useState } from 'react';
import { Pressable, StyleSheet, Text, useWindowDimensions, View, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Circle, G, Rect, type CircleProps, type GProps, type RectProps, type SvgProps } from 'react-native-svg';
import Animated from 'react-native-reanimated';
import { Icon, type IconName } from '@/components/icons';
import { revealMotion } from '@/components/motion';
import { colors, english, nutrientColors, overview, radii, sourceColors, spacing } from '@/constants/theme';
import { useProfile } from '@/store/nutrition-store';
import { formatNumber } from '@/domain/nutrition';
import { useI18n } from '@/i18n/use-i18n';
import type { SourceKind } from '@/domain/source-kind';
import type { Nutrients } from '@/types/nutrition';

const SvgView = Svg as unknown as ComponentType<SvgProps>;
const SvgCircle = Circle as unknown as ComponentType<CircleProps>;
const SvgRect = Rect as unknown as ComponentType<RectProps>;
const SvgG = G as unknown as ComponentType<GProps>;

/** Ring showing a share of a target. Over 100% wraps in red. */
export function Donut({ value, target, size = 96, stroke = 10, color = nutrientColors.energy, track = colors.surfaceMuted, children }: PropsWithChildren<{
  value: number; target: number; size?: number; stroke?: number; color?: string; track?: string;
}>) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const share = target > 0 ? value / target : 0;
  const main = Math.min(1, Math.max(0, share));
  const over = Math.min(1, Math.max(0, share - 1));
  return <View style={{ width: size, height: size }}>
    <SvgView width={size} height={size} style={styles.rotate}>
      <SvgG>
        <SvgCircle cx={size / 2} cy={size / 2} r={r} stroke={track} strokeWidth={stroke} fill="none" />
        <SvgCircle cx={size / 2} cy={size / 2} r={r} stroke={color} strokeWidth={stroke} fill="none" strokeLinecap="round" strokeDasharray={`${c * main} ${c}`} />
        {over > 0 ? <SvgCircle cx={size / 2} cy={size / 2} r={r} stroke={nutrientColors.sodium} strokeWidth={stroke} fill="none" strokeLinecap="round" strokeDasharray={`${c * over} ${c}`} /> : null}
      </SvgG>
    </SvgView>
    <View style={[StyleSheet.absoluteFill, styles.center]}>{children}</View>
  </View>;
}

/** Protein / carbs / fat as shares of energy. Thin in lists, labelled on detail pages. */
export function MacroBar({ nutrients, height = 6, labelled = false, style }: { nutrients: Pick<Nutrients, 'proteinG' | 'carbsG' | 'fatG'>; height?: number; labelled?: boolean; style?: StyleProp<ViewStyle> }) {
  const { t, language } = useI18n();
  const parts = macroEnergyShares(nutrients);
  const labels = { p: t('protein'), c: t('carbs'), f: t('fat') } as const;
  if (!parts) return labelled ? <Text style={styles.tiny}>{t('macroMissing')}</Text> : null;
  return <View style={[styles.gapXs, style]}>
    <View style={[styles.macroTrack, { height, borderRadius: height / 2 }]}>
      {parts.map((part) => part.share > 0 ? <View key={part.key} style={{ flex: part.share, backgroundColor: part.color }} /> : null)}
    </View>
    {labelled ? <View style={styles.legendRow}>{parts.map((part) => (
      <View key={part.key} style={styles.legend}><View style={[styles.dot, { backgroundColor: part.color }]} /><Text style={styles.legendText}>{labels[part.key as keyof typeof labels]} {formatNumber(part.grams, 1, language)}g</Text><Text style={styles.legendShare}>{Math.round(part.share * 100)}%</Text></View>
    ))}</View> : null}
  </View>;
}

export function macroEnergyShares(nutrients: Pick<Nutrients, 'proteinG' | 'carbsG' | 'fatG'>) {
  const p = nutrients.proteinG ?? 0;
  const c = nutrients.carbsG ?? 0;
  const f = nutrients.fatG ?? 0;
  const total = p * 4 + c * 4 + f * 9;
  if (total <= 0 || (nutrients.proteinG == null && nutrients.carbsG == null && nutrients.fatG == null)) return null;
  return [
    { key: 'p', grams: p, share: (p * 4) / total, color: nutrientColors.protein },
    { key: 'c', grams: c, share: (c * 4) / total, color: nutrientColors.carbs },
    { key: 'f', grams: f, share: (f * 9) / total, color: nutrientColors.fat },
  ];
}

/** One nutrient against a target. `limit` flips the meaning: going over is the problem (sodium, sugar). */
export function Meter({ label, value, target, unit, color, limit = false, compact = false }: {
  label: string; value: number | null; target: number; unit: string; color: string; limit?: boolean; compact?: boolean;
}) {
  const { language } = useI18n();
  const share = value == null || target <= 0 ? 0 : value / target;
  const fillColor = limit && share > 1 ? nutrientColors.sodium : color;
  return <View style={compact ? styles.meterCompact : styles.meter}>
    <View style={styles.meterHead}>
      <Text style={styles.meterLabel}>{label}</Text>
      <Text style={styles.meterValue}>{value == null ? '—' : formatNumber(value, unit === 'mg' ? 0 : 1, language)}<Text style={styles.meterTarget}> / {formatNumber(target, 0, language)}{unit}</Text></Text>
    </View>
    <View style={styles.meterTrack}><View style={[styles.meterFill, { width: `${Math.min(100, share * 100)}%`, backgroundColor: fillColor }]} /></View>
  </View>;
}

/** Small share bar for one value: "this portion is 18% of today's sodium". */
export function ShareBar({ share, color, height = 6 }: { share: number; color: string; height?: number }) {
  return <View style={[styles.meterTrack, { height, borderRadius: height / 2 }]}><View style={{ width: `${Math.min(100, Math.max(0, share * 100))}%`, height: '100%', backgroundColor: share > 1 ? nutrientColors.sodium : color, borderRadius: height / 2 }} /></View>;
}

/** Vertical bars, e.g. energy per day for a week. */
export function Bars({ values, target, labels, highlight, height = 64, color = nutrientColors.energy }: {
  values: number[]; target?: number; labels?: string[]; highlight?: number; height?: number; color?: string;
}) {
  const max = Math.max(target ?? 0, ...values, 1);
  return <View style={styles.gapXs}>
    <View style={[styles.bars, { height }]}>
      {target ? <View style={[styles.targetLine, { bottom: (target / max) * height }]} /> : null}
      {values.map((value, index) => (
        <View key={index} style={styles.barSlot}>
          <View style={[styles.bar, { height: Math.max(value > 0 ? 3 : 0, (value / max) * height), backgroundColor: color, opacity: highlight == null || highlight === index ? 1 : 0.45 }]} />
        </View>
      ))}
    </View>
    {labels ? <View style={styles.barLabels}>{labels.map((label, index) => <Text key={index} style={[styles.barLabel, highlight === index && styles.barLabelActive]}>{label}</Text>)}</View> : null}
  </View>;
}

/** Where the numbers come from, as a small mark. */
export function SourceMark({ kind, showLabel = false }: { kind: SourceKind; showLabel?: boolean }) {
  const { t } = useI18n();
  const tone = sourceColors[kind];
  const icon: IconName = kind === 'official' ? 'shield' : kind === 'packaged' ? 'barcode' : kind === 'mine' ? 'pen' : kind === 'restaurant' ? 'store' : 'sparkle';
  const label = kind === 'official' ? t('sourceKindOfficial') : kind === 'packaged' ? t('sourceKindPackaged') : kind === 'mine' ? t('sourceUser') : kind === 'restaurant' ? t('sourceKindRestaurant') : t('sourceEstimate');
  return <View style={[styles.sourceMark, { backgroundColor: tone.bg }, showLabel && styles.sourceMarkWide]} accessibilityLabel={label}>
    <Icon name={icon} color={tone.fg} size={12} />
    {showLabel ? <Text style={[styles.sourceText, { color: tone.fg }]}>{label}</Text> : null}
  </View>;
}

/** The explanation people may want, folded behind one tap. */
export function Reveal({ label, children }: PropsWithChildren<{ label?: string }>) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  return <View style={styles.gapXs}>
    <Pressable onPress={() => setOpen((value) => !value)} hitSlop={8} style={styles.revealButton}>
      <Icon name="info" color={colors.brand} size={14} /><Text style={styles.revealLabel}>{open ? t('revealCollapse') : (label ?? t('revealWhy'))}</Text>
    </Pressable>
    {open ? <Animated.View {...revealMotion}><Text style={styles.revealText}>{children}</Text></Animated.View> : null}
  </View>;
}

/**
 * True when the system text size is clearly above default. Four-across tiles then
 * become two-across rows, so a two-character word is never split over two lines.
 * Rows of tiles should add `flexWrap: 'wrap'` when this is true.
 */
export function useLargeText(): boolean {
  return useWindowDimensions().fontScale >= 1.15;
}

/** Square entry with an icon on a coloured ground: categories, tools, cuisines. */
export function Tile({ icon, label, hint, tint, onPress, style }: { icon: IconName; label: string; hint?: string; tint: { fg: string; bg: string }; onPress: () => void; style?: StyleProp<ViewStyle> }) {
  const language = useProfile().profile.language;
  const light = language === 'zh' || language === 'en';
  const en = language === 'en';
  const large = useLargeText();
  const iconView = <View style={[styles.tileIcon, large && styles.tileIconRow, { backgroundColor: light ? 'transparent' : tint.bg }]}><Icon name={icon} color={en ? english.ink : light ? overview.brand : tint.fg} size={en ? 26 : 22} /></View>;
  const labelView = <Text style={[styles.tileLabel, light && styles.tileLabelZh, en && styles.tileLabelEn, large && styles.tileLabelRow]} numberOfLines={2}>{label}</Text>;
  const hintView = hint ? <Text style={[styles.tileHint, large && styles.tileLabelRow]} numberOfLines={large ? 2 : 1}>{hint}</Text> : null;
  return <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [styles.tile, light && styles.tileZh, en && styles.tileEn, large && styles.tileRow, pressed && styles.pressed, style, large && styles.tileRowWidth]}>
    {iconView}
    {large ? <View style={styles.tileRowText}>{labelView}{hintView}</View> : <>{labelView}{hintView}</>}
  </Pressable>;
}

/** Proportional strip of named parts, e.g. what goes into a dish by weight. */
export function PartsBar({ parts }: { parts: { label: string; value: number; color: string }[] }) {
  const total = parts.reduce((sum, part) => sum + part.value, 0);
  if (total <= 0) return null;
  return <View style={styles.partsTrack}>{parts.map((part, index) => <View key={`${part.label}-${index}`} style={{ flex: part.value / total, backgroundColor: part.color }} />)}</View>;
}

/** EAN-13 / UPC-A drawn as bars, so a saved product's code can be checked at a glance. */
export function BarcodeView({ code, height = 48 }: { code: string; height?: number }) {
  const bits = ean13Bits(code);
  if (!bits) return <Text style={styles.barcodeDigits}>{code}</Text>;
  const unit = 2;
  return <View style={styles.barcode}>
    <SvgView width={bits.length * unit} height={height}>
      {bits.split('').map((bit, index) => bit === '1' ? <SvgRect key={index} x={index * unit} y={0} width={unit} height={height} fill={colors.ink} /> : null)}
    </SvgView>
    <Text style={styles.barcodeDigits}>{code}</Text>
  </View>;
}

const L = ['0001101', '0011001', '0010011', '0111101', '0100011', '0110001', '0101111', '0111011', '0110111', '0001011'];
const G_CODES = L.map((code) => code.split('').reverse().map((bit) => (bit === '1' ? '0' : '1')).join(''));
const R = L.map((code) => code.split('').map((bit) => (bit === '1' ? '0' : '1')).join(''));
const PARITY = ['LLLLLL', 'LLGLGG', 'LLGGLG', 'LLGGGL', 'LGLLGG', 'LGGLLG', 'LGGGLL', 'LGLGLG', 'LGLGGL', 'LGGLGL'];

export function ean13Bits(raw: string): string | null {
  const digits = raw.replace(/\D/g, '');
  const code = digits.length === 12 ? `0${digits}` : digits;
  if (code.length !== 13) return null;
  const d = code.split('').map(Number);
  const parity = PARITY[d[0]];
  let bits = '101';
  for (let i = 1; i <= 6; i += 1) bits += parity[i - 1] === 'L' ? L[d[i]] : G_CODES[d[i]];
  bits += '01010';
  for (let i = 7; i <= 12; i += 1) bits += R[d[i]];
  return `${bits}101`;
}

export function Pill({ label, icon, active = false, onPress, tone }: { label: string; icon?: IconName; active?: boolean; onPress?: () => void; tone?: { fg: string; bg: string } }) {
  const en = useProfile().profile.language === 'en';
  const fg = active ? colors.white : tone?.fg ?? (en ? english.ink : colors.brandDark);
  const bg = active ? (en ? english.ink : colors.brand) : tone?.bg ?? (en ? english.background : colors.brandSoft);
  return <Pressable accessibilityRole={onPress ? 'button' : undefined} onPress={onPress} disabled={!onPress} style={({ pressed }) => [styles.pill, { backgroundColor: bg }, en && styles.pillEn, en && active && styles.pillActiveEn, pressed && styles.pressed]}>
    {icon ? <Icon name={icon} color={fg} size={15} /> : null}
    <Text style={[styles.pillText, { color: fg }]}>{label}</Text>
  </Pressable>;
}

export function Header({ title, right, children }: PropsWithChildren<{ title: string; right?: ReactNode }>) {
  return <View style={styles.header}>
    <View style={styles.flex}><Text style={styles.title}>{title}</Text>{children}</View>
    {right}
  </View>;
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  center: { alignItems: 'center', justifyContent: 'center' },
  gapXs: { gap: 6 },
  pressed: { opacity: 0.75, transform: [{ scale: 0.98 }] },
  tiny: { color: colors.inkMuted, fontSize: 11 },
  macroTrack: { flexDirection: 'row', overflow: 'hidden', backgroundColor: colors.surfaceMuted },
  legendRow: { flexDirection: 'row', flexWrap: 'wrap', columnGap: spacing.md, rowGap: 4 },
  legend: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  legendText: { color: colors.ink, fontSize: 12, fontWeight: '700' },
  legendShare: { color: colors.inkMuted, fontSize: 11 },
  meter: { gap: 5 },
  meterCompact: { gap: 3, flex: 1 },
  meterHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', gap: spacing.sm },
  meterLabel: { color: colors.ink, fontSize: 13, fontWeight: '700' },
  meterValue: { color: colors.ink, fontSize: 13, fontWeight: '800' },
  meterTarget: { color: colors.inkMuted, fontSize: 11, fontWeight: '500' },
  meterTrack: { height: 8, borderRadius: 4, backgroundColor: colors.surfaceMuted, overflow: 'hidden' },
  meterFill: { height: '100%', borderRadius: 4 },
  bars: { flexDirection: 'row', alignItems: 'flex-end', gap: 6 },
  barSlot: { flex: 1, alignItems: 'center', justifyContent: 'flex-end', height: '100%' },
  bar: { width: '70%', borderRadius: 4 },
  targetLine: { position: 'absolute', left: 0, right: 0, height: 1, borderTopWidth: 1, borderStyle: 'dashed', borderColor: colors.inkMuted, opacity: 0.6 },
  barLabels: { flexDirection: 'row', gap: 6 },
  barLabel: { flex: 1, textAlign: 'center', color: colors.inkMuted, fontSize: 11 },
  barLabelActive: { color: colors.ink, fontWeight: '800' },
  sourceMark: { minWidth: 20, height: 20, borderRadius: 10, alignItems: 'center', justifyContent: 'center', flexDirection: 'row', alignSelf: 'flex-start' },
  sourceMarkWide: { height: 22, borderRadius: 11, paddingHorizontal: 8, gap: 4 },
  rotate: { transform: [{ rotate: '-90deg' }] },
  sourceText: { fontSize: 11, fontWeight: '800', flexShrink: 0 },
  revealButton: { flexDirection: 'row', alignItems: 'center', gap: 4, alignSelf: 'flex-start' },
  revealLabel: { color: colors.brand, fontSize: 12, fontWeight: '700' },
  revealText: { color: colors.inkMuted, fontSize: 13, lineHeight: 20 },
  tile: { flex: 1, minWidth: 0, backgroundColor: colors.surface, borderRadius: radii.md, paddingVertical: spacing.md, paddingHorizontal: 6, alignItems: 'center', gap: 6 },
  tileZh: { borderRadius: 14, borderWidth: 1, borderColor: overview.line },
  tileLabelZh: { color: overview.ink, fontWeight: '700' },
  tileEn: { borderWidth: 0, borderRadius: 0, backgroundColor: 'transparent', paddingVertical: spacing.sm },
  tileLabelEn: { color: english.ink, fontWeight: '500', fontSize: 14 },
  pillEn: { borderRadius: 10, borderWidth: 1, borderColor: english.line },
  pillActiveEn: { borderColor: english.ink },
  tileIcon: { width: 44, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  tileLabel: { color: colors.ink, fontSize: 13, fontWeight: '800', textAlign: 'center' },
  tileRow: { flexDirection: 'row', justifyContent: 'flex-start', paddingHorizontal: spacing.md, gap: spacing.sm },
  tileRowWidth: { flexBasis: '45%', flexGrow: 1 },
  tileRowText: { flex: 1, minWidth: 0, gap: 2 },
  tileIconRow: { width: 32, height: 32 },
  tileLabelRow: { textAlign: 'left' },
  tileHint: { color: colors.inkMuted, fontSize: 10 },
  partsTrack: { flexDirection: 'row', height: 14, borderRadius: 7, overflow: 'hidden', gap: 2 },
  barcode: { alignItems: 'center', gap: 4, alignSelf: 'flex-start', backgroundColor: colors.white, padding: spacing.sm, borderRadius: radii.sm },
  barcodeDigits: { color: colors.ink, fontSize: 12, letterSpacing: 2, fontVariant: ['tabular-nums'] },
  pill: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, paddingVertical: 8, borderRadius: radii.pill },
  pillText: { fontSize: 13, fontWeight: '700' },
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  title: { color: colors.ink, fontSize: 26, fontWeight: '800', letterSpacing: -0.6 },
});
