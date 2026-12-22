import { type ComponentType } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, G, Path, type CircleProps, type GProps, type PathProps, type SvgProps } from 'react-native-svg';
import { radii } from '@/constants/theme';

// react-native-svg class components are not assignable to React 19's JSX element type.
const SvgMark = Svg as unknown as ComponentType<SvgProps>;
const SvgPath = Path as unknown as ComponentType<PathProps>;
const SvgGroup = G as unknown as ComponentType<GProps>;
const SvgCircle = Circle as unknown as ComponentType<CircleProps>;

const OVERVIEW_STEAM = 'M72 6C48 9 35 18 35 29C35 39 46 42 57 46C67 50 69 53 63 59C76 55 83 50 83 43C83 34 72 30 62 26C51 22 52 16 72 6Z';
const OVERVIEW_LEFT = 'M12 67C14 58 21 53 30 53C37 45 50 48 55 56C48 59 43 64 42 71C30 71 19 69 12 67Z';
const OVERVIEW_RIGHT = 'M54 72C59 67 67 66 76 65C84 55 94 55 100 60C105 60 108 64 109 67C96 71 72 73 54 72Z';
const OVERVIEW_BOWL = 'M8 75Q7 72 11 73C37 80 83 80 109 73Q113 72 112 75C109 90 97 102 80 108L81 111Q82 114 78 114H42Q38 114 39 111L40 108C23 102 11 90 8 75Z';

/** Keep the shapes in sync with assets/brand/shiheng-launcher.svg. */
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

export function BrandMarkTile({
  size = 40,
  markSize,
}: {
  size?: number;
  markSize?: number;
}) {
  return (
    <View style={[styles.tile, { width: size, height: size, borderRadius: Math.max(radii.sm, size * 0.28) }]}>
      <OverviewBrandMark size={markSize ?? Math.round(size * 0.90)} inverse />
    </View>
  );
}

const styles = StyleSheet.create({
  tile: { alignItems: 'center', justifyContent: 'center', backgroundColor: '#104F40', overflow: 'hidden' },
});
