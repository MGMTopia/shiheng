import * as Location from 'expo-location';
import { Platform } from 'react-native';
import { overpassQuery, parseOverpass, roundCoord, type Place } from '@/domain/places';

// The main server answers first; mirrors start only if it is slow, and the first valid reply wins.
// 2026-12-23: private.coffee and kumi.systems returned server error pages, maps.mail.ru answered slowly.
const PRIMARY_ENDPOINT = 'https://overpass-api.de/api/interpreter';
const MIRROR_ENDPOINTS = ['https://maps.mail.ru/osm/tools/overpass/api/interpreter', 'https://overpass.kumi.systems/api/interpreter', 'https://overpass.private.coffee/api/interpreter'];
const LOCATION_TIMEOUT_MS = 8000;
const MIRROR_DELAY_MS = 2000;
const MAP_TOTAL_TIMEOUT_MS = 15000;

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

async function queryOverpass(url: string, body: string, signal: AbortSignal): Promise<unknown> {
  const response = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
      Accept: 'application/json',
      // overpass-api.de refuses generic client names such as Android's default okhttp one. Browsers send
      // their own accepted name, and a custom one there would fail the cross-origin check.
      ...(Platform.OS === 'web' ? {} : { 'User-Agent': 'Shiheng/1.2 (personal nutrition diary)' }),
    },
    body: `data=${encodeURIComponent(body)}`,
    signal,
  });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  const json = await response.json() as { elements?: unknown; remark?: unknown } | null;
  if (!json || typeof json !== 'object') throw new Error('not overpass json');
  if (!Array.isArray(json.elements) || (!json.elements.length && json.remark)) throw new Error('empty or interrupted map query');
  return json;
}

/** Ask the main server, add mirrors after a short delay, and settle on the first valid answer. */
function raceOverpass(body: string): Promise<unknown | null> {
  const controller = new AbortController();
  return new Promise((resolve) => {
    let pending = 1 + MIRROR_ENDPOINTS.length;
    let done = false;
    const timers: ReturnType<typeof setTimeout>[] = [];
    const finish = (value: unknown | null) => {
      if (done) return;
      done = true;
      timers.forEach(clearTimeout);
      controller.abort();
      resolve(value);
    };
    const attempt = (url: string) => {
      if (done) return;
      queryOverpass(url, body, controller.signal).then(finish, () => {
        pending -= 1;
        if (pending === 0) finish(null);
      });
    };
    attempt(PRIMARY_ENDPOINT);
    timers.push(setTimeout(() => MIRROR_ENDPOINTS.forEach(attempt), MIRROR_DELAY_MS));
    timers.push(setTimeout(() => finish(null), MAP_TOTAL_TIMEOUT_MS));
  });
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
  const json = await raceOverpass(query);
  if (json) {
    const places = parseOverpass(json, origin.lat, origin.lon);
    cache = { key, at: Date.now(), places };
    return { ok: true, places, origin };
  }
  return { ok: false, reason: 'network' };
}

export type PlaceRef = { placeId: string; name: string; cuisineId?: string; chainId?: string };

/** The place picked on the restaurant screen, so the food page can remember the visit when it logs. */
let currentPlace: PlaceRef | null = null;
export function setCurrentPlace(place: PlaceRef | null) { currentPlace = place; }
export function getCurrentPlace(): PlaceRef | null { return currentPlace; }
