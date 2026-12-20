import type { FoodSource } from '@/types/nutrition';

export function encodeQuery(value: string): string {
  return encodeURIComponent(value.trim());
}

export function nearbyQuery(topic: string, place: string): string {
  const area = place.trim();
  return area ? `${topic.trim()} near ${area}` : topic.trim();
}

export function googleMapsSearchUrl(query: string, coords?: { lat: number; lon: number }): string {
  const q = coords ? `${query} @${coords.lat},${coords.lon}` : query;
  return `https://www.google.com/maps/search/?api=1&query=${encodeQuery(q)}`;
}

export function googleMapsPlaceUrl(name: string, lat: number, lon: number): string {
  return `https://www.google.com/maps/search/?api=1&query=${encodeQuery(`${name} ${lat},${lon}`)}`;
}

export function googleMapsDirectionsUrl(destination: string): string {
  return `https://www.google.com/maps/dir/?api=1&destination=${encodeQuery(destination)}`;
}

export function appleMapsSearchUrl(query: string): string {
  return `https://maps.apple.com/?q=${encodeQuery(query)}`;
}

export function appleMapsDirectionsUrl(destination: string): string {
  return `https://maps.apple.com/?daddr=${encodeQuery(destination)}`;
}

export function openStreetMapSearchUrl(query: string): string {
  return `https://www.openstreetmap.org/search?query=${encodeQuery(query)}`;
}

export function woolworthsSearchUrl(query: string): string {
  return `https://www.woolworths.com.au/shop/search/products?searchTerm=${encodeQuery(query)}`;
}

export function colesSearchUrl(query: string): string {
  return `https://www.coles.com.au/search/products?q=${encodeQuery(query)}`;
}

export function aldiSearchUrl(query: string): string {
  return `https://www.aldi.com.au/results?q=${encodeQuery(query)}`;
}

export function openFoodFactsProductUrl(barcode: string): string {
  return `https://world.openfoodfacts.org/product/${barcode.replace(/\D/g, '')}`;
}

export function openFoodFactsSearchUrl(query: string): string {
  return `https://world.openfoodfacts.org/cgi/search.pl?search_terms=${encodeQuery(query)}&search_simple=1&action=process`;
}

export function usdaFoodUrl(fdcId: string): string {
  return `https://fdc.nal.usda.gov/food-details/${fdcId.replace(/\D/g, '')}/nutrients`;
}

export function uberEatsSearchUrl(query: string): string {
  return `https://www.ubereats.com/au/search?q=${encodeQuery(query)}`;
}

export function youtubeSearchUrl(query: string): string {
  return `https://www.youtube.com/results?search_query=${encodeQuery(query)}`;
}

export const FSANZ_AFCD_URL = 'https://www.foodstandards.gov.au/science-data/food-nutrient-databases/afcd';
export const FSANZ_AUSNUT_URL = 'https://www.foodstandards.gov.au/science-data/food-nutrient-databases/ausnut';

export type ExternalLink = { id: string; label: string; url: string };

export function officialSourceLinks(input: {
  dataset?: FoodSource['dataset'];
  externalId?: string;
  barcode?: string;
  overseasExternalId?: string;
  sourceUrl?: string;
}): ExternalLink[] {
  const links: ExternalLink[] = [];
  if (input.barcode) links.push({ id: 'off', label: '在 Open Food Facts 查看', url: openFoodFactsProductUrl(input.barcode) });
  if (input.dataset === 'usda-fdc' && input.externalId) {
    links.push({ id: 'usda', label: '在 USDA FoodData Central 查看', url: usdaFoodUrl(input.externalId) });
  }
  if (input.dataset === 'fsanz-afcd') links.push({ id: 'afcd', label: '打开 FSANZ AFCD 资料库', url: FSANZ_AFCD_URL });
  if (input.dataset === 'chain-official' && input.sourceUrl) links.push({ id: 'chain', label: '打开店家公布的营养表', url: input.sourceUrl });
  if (input.dataset === 'fsanz-ausnut') links.push({ id: 'ausnut', label: '打开 FSANZ AUSNUT 资料库', url: FSANZ_AUSNUT_URL });
  if (input.overseasExternalId) {
    links.push({ id: 'usda-ref', label: '查看 USDA 海外对照页', url: usdaFoodUrl(input.overseasExternalId) });
  }
  return links;
}

export const NEARBY_TOPICS = [
  { id: 'restaurants', zh: '餐馆', en: 'Restaurants', query: 'restaurants' },
  { id: 'chinese', zh: '中餐馆', en: 'Chinese restaurants', query: 'Chinese restaurant' },
  { id: 'cafe', zh: '咖啡', en: 'Cafes', query: 'cafe' },
  { id: 'asian-grocery', zh: '亚超', en: 'Asian grocery', query: 'Asian grocery' },
  { id: 'woolworths', zh: 'Woolworths', en: 'Woolworths', query: 'Woolworths' },
  { id: 'coles', zh: 'Coles', en: 'Coles', query: 'Coles' },
  { id: 'aldi', zh: 'Aldi', en: 'Aldi', query: 'Aldi' },
] as const;

export type NearbyTopicId = (typeof NEARBY_TOPICS)[number]['id'];

export function nearbyMapLinks(place?: string) {
  const area = place?.trim() ?? '';
  return NEARBY_TOPICS.map((item) => {
    const query = nearbyQuery(item.query, area);
    return {
      id: item.id,
      zh: item.zh,
      en: item.en,
      query,
      google: googleMapsSearchUrl(query),
      apple: appleMapsSearchUrl(query),
      osm: openStreetMapSearchUrl(query),
    };
  });
}

export function supermarketSearchLinks(query: string): ExternalLink[] {
  const term = query.trim();
  return [
    { id: 'woolworths', label: 'Woolworths', url: woolworthsSearchUrl(term) },
    { id: 'coles', label: 'Coles', url: colesSearchUrl(term) },
    { id: 'aldi', label: 'Aldi', url: aldiSearchUrl(term) },
  ];
}

export function shoppingListShareText(
  items: { nameZh: string; nameEn: string; grams: number }[],
): string {
  return [
    '食衡购物清单',
    ...items.map((item) => {
      const name = item.nameEn || item.nameZh;
      return `- ${item.nameZh} ${Math.round(item.grams)}g\n  Woolworths: ${woolworthsSearchUrl(name)}\n  Coles: ${colesSearchUrl(name)}\n  Aldi: ${aldiSearchUrl(name)}`;
    }),
  ].join('\n');
}
