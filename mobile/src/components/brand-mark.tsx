import { type ComponentType } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, G, Path, type CircleProps, type GProps, type PathProps, type SvgProps } from 'react-native-svg';
import { colors, radii } from '@/constants/theme';

/** Keep path data in sync with assets/brand/shiheng-mark.svg */
const BOWL = 'M18 70 C18 58 32 55 46 55 C56 55 60 64 64 69 C68 64 72 55 82 55 C96 55 110 58 110 70 C110 96 86 112 64 113 C42 112 18 96 18 70 Z';
const INNER = 'M61.809 66.872 C66.345 74.131 62.049 84.999 52.214 91.145 C42.378 97.291 30.727 96.388 26.191 89.128 C21.655 81.869 25.951 71.001 35.786 64.855 C45.622 58.709 57.273 59.612 61.809 66.872 Z';
const LEAF = 'M83.25 21.979 C83.809 32.555 78.231 44.288 64.75 54.021 C66.439 37.48 73.811 26.783 83.25 21.979 Z';
const VEIN = 'M80.273 27.534 Q73.946 38.893 68.1 48.219';

type BrandMarkVariant = 'color' | 'inverse' | 'mono';

const palettes: Record<BrandMarkVariant, { bowl: string; inner: string; leaf: string; vein: string | null }> = {
  color: { bowl: '#2E7D5B', inner: '#A7C4A0', leaf: '#2E7D5B', vein: '#EBF3EA' },
  inverse: { bowl: '#FFFFFF', inner: '#E8F0EA', leaf: '#FFFFFF', vein: '#2E7D5B' },
  mono: { bowl: colors.ink, inner: colors.ink, leaf: colors.ink, vein: null },
};

// react-native-svg class components are not assignable to React 19's JSX element type.
const SvgMark = Svg as unknown as ComponentType<SvgProps>;
const SvgPath = Path as unknown as ComponentType<PathProps>;
const SvgGroup = G as unknown as ComponentType<GProps>;
const SvgCircle = Circle as unknown as ComponentType<CircleProps>;

const OVERVIEW_STEAM = 'M72 6C48 9 35 18 35 29C35 39 46 42 57 46C67 50 69 53 63 59C76 55 83 50 83 43C83 34 72 30 62 26C51 22 52 16 72 6Z';
const OVERVIEW_LEFT = 'M12 67C14 58 21 53 30 53C37 45 50 48 55 56C48 59 43 64 42 71C30 71 19 69 12 67Z';
const OVERVIEW_RIGHT = 'M54 72C59 67 67 66 76 65C84 55 94 55 100 60C105 60 108 64 109 67C96 71 72 73 54 72Z';
const OVERVIEW_BOWL = 'M8 75Q7 72 11 73C37 80 83 80 109 73Q113 72 112 75C109 90 97 102 80 108L81 111Q82 114 78 114H42Q38 114 39 111L40 108C23 102 11 90 8 75Z';

/** Home-only mark from docs/visual/mark.svg. Other screens keep the existing BrandMark. */
export function OverviewBrandMark({ size = 42, inverse = false }: { size?: number; inverse?: boolean }) {
  const fill = inverse ? '#FFFFFF' : '#104F40';
  const dot = inverse ? '#FFA75A' : '#F88732';
  return (
    <SvgMark width={size} height={size} viewBox="0 0 120 120" accessibilityLabel="Shiheng">
      <SvgGroup fill={fill} transform="translate(12 12) scale(.8)">
        <SvgPath d={OVERVIEW_STEAM} />
        <SvgPath d={OVERVIEW_LEFT} />
        <SvgPath d={OVERVIEW_RIGHT} />
        <SvgPath d={OVERVIEW_BOWL} />
        <SvgCircle cx={89} cy={22} r={11} fill={dot} />
      </SvgGroup>
    </SvgMark>
  );
}

export function BrandMark({
  size = 32,
  variant = 'color',
}: {
  size?: number;
  variant?: BrandMarkVariant;
}) {
  const palette = palettes[variant];
  return (
      <SvgMark width={size} height={size} viewBox="0 0 128 128" accessibilityLabel="Shiheng">
      <SvgPath d={BOWL} fill={palette.bowl} />
      <SvgPath d={INNER} fill={palette.inner} />
      <SvgPath d={LEAF} fill={palette.leaf} />
      {palette.vein ? (
        <SvgPath d={VEIN} fill="none" stroke={palette.vein} strokeWidth={1.7} strokeLinecap="round" />
      ) : null}
    </SvgMark>
  );
}

export function BrandMarkTile({
  size = 40,
  markSize,
}: {
  size?: number;
  markSize?: number;
}) {
  return (
    <View style={[styles.tile, { width: size, height: size, borderRadius: Math.max(radii.sm, size * 0.28) }]}>
      <BrandMark size={markSize ?? Math.round(size * 0.72)} variant="inverse" />
    </View>
  );
}

const styles = StyleSheet.create({
  tile: { alignItems: 'center', justifyContent: 'center', backgroundColor: colors.brand, overflow: 'hidden' },
});
