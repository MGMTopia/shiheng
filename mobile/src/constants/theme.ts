import { Platform } from 'react-native';

export const colors = {
  background: '#F5EEDC', surface: '#FFFFFF', surfaceMuted: '#EBF3EA', ink: '#1F2D26', inkMuted: '#5C6B64',
  brand: '#2E7D5B', brandDark: '#1F4F3A', brandSoft: '#EBF3EA', amber: '#B66A12', amberSoft: '#FFF1D8',
  red: '#B6463A', redSoft: '#FBE6E3', blue: '#2E668C', blueSoft: '#E3EFF7', border: '#E4E4D4', white: '#FFFFFF',
} as const;

/** Chinese overview chrome from the confirmed homepage. English uses `english` below. */
export const overview = {
  background: '#FAFBF9', ink: '#192D27', line: '#E6EBE7', brand: '#104F40',
} as const;

/**
 * English editorial chrome: white page, serif headings, hairline-separated sections instead of cards.
 * Follows the English Today reference; Chinese pages keep the bordered-card overview style.
 */
export const english = {
  background: '#FFFFFF', ink: '#192D27', muted: '#5C6B64', line: '#E6EBE7', brand: '#104F40', soft: '#F3F5F3',
} as const;

/**
 * Android bundles Noto Serif SemiBold (assets/fonts, SIL OFL 1.1, embedded by the expo-font plugin):
 * the system 'serif' alias is not a serif on every phone (vivo OriginOS draws it as sans). iOS has Georgia.
 */
export const fonts = {
  serif: Platform.select({ ios: 'Georgia', android: 'NotoSerif', default: 'Georgia, "Times New Roman", serif' }),
} as const;

export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const;
export const radii = { sm: 12, md: 20, lg: 28, pill: 999 } as const;
export const shadows = {
  card: { shadowColor: '#163F2C', shadowOffset: { width: 0, height: 8 }, shadowOpacity: 0.06, shadowRadius: 18, elevation: 2 },
} as const;


/** Fixed meaning colours: one nutrient, one colour, everywhere. */
export const nutrientColors = {
  protein: '#3E9B6B', carbs: '#4A86C5', fat: '#E0973A', fibre: '#9AB548', sodium: '#C9564A', sugar: '#D9779B', energy: '#2E7D5B',
} as const;

/** Where a food's numbers come from. Shown as a small mark, explained only on the detail page. */
export const sourceColors = {
  official: { fg: '#2E7D5B', bg: '#E4F1E8' },
  packaged: { fg: '#2E668C', bg: '#E3EFF7' },
  mine: { fg: '#7A55A8', bg: '#EFE8F7' },
  estimate: { fg: '#B66A12', bg: '#FFF1D8' },
  restaurant: { fg: '#A8482E', bg: '#F9E6DE' },
} as const;

export const type = {
  title: { fontSize: 26, fontWeight: '800' as const, letterSpacing: -0.6, color: colors.ink },
  section: { fontSize: 17, fontWeight: '800' as const, color: colors.ink },
  body: { fontSize: 15, fontWeight: '600' as const, color: colors.ink },
  caption: { fontSize: 12, fontWeight: '500' as const, color: colors.inkMuted },
  tiny: { fontSize: 11, fontWeight: '600' as const, color: colors.inkMuted },
} as const;
