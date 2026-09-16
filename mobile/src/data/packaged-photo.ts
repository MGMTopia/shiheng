import { offImageUrls } from '@/data/generated/off-image-urls';

function normalizeBarcode(barcode: string): string {
  return barcode.replace(/\D/g, '');
}

/** Uses the computer-side URL map only. Does not call Open Food Facts from the app. */
export function packagedPhotoUrl(food: { barcode?: string; imageUrl?: string }): string | undefined {
  if (food.imageUrl) return food.imageUrl;
  const barcode = food.barcode ? normalizeBarcode(food.barcode) : '';
  if (barcode.length < 8) return undefined;
  return offImageUrls[barcode];
}
