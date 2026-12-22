import type { PlaceVisit } from '@/types/nutrition';

/**
 * Nearby eating places from OpenStreetMap (Overpass API), and how a place maps onto the
 * restaurant estimates: a cuisine for home-style estimates, or a chain whose own published
 * nutrition table is in the library. Pure functions only, so they can be tested offline.
 */

export type PlaceAmenity = 'restaurant' | 'fast_food' | 'cafe' | 'food_court';

export type Place = {
  id: string;
  name: string;
  nameZh?: string;
  amenity: PlaceAmenity;
  cuisines: string[];
  brand?: string;
  lat: number;
  lon: number;
  distanceM: number;
};

export type ChainId = 'mcdonalds' | 'hungry-jacks' | 'kfc' | 'subway' | 'gyg';

/** Coordinates leave the phone only rounded to about 100 m. */
export function roundCoord(value: number): number {
  return Math.round(value * 1000) / 1000;
}

export function overpassQuery(lat: number, lon: number, radiusM = 1200, limit = 80): string {
  const around = `around:${Math.round(radiusM)},${roundCoord(lat)},${roundCoord(lon)}`;
  return `[out:json][timeout:10];nwr["amenity"~"^(restaurant|fast_food|cafe|food_court)$"]["name"](${around});out center tags ${limit};`;
}

export function distanceMeters(aLat: number, aLon: number, bLat: number, bLon: number): number {
  const rad = Math.PI / 180;
  const dLat = (bLat - aLat) * rad;
  const dLon = (bLon - aLon) * rad;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(aLat * rad) * Math.cos(bLat * rad) * Math.sin(dLon / 2) ** 2;
  return 2 * 6371000 * Math.asin(Math.min(1, Math.sqrt(h)));
}

type OverpassElement = {
  type?: string; id?: number; lat?: number; lon?: number;
  center?: { lat?: number; lon?: number };
  tags?: Record<string, string>;
};

const AMENITIES: PlaceAmenity[] = ['restaurant', 'fast_food', 'cafe', 'food_court'];

export function parseOverpass(json: unknown, originLat: number, originLon: number): Place[] {
  const elements = (json && typeof json === 'object' && Array.isArray((json as { elements?: unknown }).elements))
    ? (json as { elements: OverpassElement[] }).elements : [];
  const seen = new Set<string>();
  const places: Place[] = [];
  for (const element of elements) {
    const tags = element.tags ?? {};
    const lat = element.lat ?? element.center?.lat;
    const lon = element.lon ?? element.center?.lon;
    const name = tags.name?.trim();
    const amenity = tags.amenity as PlaceAmenity;
    if (!name || typeof lat !== 'number' || typeof lon !== 'number' || !AMENITIES.includes(amenity)) continue;
    const id = `osm-${element.type ?? 'node'}-${element.id ?? `${lat},${lon}`}`;
    if (seen.has(id)) continue;
    seen.add(id);
    places.push({
      id,
      name,
      nameZh: tags['name:zh'] || tags['name:zh-Hans'] || undefined,
      amenity,
      cuisines: (tags.cuisine ?? '').split(/[;,]/).map((item) => item.trim().toLowerCase()).filter(Boolean),
      brand: tags.brand || undefined,
      lat,
      lon,
      distanceM: Math.round(distanceMeters(originLat, originLon, lat, lon)),
    });
  }
  return places.sort((a, b) => a.distanceM - b.distanceM);
}

const CHAIN_PATTERNS: [ChainId, RegExp][] = [
  ['mcdonalds', /mc\s?donald|麦当劳/i],
  ['hungry-jacks', /hungry\s?jack|burger king|汉堡王/i],
  ['kfc', /\bkfc\b|kentucky fried|肯德基/i],
  ['subway', /^subway\b|赛百味/i],
  ['gyg', /guzman|\bgyg\b/i],
];

export function chainIdForPlace(place: Pick<Place, 'name' | 'brand'>): ChainId | undefined {
  const text = `${place.brand ?? ''} ${place.name}`.trim();
  return CHAIN_PATTERNS.find(([, pattern]) => pattern.test(text))?.[0];
}

/** Which of the restaurant screen's cuisines an OSM place most likely serves. */
const CUISINE_MAP: [RegExp, string][] = [
  [/sichuan|szechuan|hunan|hot_?pot|chongqing/, 'sichuan'],
  [/cantonese|dim_?sum|hong_?kong|yum_?cha|chinese|cha_chaan_teng|taiwanese/, 'cantonese'],
  [/noodle|ramen|pho|lanzhou|udon|soba/, 'noodles'],
  [/dumpling|bao|xiaolongbao|breakfast|bakery/, 'dumplings'],
  [/japanese|sushi|izakaya|donburi|teriyaki/, 'japanese'],
  [/korean|thai|vietnamese|malaysian|indonesian|asian|laksa|indian|nepalese|filipino/, 'korean-sea'],
  [/burger|chicken|fried|pizza|kebab|fish_and_chips|american|mexican|sandwich|hot_dog|fast_food/, 'fastfood'],
  [/coffee|cafe|tea|bubble_tea|juice|brunch|australian|italian|french|mediterranean|greek/, 'cafe'],
];

export function cuisineIdForPlace(place: Pick<Place, 'cuisines' | 'amenity' | 'name'>): string | undefined {
  // The map is ordered most specific first, so "chinese;sichuan" reads as Sichuan.
  const tagged = CUISINE_MAP.find(([pattern]) => place.cuisines.some((cuisine) => pattern.test(cuisine)));
  if (tagged) return tagged[1];
  const name = place.name.toLowerCase();
  const byName = CUISINE_MAP.find(([pattern]) => pattern.test(name.replace(/\s+/g, '_')));
  if (byName) return byName[1];
  if (/[面粉]/.test(place.name)) return 'noodles';
  if (/[饺包]/.test(place.name)) return 'dumplings';
  if (/[川湘渝]|麻辣|火锅/.test(place.name)) return 'sichuan';
  if (place.amenity === 'cafe') return 'cafe';
  if (place.amenity === 'fast_food') return 'fastfood';
  return undefined;
}

export function formatDistance(meters: number): string {
  return meters < 1000 ? `${Math.max(10, Math.round(meters / 10) * 10)} m` : `${(meters / 1000).toFixed(1)} km`;
}

type Visit = PlaceVisit;

/**
 * Remember what was eaten where. A new visit counts once per 3 hours, so logging three dishes
 * at one dinner is one visit; each dish keeps its last portion and how often it was ordered.
 */
export function recordVisit(visits: Visit[], place: Pick<Visit, 'placeId' | 'name' | 'cuisineId' | 'chainId'>, foodId: string, servings: number, now: Date): Visit[] {
  const existing = visits.find((visit) => visit.placeId === place.placeId);
  const at = now.toISOString();
  if (!existing) {
    return [{ ...place, count: 1, lastAt: at, foods: [{ foodId, servings, count: 1 }] }, ...visits].slice(0, 60);
  }
  const newVisit = now.getTime() - new Date(existing.lastAt).getTime() > 3 * 60 * 60 * 1000;
  const known = existing.foods.find((food) => food.foodId === foodId);
  const foods = known
    ? existing.foods.map((food) => (food.foodId === foodId ? { ...food, servings, count: food.count + 1 } : food))
    : [...existing.foods, { foodId, servings, count: 1 }];
  const next: Visit = { ...existing, ...place, count: existing.count + (newVisit ? 1 : 0), lastAt: at, foods: foods.slice(-30) };
  return [next, ...visits.filter((visit) => visit.placeId !== place.placeId)];
}

/** Nearby places with the ones already visited first. */
export function rankPlaces(places: Place[], visits: Visit[]): (Place & { visit?: Visit })[] {
  const byId = new Map(visits.map((visit) => [visit.placeId, visit]));
  return places.map((place) => ({ ...place, visit: byId.get(place.id) }))
    .sort((a, b) => (a.visit ? 0 : 1) - (b.visit ? 0 : 1) || (b.visit?.count ?? 0) - (a.visit?.count ?? 0) || a.distanceM - b.distanceM);
}
