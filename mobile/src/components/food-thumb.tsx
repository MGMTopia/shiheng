import { createElement, useState } from 'react';
import { Image, Platform, StyleSheet, View, type ImageStyle, type ImageSourcePropType, type StyleProp } from 'react-native';
import { radii } from '@/constants/theme';
import { FOOD_PHOTOS, foodPhoto } from '@/data/food-images';
import { packagedPhotoUrl } from '@/data/packaged-photo';
import type { Food } from '@/types/nutrition';

type PhotoFood = Pick<Food, 'id' | 'category'> & Partial<Pick<Food, 'barcode' | 'imageUrl'>>;

export function FoodThumb({
  food,
  size = 64,
  radius,
  style,
}: {
  food: PhotoFood;
  size?: number;
  radius?: number;
  style?: StyleProp<ImageStyle>;
}) {
  const { source, onError } = usePhotoSource(food);
  const corner = radius ?? Math.max(radii.sm, size * 0.22);
  if (Platform.OS === 'web') {
    return createElement('img', {
      src: photoUri(source),
      alt: '',
      style: webImgStyle(size, corner, style),
    });
  }
  return (
    <Image
      source={source}
      onError={onError}
      style={[styles.image, { width: size, height: size, borderRadius: corner, backgroundColor: '#E8E2D2' }, style]}
    />
  );
}

export function FoodHero({ food }: { food: PhotoFood }) {
  const { source, onError } = usePhotoSource(food);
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
  heroWrap: { overflow: 'hidden', borderRadius: radii.md, backgroundColor: '#E8E2D2' },
  hero: { width: '100%', height: 220, backgroundColor: '#E8E2D2' },
});
