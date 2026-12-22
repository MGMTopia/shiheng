/// <reference types="jest" />
import { findNearbyPlaces } from '@/services/nearby-places';

jest.mock('expo-location', () => ({
  Accuracy: { Low: 2 },
  requestForegroundPermissionsAsync: jest.fn(async () => ({ granted: true })),
  getForegroundPermissionsAsync: jest.fn(async () => ({ granted: true })),
  getLastKnownPositionAsync: jest.fn(async () => ({ coords: { latitude: -34.928, longitude: 138.601 } })),
  getCurrentPositionAsync: jest.fn(),
}));

const valid = { elements: [{ type: 'node', id: 1, lat: -34.928, lon: 138.6, tags: { amenity: 'restaurant', name: 'Test Noodle Bar' } }] };
const realFetch = globalThis.fetch;

function respond(body: unknown, status = 200) {
  return { ok: status < 400, status, json: async () => body } as Response;
}

/** A request that never answers until it is aborted, like a stalled map server. */
function stall(signal?: AbortSignal | null) {
  return new Promise<Response>((_, reject) => signal?.addEventListener('abort', () => reject(new Error('aborted'))));
}

afterEach(() => {
  globalThis.fetch = realFetch;
  jest.useRealTimers();
});

test('a stalled main map server is backed up by a mirror after the short delay', async () => {
  const calls: string[] = [];
  globalThis.fetch = jest.fn((url: RequestInfo | URL, init?: RequestInit) => {
    calls.push(String(url));
    if (String(url).includes('overpass-api.de')) return stall(init?.signal);
    if (String(url).includes('mail.ru')) return Promise.resolve(respond(valid));
    return Promise.resolve(respond('<html>error</html>', 200));
  }) as typeof fetch;

  const started = Date.now();
  const result = await findNearbyPlaces(1500);
  expect(result.ok).toBe(true);
  if (result.ok) expect(result.places.map((place) => place.name)).toEqual(['Test Noodle Bar']);
  expect(calls[0]).toContain('overpass-api.de');
  expect(Date.now() - started).toBeLessThan(5000);
});

test('when every map server fails the screen gets a network error instead of waiting forever', async () => {
  jest.useFakeTimers();
  globalThis.fetch = jest.fn((url: RequestInfo | URL, init?: RequestInit) => stall(init?.signal)) as typeof fetch;
  const pending = findNearbyPlaces(1600);
  await jest.advanceTimersByTimeAsync(15_100);
  await expect(pending).resolves.toEqual({ ok: false, reason: 'network' });
});

test('error pages from mirrors do not count as an answer', async () => {
  globalThis.fetch = jest.fn(async (url: RequestInfo | URL) => (
    String(url).includes('overpass-api.de') ? respond('Not Acceptable', 406) : respond('<html>error</html>')
  )) as typeof fetch;
  const result = await findNearbyPlaces(1700);
  expect(result).toEqual({ ok: false, reason: 'network' });
});
