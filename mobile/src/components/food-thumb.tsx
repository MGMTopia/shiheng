import { createElement, useState } from 'react';
import { Image, Platform, StyleSheet, Text, View, type ImageStyle, type ImageSourcePropType, type StyleProp } from 'react-native';
import { colors, radii } from '@/constants/theme';
import { FOOD_PHOTOS, foodPhoto } from '@/data/food-images';
import { packagedPhotoUrl } from '@/data/packaged-photo';
import { currentAppLanguage } from '@/i18n/locale';
import { Icon, type IconName } from '@/components/icons';
import type { Food } from '@/types/nutrition';

type PhotoFood = Pick<Food, 'id' | 'category'> & Partial<Pick<Food, 'barcode' | 'imageUrl' | 'nameZh' | 'nameEn'>>;

/** Tile colours by category, used when a food has no real photo of its own. */
const TILE: Record<Food['category'], { bg: string; fg: string }> = {
  staple: { bg: colors.amberSoft, fg: colors.amber },
  protein: { bg: colors.redSoft, fg: colors.red },
  vegetable: { bg: colors.brandSoft, fg: colors.brand },
  fruit: { bg: colors.amberSoft, fg: colors.amber },
  dairy: { bg: colors.blueSoft, fg: colors.blue },
  mixed: { bg: colors.brandSoft, fg: colors.brandDark },
  snack: { bg: colors.amberSoft, fg: colors.amber },
  drink: { bg: colors.blueSoft, fg: colors.blue },
  condiment: { bg: colors.surfaceMuted, fg: colors.inkMuted },
};

/** English tiles show the category's line icon: a lone capital letter read as a broken image. */
const TILE_ICON: Record<Food['category'], IconName> = {
  staple: 'bowl', protein: 'drumstick', vegetable: 'carrot', fruit: 'apple', dairy: 'milk',
  mixed: 'pot', snack: 'cookie', drink: 'cup', condiment: 'bottle',
};

function tileGlyph(food: PhotoFood): string {
  if (currentAppLanguage() === 'en') {
    const latin = (food.nameEn || food.nameZh)?.trim()[0]?.toUpperCase();
    return latin && /[A-Z0-9]/.test(latin) ? latin : 'S';
  }
  const han = food.nameZh?.match(/[\u4e00-\u9fff]/)?.[0];
  return han ?? (food.nameZh?.trim()[0]?.toUpperCase() ?? '食');
}

/**
 * A stock category photo on a food it does not show (boiled eggs on a steak) misleads, so foods
 * without their own photo get a plain coloured tile instead.
 */
export function hasOwnPhoto(food: PhotoFood): boolean {
  return Boolean(FOOD_PHOTOS[food.id] || packagedPhotoUrl(food));
}

export function FoodThumb({
  food,
  size = 64,
  width,
  height,
  radius,
  style,
}: {
  food: PhotoFood;
  size?: number;
  width?: number;
  height?: number;
  radius?: number;
  style?: StyleProp<ImageStyle>;
}) {
  const { source, onError } = usePhotoSource(food);
  const boxWidth = width ?? size;
  const boxHeight = height ?? size;
  const corner = radius ?? Math.max(radii.sm, Math.min(boxWidth, boxHeight) * 0.22);
  if (!hasOwnPhoto(food)) {
    const tile = TILE[food.category] ?? TILE.mixed;
    return (
      <View style={[styles.tile, { width: boxWidth, height: boxHeight, borderRadius: corner, backgroundColor: tile.bg }, style as object]}>
        {currentAppLanguage() === 'en'
          ? <Icon name={TILE_ICON[food.category] ?? 'pot'} color={tile.fg} size={Math.round(Math.min(boxWidth, boxHeight) * 0.46)} />
          : <Text style={[styles.tileText, { color: tile.fg, fontSize: Math.round(Math.min(boxWidth, boxHeight) * 0.42) }]}>{tileGlyph(food)}</Text>}
      </View>
    );
  }
  if (Platform.OS === 'web') {
    return createElement('img', {
      src: photoUri(source),
      alt: '',
      style: { ...webImgStyle(size, corner, style), width: boxWidth, height: boxHeight },
    });
  }
  return (
    <Image
      source={source}
      onError={onError}
      style={[styles.image, { width: boxWidth, height: boxHeight, borderRadius: corner, backgroundColor: '#E8E2D2' }, style]}
    />
  );
}

export function FoodHero({ food }: { food: PhotoFood }) {
  const { source, onError } = usePhotoSource(food);
  if (!hasOwnPhoto(food)) return null;
  if (Platform.OS === 'web') {
    return (
      <View style={styles.heroWrap}>
        {createElement('img', {
          src: photoUri(source),
          alt: '',
          style: { width: '100%', height: 220, objectFit: 'cover', display: 'block' },
        })}
      </View>
    );
  }
  return (
    <View style={styles.heroWrap}>
      <Image source={source} onError={onError} style={styles.hero} />
    </View>
  );
}

export function LocalPhoto({ source, style }: { source: ImageSourcePropType; style?: StyleProp<ImageStyle> }) {
  if (Platform.OS === 'web') {
    const flat = StyleSheet.flatten(style) ?? {};
    return createElement('img', {
      src: photoUri(source),
      alt: '',
      style: {
        width: (flat.width as number | string | undefined) ?? '100%',
        height: (flat.height as number | string | undefined) ?? 180,
        borderRadius: (flat.borderRadius as number | undefined) ?? 20,
        objectFit: 'cover',
        display: 'block',
        backgroundColor: '#E8E2D2',
      },
    });
  }
  return <Image source={source} style={style} />;
}

function webImgStyle(size: number, corner: number, style?: StyleProp<ImageStyle>) {
  const flat = StyleSheet.flatten(style) ?? {};
  return {
    width: (flat.width as number | string | undefined) ?? size,
    height: (flat.height as number | string | undefined) ?? size,
    borderRadius: (flat.borderRadius as number | undefined) ?? corner,
    objectFit: 'cover' as const,
    display: 'block',
    backgroundColor: '#E8E2D2',
  };
}

function photoUri(source: ImageSourcePropType): string | undefined {
  if (typeof source === 'string') return source;
  if (Array.isArray(source)) return photoUri(source[0] as ImageSourcePropType);
  if (source && typeof source === 'object') {
    if ('uri' in source && typeof source.uri === 'string') return source.uri;
    const nested = (source as { default?: ImageSourcePropType }).default;
    if (nested) return photoUri(nested);
  }
  if (Platform.OS !== 'web' && typeof source === 'number') {
    return Image.resolveAssetSource(source)?.uri;
  }
  return undefined;
}

function usePhotoSource(food: PhotoFood) {
  const local = foodPhoto(food);
  const remote = packagedPhotoUrl(food);
  const [failed, setFailed] = useState(false);
  const useRemote = !FOOD_PHOTOS[food.id] && !failed && Boolean(remote);
  return {
    source: (useRemote ? { uri: remote as string } : local) as ImageSourcePropType,
    onError: useRemote ? () => setFailed(true) : undefined,
  };
}

const styles = StyleSheet.create({
  image: {},
  tile: { alignItems: 'center', justifyContent: 'center' },
  tileText: { fontWeight: '800' },
  heroWrap: { overflow: 'hidden', borderRadius: radii.md, backgroundColor: '#E8E2D2' },
  hero: { width: '100%', height: 220, backgroundColor: '#E8E2D2' },
});
