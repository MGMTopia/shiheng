export type FoodPackSha256 = {
  'foods.db': string;
  /** Optional gzip/zip asset name → hash */
  [asset: string]: string;
};

export type FoodPackManifest = {
  id: string;
  version: string;
  title: string;
  titleEn?: string;
  description: string;
  descriptionEn?: string;
  foodCount: number;
  sha256: FoodPackSha256;
  licence: string;
  attribution: string;
  downloadUrlPattern: string;
  createdAt: string;
  assets: {
    foodsDb: string;
    manifest: string;
    archive?: string;
  };
  source?: {
    name: string;
    url: string;
    region?: string;
  };
  schema?: string;
  notes?: string[];
};

export type FoodPackInstallRecord = {
  id: string;
  version: string;
  enabled: boolean;
  installedAt: string;
  foodsDbSha256: string;
  databaseByHash?: true;
  foodCount: number;
  attribution: string;
  licence: string;
  title: string;
  titleEn?: string;
};

export type FoodPackInstallState = {
  packs: FoodPackInstallRecord[];
};

export type FoodPackVerifyResult =
  | { ok: true }
  | { ok: false; reason: 'sha256-mismatch' | 'missing-hash' };

export const FOOD_PACKS_STATE_KEY = '@shiheng/food-packs/v1';
export const FOOD_PACK_AU_SUPERMARKET_ID = 'pack-au-supermarket';

export function resolvePackAssetUrl(manifest: FoodPackManifest, asset: string): string {
  return manifest.downloadUrlPattern
    .replaceAll('{version}', manifest.version)
    .replaceAll('{asset}', asset);
}

/** GitHub `main` copy is the live catalog pointer so an old APK can discover a newer pack. */
export function packCatalogManifestUrl(packId: string): string {
  return `https://raw.githubusercontent.com/MGMTopia/shiheng/main/mobile/packs/${packId}/manifest.json`;
}

export function packManifestLookupUrls(packId: string, bundled: FoodPackManifest): string[] {
  const urls = [
    packCatalogManifestUrl(packId),
    resolvePackAssetUrl(bundled, bundled.assets?.manifest || 'manifest.json'),
  ];
  return [...new Set(urls.map((url) => url.trim()).filter(Boolean))];
}

/** Compare dotted pack versions (`1.0.2` > `1.0.0`). Non-numeric segments compare as strings. */
export function comparePackVersions(left: string, right: string): number {
  const parts = (value: string) => value.trim().replace(/^v/i, '').split(/[.+-]/);
  const a = parts(left);
  const b = parts(right);
  const n = Math.max(a.length, b.length);
  for (let i = 0; i < n; i += 1) {
    const rawA = a[i] ?? '0';
    const rawB = b[i] ?? '0';
    const numA = /^\d+$/.test(rawA) ? Number(rawA) : Number.NaN;
    const numB = /^\d+$/.test(rawB) ? Number(rawB) : Number.NaN;
    if (Number.isFinite(numA) && Number.isFinite(numB)) {
      if (numA !== numB) return numA < numB ? -1 : 1;
      continue;
    }
    if (rawA !== rawB) return rawA < rawB ? -1 : 1;
  }
  return 0;
}

export type PackRemoteCheck =
  | { status: 'current'; remote: FoodPackManifest }
  | { status: 'update'; remote: FoodPackManifest }
  | { status: 'replaced'; remote: FoodPackManifest };

export function classifyPackRemote(input: {
  installedVersion?: string;
  installedSha256?: string;
  remote: FoodPackManifest;
}): PackRemoteCheck {
  const { installedVersion, installedSha256, remote } = input;
  if (!installedVersion) return { status: 'update', remote };
  if (comparePackVersions(installedVersion, remote.version) < 0) return { status: 'update', remote };
  const remoteSha = remote.sha256['foods.db'];
  if (installedSha256 && remoteSha && installedSha256.toLowerCase() !== remoteSha.toLowerCase()) {
    return { status: 'replaced', remote };
  }
  return { status: 'current', remote };
}

/**
 * expo-sqlite's `defaultDatabaseDirectory` is a bare absolute path on Android/iOS
 * (e.g. `/data/.../files/SQLite`), while expo-file-system's `File`/`Directory`
 * require a scheme like `file://`. Passing the bare path makes `.exists` throw
 * `IllegalArgumentException: URI is not absolute`.
 */
export function toAbsoluteFileUri(pathOrUri: string): string {
  const trimmed = pathOrUri.trim();
  if (!trimmed) {
    throw new Error('Empty filesystem path');
  }
  if (/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(trimmed)) {
    return trimmed;
  }
  if (trimmed.startsWith('/')) {
    return `file://${trimmed}`;
  }
  throw new Error(`Filesystem path is not absolute: ${trimmed}`);
}

/** Ensures download targets are plain http(s) strings, never objects. */
export function assertHttpUrl(url: unknown): string {
  if (typeof url !== 'string' || !/^https?:\/\//i.test(url.trim())) {
    const preview = typeof url === 'string' ? url : Object.prototype.toString.call(url);
    throw new Error(`资料包下载地址无效（需要 http(s) 字符串）。Provided: ${preview}`);
  }
  return url.trim();
}

export function verifyPackSha256(actualHex: string, expectedHex: string | undefined): FoodPackVerifyResult {
  if (!expectedHex || !expectedHex.trim()) return { ok: false, reason: 'missing-hash' };
  if (actualHex.toLowerCase() !== expectedHex.toLowerCase()) return { ok: false, reason: 'sha256-mismatch' };
  return { ok: true };
}

export function emptyFoodPackInstallState(): FoodPackInstallState {
  return { packs: [] };
}

export function upsertPackRecord(state: FoodPackInstallState, record: FoodPackInstallRecord): FoodPackInstallState {
  const others = state.packs.filter((pack) => pack.id !== record.id);
  return { packs: [...others, record] };
}

export function removePackRecord(state: FoodPackInstallState, packId: string): FoodPackInstallState {
  return { packs: state.packs.filter((pack) => pack.id !== packId) };
}

export function setPackEnabled(state: FoodPackInstallState, packId: string, enabled: boolean): FoodPackInstallState {
  return {
    packs: state.packs.map((pack) => (pack.id === packId ? { ...pack, enabled } : pack)),
  };
}

export function enabledPackIds(state: FoodPackInstallState): string[] {
  return state.packs.filter((pack) => pack.enabled).map((pack) => pack.id);
}

/** Attribution rows shown in Settings when packs are enabled (ODbL / Open Food Facts). */
export function enabledPackAttributions(state: FoodPackInstallState): FoodPackInstallRecord[] {
  return state.packs.filter((pack) => pack.enabled && Boolean(pack.attribution?.trim()));
}

/**
 * Gate used before enable: wrong or missing sha256 must reject.
 * Install/enable services call this after hashing the on-disk foods.db.
 */
export function acceptPackEnable(actualFoodsDbSha256: string, expectedFoodsDbSha256: string | undefined): FoodPackVerifyResult {
  return verifyPackSha256(actualFoodsDbSha256, expectedFoodsDbSha256);
}

export function parseFoodPackInstallState(raw: string | null | undefined): FoodPackInstallState {
  if (!raw) return emptyFoodPackInstallState();
  try {
    const parsed = JSON.parse(raw) as { packs?: unknown };
    if (!parsed || !Array.isArray(parsed.packs)) return emptyFoodPackInstallState();
    const packs: FoodPackInstallRecord[] = [];
    for (const item of parsed.packs) {
      if (!item || typeof item !== 'object') continue;
      const row = item as Record<string, unknown>;
      if (typeof row.id !== 'string' || !row.id) continue;
      if (typeof row.version !== 'string' || !row.version) continue;
      if (typeof row.foodsDbSha256 !== 'string' || !row.foodsDbSha256) continue;
      packs.push({
        id: row.id,
        version: row.version,
        enabled: row.enabled === true,
        installedAt: typeof row.installedAt === 'string' ? row.installedAt : new Date(0).toISOString(),
        foodsDbSha256: row.foodsDbSha256,
        databaseByHash: row.databaseByHash === true && /^[a-f0-9]{64}$/i.test(row.foodsDbSha256) ? true : undefined,
        foodCount: typeof row.foodCount === 'number' && Number.isFinite(row.foodCount) ? row.foodCount : 0,
        attribution: typeof row.attribution === 'string' ? row.attribution : '',
        licence: typeof row.licence === 'string' ? row.licence : 'ODbL-1.0',
        title: typeof row.title === 'string' ? row.title : row.id,
        titleEn: typeof row.titleEn === 'string' ? row.titleEn : undefined,
      });
    }
    return { packs };
  } catch {
    return emptyFoodPackInstallState();
  }
}

export function parseFoodPackManifest(raw: string): FoodPackManifest | null {
  try {
    const parsed = JSON.parse(raw) as FoodPackManifest;
    if (!parsed || typeof parsed !== 'object') return null;
    if (typeof parsed.id !== 'string' || typeof parsed.version !== 'string') return null;
    if (!parsed.sha256 || typeof parsed.sha256['foods.db'] !== 'string') return null;
    if (typeof parsed.downloadUrlPattern !== 'string') return null;
    if (typeof parsed.attribution !== 'string') return null;
    return parsed;
  } catch {
    return null;
  }
}
