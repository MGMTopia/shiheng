import { digitsOnly } from '@/domain/gtin';
import { offProductToDraft, type OffProduct } from '@/domain/off-product';
import type { CustomFoodDraft } from '@/types/nutrition';

const FIELDS = 'product_name,product_name_en,product_name_zh,generic_name,brands,serving_size,serving_quantity,quantity,categories_tags,nutriments,image_front_small_url';

export type OnlineLookupResult =
  | { status: 'found'; draft: CustomFoodDraft }
  | { status: 'no-nutrition'; name?: string }
  | { status: 'not-found' }
  | { status: 'error'; message: string };

/**
 * Looks up one barcode on Open Food Facts. Only the barcode number leaves the device; the
 * user turns this on or off under 我的 → AI 助手与联网.
 */
export async function lookupBarcodeOnline(barcode: string, language: 'zh' | 'en' = 'zh'): Promise<OnlineLookupResult> {
  const code = digitsOnly(barcode);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 12000);
  try {
    for (const host of ['au', 'world']) {
      const response = await fetch(`https://${host}.openfoodfacts.org/api/v2/product/${code}.json?fields=${FIELDS}`, {
        headers: { 'User-Agent': 'Shiheng/2.0 (personal nutrition diary)' },
        signal: controller.signal,
      });
      if (response.status === 404) continue;
      if (!response.ok) continue;
      const payload = await response.json() as { status?: number; product?: OffProduct };
      if (payload.status !== 1 || !payload.product) continue;
      const draft = offProductToDraft(code, payload.product);
      if (draft) return { status: 'found', draft };
      return { status: 'no-nutrition', name: payload.product.product_name || payload.product.product_name_en };
    }
    return { status: 'not-found' };
  } catch (error) {
    if ((error as Error)?.name === 'AbortError') return { status: 'error', message: language === 'en' ? 'The online lookup timed out.' : '联网查询超时。' };
    return { status: 'error', message: language === 'en' ? 'The online lookup failed. Check the network.' : '联网查询失败，请检查网络。' };
  } finally {
    clearTimeout(timer);
  }
}
