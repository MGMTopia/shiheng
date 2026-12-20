import * as Location from 'expo-location';
import { Platform } from 'react-native';
import { overpassQuery, parseOverpass, roundCoord, type Place } from '@/domain/places';

const ENDPOINTS = ['https://overpass-api.de/api/interpreter', 'https://overpass.private.coffee/api/interpreter', 'https://overpass.kumi.systems/api/interpreter'];

export type NearbyResult =
  | { ok: true; places: Place[]; origin: { lat: number; lon: number } }
  | { ok: false; reason: 'denied' | 'no-location' | 'network' };

/** Approximate location only (about 1 km); never stored. */
async function approxLocation(): Promise<{ lat: number; lon: number } | null> {
  const permission = await Location.requestForegroundPermissionsAsync();
  if (!permission.granted) return null;
  const recent = await Location.getLastKnownPositionAsync({ maxAge: 10 * 60 * 1000 }).catch(() => null);
  const position = recent ?? await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Low }).catch(() => null);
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
      // The public servers queue requests at busy times; 40 s answers are normal then.
      const json = await fetchWithTimeout(endpoint, query, 50000);
      if (!json || typeof json !== 'object' || !Array.isArray((json as { elements?: unknown }).elements)) throw new Error('not overpass json');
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
