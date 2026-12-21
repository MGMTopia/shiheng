import * as ImagePicker from 'expo-image-picker';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';

export type PickedPhoto = { uri: string; base64: string };

/** Downscale so a photo costs a few hundred KB of tokens rather than several MB. */
async function shrink(uri: string, maxSide = 1280): Promise<PickedPhoto> {
  const context = ImageManipulator.manipulate(uri);
  context.resize({ width: maxSide });
  const image = await context.renderAsync();
  const saved = await image.saveAsync({ base64: true, compress: 0.6, format: SaveFormat.JPEG });
  return { uri: saved.uri, base64: saved.base64 ?? '' };
}

/** Opens the camera (or the gallery). Returns null when the user cancels. */
export async function pickPhoto(source: 'camera' | 'library', language: 'zh' | 'en' = 'zh'): Promise<PickedPhoto | null> {
  if (source === 'camera') {
    const permission = await ImagePicker.requestCameraPermissionsAsync();
    if (!permission.granted) throw new Error(language === 'en' ? 'Camera permission is needed to take a photo. Turn it on in system settings, or use the photo library.' : '需要相机权限才能拍照。可以在系统设置里打开，或改用相册。');
  }
  const options: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], quality: 0.8, allowsEditing: false };
  const result = source === 'camera'
    ? await ImagePicker.launchCameraAsync(options)
    : await ImagePicker.launchImageLibraryAsync(options);
  if (result.canceled || !result.assets?.[0]) return null;
  const asset = result.assets[0];
  try {
    const side = Math.max(asset.width ?? 0, asset.height ?? 0);
    if (side && side <= 1280 && asset.base64) return { uri: asset.uri, base64: asset.base64 };
    return await shrink(asset.uri);
  } catch {
    throw new Error(language === 'en' ? 'The photo could not be processed. Try another one.' : '照片处理失败，请换一张再试。');
  }
}
