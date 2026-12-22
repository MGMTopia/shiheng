import * as Location from 'expo-location';
import { Platform } from 'react-native';
import { overpassQuery, parseOverpass, roundCoord, type Place } from '@/domain/places';

const ENDPOINTS = ['https://overpass-api.de/api/interpreter', 'https://overpass.private.coffee/api/interpreter', 'https://overpass.kumi.systems/api/interpreter'];
const LOCATION_TIMEOUT_MS = 8000;
const MAP_REQUEST_TIMEOUT_MS = 6000;

export type NearbyResult =
  | { ok: true; places: Place[]; origin: { lat: number; lon: number } }
  | { ok: false; reason: 'denied' | 'no-location' | 'network' };

async function currentPosition(): Promise<Location.LocationObject | null> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Low }),
      new Promise<null>((resolve) => { timer = setTimeout(() => resolve(null), LOCATION_TIMEOUT_MS); }),
    ]);
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

/** Request approximate location and round it before making a map query. */
async function approxLocation(): Promise<{ lat: number; lon: number } | null> {
  const permission = await Location.requestForegroundPermissionsAsync();
  if (!permission.granted) return null;
  const recent = await Location.getLastKnownPositionAsync({ maxAge: 10 * 60 * 1000 }).catch(() => null);
  const position = recent ?? await currentPosition();
  if (!position) return null;
  return { lat: roundCoord(position.coords.latitude), lon: roundCoord(position.coords.longitude) };
}

async function fetchWithTimeout(url: string, body: string, ms: number): Promise<unknown> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), ms);
  try {
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        Accept: 'application/json',
        // overpass-api.de refuses generic client names such as Android's default okhttp one. Browsers send
        // their own accepted name, and a custom one there would fail the cross-origin check.
        ...(Platform.OS === 'web' ? {} : { 'User-Agent': 'Shiheng/1.1 (personal nutrition diary)' }),
      },
      body: `data=${encodeURIComponent(body)}`,
      signal: controller.signal,
    });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    return await response.json();
  } finally {
    clearTimeout(timer);
  }
}

let cache: { key: string; at: number; places: Place[] } | null = null;

export async function findNearbyPlaces(radiusM = 1200): Promise<NearbyResult> {
  let origin: { lat: number; lon: number } | null;
  try {
    origin = await approxLocation();
  } catch {
    origin = null;
  }
  if (!origin) {
    const permission = await Location.getForegroundPermissionsAsync().catch(() => null);
    return { ok: false, reason: permission && !permission.granted ? 'denied' : 'no-location' };
  }
  const key = `${origin.lat},${origin.lon},${radiusM}`;
  if (cache && cache.key === key && Date.now() - cache.at < 15 * 60 * 1000) return { ok: true, places: cache.places, origin };
  const query = overpassQuery(origin.lat, origin.lon, radiusM);
  for (const endpoint of ENDPOINTS) {
    try {
      const json = await fetchWithTimeout(endpoint, query, MAP_REQUEST_TIMEOUT_MS);
      if (!json || typeof json !== 'object') throw new Error('not overpass json');
      const response = json as { elements?: unknown; remark?: unknown };
      if (!Array.isArray(response.elements) || (!response.elements.length && response.remark)) throw new Error('empty or interrupted map query');
      const places = parseOverpass(json, origin.lat, origin.lon);
      cache = { key, at: Date.now(), places };
      return { ok: true, places, origin };
    } catch {
      // try the next mirror
    }
  }
  return { ok: false, reason: 'network' };
}

export type PlaceRef = { placeId: string; name: string; cuisineId?: string; chainId?: string };

/** The place picked on the restaurant screen, so the food page can remember the visit when it logs. */
let currentPlace: PlaceRef | null = null;
export function setCurrentPlace(place: PlaceRef | null) { currentPlace = place; }
export function getCurrentPlace(): PlaceRef | null { return currentPlace; }
