type LookupChoice = { onlineBarcodeLookup?: boolean };
type KeyedSettings = { apiKey: string };

/** Only an explicit stored boolean counts as a choice. Missing settings stay off. */
export function resolveOnlineBarcodeLookup(parsed: LookupChoice | null | undefined): boolean {
  return parsed?.onlineBarcodeLookup === true;
}

export function nativeSettingsPayload<T extends KeyedSettings>(settings: T): Omit<T, 'apiKey'> & { apiKey: '' } {
  return { ...settings, apiKey: '' };
}

export class NativeKeySaveError extends Error {
  constructor(message = 'Could not save the AI key to secure storage.') {
    super(message);
    this.name = 'NativeKeySaveError';
  }
}

export async function persistAiSettingsRecord<T extends KeyedSettings>(options: {
  settings: T;
  native: boolean;
  writeSecureKey: (apiKey: string) => Promise<boolean>;
  writeStoredSettings: (payload: string) => Promise<void>;
}): Promise<void> {
  if (options.native) {
    const saved = await options.writeSecureKey(options.settings.apiKey);
    if (!saved) throw new NativeKeySaveError();
    await options.writeStoredSettings(JSON.stringify(nativeSettingsPayload(options.settings)));
    return;
  }
  await options.writeStoredSettings(JSON.stringify(options.settings));
}
