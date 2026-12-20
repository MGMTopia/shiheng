import { type ComponentType } from 'react';
import Svg, { Circle, Path, type CircleProps, type PathProps, type SvgProps } from 'react-native-svg';
import { colors } from '@/constants/theme';

const SvgMark = Svg as unknown as ComponentType<SvgProps>;
const SvgPath = Path as unknown as ComponentType<PathProps>;
const SvgCircle = Circle as unknown as ComponentType<CircleProps>;

export type IconName =
  | 'home'
  | 'search'
  | 'utensils'
  | 'book'
  | 'list'
  | 'person'
  | 'plus'
  | 'minus'
  | 'chevronRight'
  | 'check'
  | 'star'
  | 'barcode'
  | 'chart'
  | 'shield'
  | 'backup'
  | 'chat'
  | 'info'
  | 'sun'
  | 'camera'
  | 'sparkle'
  | 'pot'
  | 'flame'
  | 'leaf'
  | 'flash'
  | 'store'
  | 'cup'
  | 'pen'
  | 'calendar'
  | 'cart'
  | 'bowl'
  | 'apple'
  | 'drumstick'
  | 'milk'
  | 'cookie'
  | 'carrot'
  | 'bottle'
  | 'close'
  | 'chevronDown'
  | 'shuffle'
  | 'grid'
  | 'pin';

type IconProps = {
  name: IconName;
  color?: string;
  size?: number;
  filled?: boolean;
};

const stroke = {
  strokeWidth: 1.8,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
};

export function Icon({ name, color = colors.ink, size = 24, filled = false }: IconProps) {
  return (
    <SvgMark width={size} height={size} viewBox="0 0 24 24" fill="none" accessibilityRole="image">
      {renderIcon(name, color, filled)}
    </SvgMark>
  );
}

function renderIcon(name: IconName, color: string, filled: boolean) {
  switch (name) {
    case 'home':
      return <SvgPath d="M4 10.5 12 4l8 6.5V20a1 1 0 0 1-1 1h-5.2v-6.2H10.2V21H5a1 1 0 0 1-1-1Z" stroke={color} fill={filled ? color : 'none'} {...stroke} />;
    case 'search':
      return <>
        <SvgCircle cx="11" cy="11" r="6.2" stroke={color} fill="none" {...stroke} />
        <SvgPath d="m16 16 4 4" stroke={color} fill="none" {...stroke} />
      </>;
    case 'utensils':
      return <>
        <SvgPath d="M8 3.5v7.2c0 1.3-.8 2.3-2 2.3S4 12 4 10.7V3.5" stroke={color} fill="none" {...stroke} />
        <SvgPath d="M6 3.5v17" stroke={color} fill="none" {...stroke} />
        <SvgPath d="M10 3.5v7.2c0 1.3.8 2.3 2 2.3h.2V21" stroke={color} fill="none" {...stroke} />
        <SvgPath d="M18.2 3.6c2.2 2.4 2.2 7.6 0 10.2L16 16.2V21" stroke={color} fill="none" {...stroke} />
      </>;
    case 'book':
      return <>
        <SvgPath d="M5 5.2A2.2 2.2 0 0 1 7.2 3h4.3v16.5H7.4A2.4 2.4 0 0 0 5 21.9Z" stroke={color} fill={filled ? color : 'none'} {...stroke} />
        <SvgPath d="M19 5.2A2.2 2.2 0 0 0 16.8 3H12.5v16.5h4.1A2.4 2.4 0 0 1 19 21.9Z" stroke={color} fill={filled ? color : 'none'} {...stroke} />
      </>;
    case 'list':
      return <>
        <SvgPath d="M7 5h12v14H7a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2Z" stroke={color} fill={filled ? color : 'none'} {...stroke} />
        <SvgPath d="M10 9h6M10 12.5h6M10 16h4" stroke={color} fill="none" {...stroke} />
      </>;
    case 'person':
      return <>
        <SvgCircle cx="12" cy="8" r="3.2" stroke={color} fill={filled ? color : 'none'} {...stroke} />
        <SvgPath d="M5.4 19.2c.7-3.2 3.3-5.2 6.6-5.2s5.9 2 6.6 5.2" stroke={color} fill="none" {...stroke} />
      </>;
    case 'plus':
      return <SvgPath d="M12 5v14M5 12h14" stroke={color} fill="none" {...stroke} />;
    case 'minus':
      return <SvgPath d="M5 12h14" stroke={color} fill="none" {...stroke} />;
    case 'chevronRight':
      return <SvgPath d="m9 5 7 7-7 7" stroke={color} fill="none" {...stroke} />;
    case 'check':
      return <SvgPath d="m5 12.2 4.4 4.4L19 7.4" stroke={color} fill="none" {...stroke} />;
    case 'star':
      return <SvgPath d="m12 3.4 2.3 5.5 6 .5-4.5 3.9 1.4 5.8L12 16.4 6.8 19.1l1.4-5.8L3.7 9.4l6-.5Z" stroke={color} fill={filled ? color : 'none'} {...stroke} />;
    case 'barcode':
      return <>
        <SvgPath d="M5 6v12M8.2 6v12M10.4 6v12M14.8 6v12M17.2 6v12M19.5 6v12" stroke={color} fill="none" strokeWidth={1.6} strokeLinecap="round" />
        <SvgPath d="M4 6v12" stroke={color} fill="none" strokeWidth={2.2} strokeLinecap="round" />
      </>;
    case 'chart':
      return <>
        <SvgPath d="M4 19h16" stroke={color} fill="none" {...stroke} />
        <SvgPath d="M7 16V11M12 16V7M17 16v-5" stroke={color} fill="none" {...stroke} />
      </>;
    case 'shield':
      return <SvgPath d="M12 3.2 19 6v6.2c0 4.2-2.9 7.2-7 8.6-4.1-1.4-7-4.4-7-8.6V6Z" stroke={color} fill={filled ? color : 'none'} {...stroke} />;
    case 'backup':
      return <>
        <SvgPath d="M7 7H5.4A2.4 2.4 0 0 0 3 9.4v9.2A2.4 2.4 0 0 0 5.4 21h13.2A2.4 2.4 0 0 0 21 18.6V9.4A2.4 2.4 0 0 0 18.6 7H17" stroke={color} fill="none" {...stroke} />
        <SvgPath d="M8 10V5.8A1.8 1.8 0 0 1 9.8 4h4.4A1.8 1.8 0 0 1 16 5.8V10" stroke={color} fill="none" {...stroke} />
      </>;
    case 'chat':
      return <SvgPath d="M5 17.6V7.4A2.4 2.4 0 0 1 7.4 5h9.2A2.4 2.4 0 0 1 19 7.4v6.2A2.4 2.4 0 0 1 16.6 16H9.2Z" stroke={color} fill={filled ? color : 'none'} {...stroke} />;
    case 'info':
      return <>
        <SvgCircle cx="12" cy="12" r="8.2" stroke={color} fill="none" {...stroke} />
        <SvgPath d="M12 11v5.2M12 8.2h.01" stroke={color} fill="none" {...stroke} />
      </>;
    case 'sun':
      return <>
        <SvgCircle cx="12" cy="12" r="3.4" stroke={color} fill={filled ? color : 'none'} {...stroke} />
        <SvgPath d="M12 3.5v1.8M12 18.7v1.8M4.8 4.8l1.3 1.3M17.9 17.9l1.3 1.3M3.5 12h1.8M18.7 12h1.8M4.8 19.2l1.3-1.3M17.9 6.1l1.3-1.3" stroke={color} fill="none" {...stroke} />
      </>;
    case 'camera':
      return <>
        <SvgPath d="M4 8.5A2.5 2.5 0 0 1 6.5 6h1.7l1.4-2h4.8l1.4 2h1.7A2.5 2.5 0 0 1 20 8.5v9a2.5 2.5 0 0 1-2.5 2.5h-11A2.5 2.5 0 0 1 4 17.5Z" stroke={color} fill={filled ? color : 'none'} {...stroke} />
        <SvgCircle cx="12" cy="12.8" r="3.4" stroke={filled ? colors.white : color} fill="none" {...stroke} />
      </>;
    case 'sparkle':
      return <>
        <SvgPath d="M12 3.5 13.9 9l5.6 1.9-5.6 1.9L12 18.5l-1.9-5.7-5.6-1.9L10.1 9Z" stroke={color} fill={filled ? color : 'none'} {...stroke} />
        <SvgPath d="M18.5 15.5v4M16.5 17.5h4" stroke={color} fill="none" {...stroke} />
      </>;
    case 'pot':
      return <>
        <SvgPath d="M4.5 10h15v6.5a3.5 3.5 0 0 1-3.5 3.5H8a3.5 3.5 0 0 1-3.5-3.5Z" stroke={color} fill={filled ? color : 'none'} {...stroke} />
        <SvgPath d="M3 10h18M9 6.5c0-1 .8-1.5.8-2.5M12.5 6.5c0-1 .8-1.5.8-2.5" stroke={color} fill="none" {...stroke} />
      </>;
    case 'flame':
      return <SvgPath d="M12 21c-3.6 0-6-2.5-6-5.8 0-3.6 3-5.4 3.6-9.2 2.3 1.3 3.4 3.4 3.4 5.4 1-.6 1.6-1.6 1.8-2.8 1.9 1.6 3.2 3.9 3.2 6.6 0 3.3-2.4 5.8-6 5.8Z" stroke={color} fill={filled ? color : 'none'} {...stroke} />;
    case 'leaf':
      return <>
        <SvgPath d="M5 19c0-8 5-13.5 14-14 .4 8.8-5 14-12 14Z" stroke={color} fill={filled ? color : 'none'} {...stroke} />
        <SvgPath d="M5 19c3-4 6-6.5 9.5-8.5" stroke={filled ? colors.white : color} fill="none" {...stroke} />
      </>;
    case 'flash':
      return <SvgPath d="M13 3 5.5 13.2h5.6L10.5 21 18.5 10.6h-5.7Z" stroke={color} fill={filled ? color : 'none'} {...stroke} />;
    case 'store':
      return <>
        <SvgPath d="M4 9.5 5.5 4h13L20 9.5a2.7 2.7 0 0 1-5.3.6 2.7 2.7 0 0 1-5.4 0A2.7 2.7 0 0 1 4 9.5Z" stroke={color} fill={filled ? color : 'none'} {...stroke} />
        <SvgPath d="M5.5 12.5V20h13v-7.5M10 20v-4.5h4V20" stroke={color} fill="none" {...stroke} />
      </>;
    case 'cup':
      return <>
        <SvgPath d="M6 8h12l-1.4 11.2a2 2 0 0 1-2 1.8H9.4a2 2 0 0 1-2-1.8Z" stroke={color} fill={filled ? color : 'none'} {...stroke} />
        <SvgPath d="M5 8h14M13 8l2-5" stroke={color} fill="none" {...stroke} />
      </>;
    case 'pen':
      return <SvgPath d="M4 20h4L19 9a2.8 2.8 0 0 0-4-4L4 16Z M13.5 6.5l4 4" stroke={color} fill="none" {...stroke} />;
    case 'calendar':
      return <>
        <SvgPath d="M5 6.5h14a1 1 0 0 1 1 1V19a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7.5a1 1 0 0 1 1-1Z" stroke={color} fill={filled ? color : 'none'} {...stroke} />
        <SvgPath d="M4 10.5h16M8.5 4v4M15.5 4v4" stroke={color} fill="none" {...stroke} />
      </>;
    case 'cart':
      return <>
        <SvgPath d="M3.5 4.5h2.2l2 10.5h10.1l1.9-7.5H6.6" stroke={color} fill="none" {...stroke} />
        <SvgCircle cx="9.5" cy="19" r="1.4" stroke={color} fill="none" {...stroke} />
        <SvgCircle cx="16.5" cy="19" r="1.4" stroke={color} fill="none" {...stroke} />
      </>;
    case 'bowl':
      return <>
        <SvgPath d="M3.5 11h17a8.5 8.5 0 0 1-17 0Z" stroke={color} fill={filled ? color : 'none'} {...stroke} />
        <SvgPath d="M9 19.5h6M14 7.5 18.5 3M11.5 7 15 3" stroke={color} fill="none" {...stroke} />
      </>;
    case 'apple':
      return <>
        <SvgPath d="M12 7.5c-1.4-1-4.6-1.4-6 1.2-1.6 3 .2 8.8 3 10.6 1.1.7 2 .2 3-.2 1 .4 1.9.9 3 .2 2.8-1.8 4.6-7.6 3-10.6-1.4-2.6-4.6-2.2-6-1.2Z" stroke={color} fill={filled ? color : 'none'} {...stroke} />
        <SvgPath d="M12 7.5c0-2 .8-3.3 2.6-4" stroke={color} fill="none" {...stroke} />
      </>;
    case 'drumstick':
      return <>
        <SvgPath d="M15.5 3.5a5 5 0 0 1 3.5 8.6c-1.8 1.8-4.4 1.9-6.3 1.1l-3 3a2 2 0 1 1-2.4 2.4 2 2 0 1 1 1-3.4l3-3c-.8-1.9-.7-4.5 1.1-6.3a5 5 0 0 1 3.1-2.4Z" stroke={color} fill={filled ? color : 'none'} {...stroke} />
      </>;
    case 'milk':
      return <SvgPath d="M8.5 3h7v3l2 3.5V20a1 1 0 0 1-1 1h-9a1 1 0 0 1-1-1V9.5l2-3.5Z M6.5 12h11" stroke={color} fill="none" {...stroke} />;
    case 'cookie':
      return <>
        <SvgPath d="M20.5 12.5A8.5 8.5 0 1 1 11.5 3.5a3 3 0 0 0 3.5 3.5 3 3 0 0 0 3 3 2.5 2.5 0 0 0 2.5 2.5Z" stroke={color} fill={filled ? color : 'none'} {...stroke} />
        <SvgPath d="M8.5 10h.01M9.5 15h.01M14 15.5h.01" stroke={color} fill="none" strokeWidth={2.6} strokeLinecap="round" />
      </>;
    case 'carrot':
      return <>
        <SvgPath d="M14.5 9.5 4 20c-.4-3.8 1.6-9.4 5.6-12.6a3.4 3.4 0 0 1 4.9 2.1Z" stroke={color} fill={filled ? color : 'none'} {...stroke} />
        <SvgPath d="M14 8 17.5 4.5M15.5 10 20 9M13 7l.5-4" stroke={color} fill="none" {...stroke} />
      </>;
    case 'bottle':
      return <SvgPath d="M10 3h4v3.5a3.5 3.5 0 0 1 2.5 3.4V20a1 1 0 0 1-1 1h-7a1 1 0 0 1-1-1V9.9A3.5 3.5 0 0 1 10 6.5Z M7.5 13h9" stroke={color} fill="none" {...stroke} />;
    case 'close':
      return <SvgPath d="M6 6l12 12M18 6 6 18" stroke={color} fill="none" {...stroke} />;
    case 'chevronDown':
      return <SvgPath d="m6 9 6 6 6-6" stroke={color} fill="none" {...stroke} />;
    case 'shuffle':
      return <SvgPath d="M4 7h3.5c4 0 5 10 9 10H20M4 17h3.5c1.5 0 2.5-1.4 3.3-3M16.5 7H20M17.5 4.5 20 7l-2.5 2.5M17.5 14.5 20 17l-2.5 2.5M13.2 10c.8-1.6 1.8-3 3.3-3" stroke={color} fill="none" {...stroke} />;
    case 'pin':
      return <>
        <SvgPath d="M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 13 0c0 5.4-6.5 11-6.5 11Z" stroke={color} fill={filled ? color : 'none'} {...stroke} />
        <SvgPath d="M12 12.4a2.4 2.4 0 1 0 0-4.8 2.4 2.4 0 0 0 0 4.8Z" stroke={color} fill="none" {...stroke} />
      </>;
    case 'grid':
      return <SvgPath d="M4.5 4.5h6v6h-6Z M13.5 4.5h6v6h-6Z M4.5 13.5h6v6h-6Z M13.5 13.5h6v6h-6Z" stroke={color} fill={filled ? color : 'none'} {...stroke} />;
  }
}
