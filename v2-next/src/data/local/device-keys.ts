import { migrateLegacyKeysNonDestructively } from '@/lib/legacy-storage';

export interface DeviceKeys {
  geminiApiKey: string;
  tredictToken: string;
  intervalsToken: string;
  hasLegacyWatchVault: boolean;
}

export interface DeviceKeysPatch {
  geminiApiKey?: string;
  tredictToken?: string;
  intervalsToken?: string;
}

export type DeviceKeysStorage = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

type ClearableField = keyof DeviceKeysPatch;

const V2_GEMINI_PREFIX = 'v2:gemini_api_key:';
const V2_TREDICT_PREFIX = 'v2:tredict_token:';
const V2_INTERVALS_PREFIX = 'v2:intervals_token:';
const V2_WATCH_VAULT_PREFIX = 'v2:legacy_watch_vault:';
const V2_CLEARED_SENTINEL_PREFIX = 'v2:device_keys_cleared:';

const V1_FIELD_PREFIX: Readonly<Record<ClearableField, string>> = {
  geminiApiKey: 'celik_kodu_gemini_api_key_',
  tredictToken: 'celik_garmin_tredict_token_',
  intervalsToken: 'celik_garmin_intervals_token_',
};

const V2_FIELD_PREFIX: Readonly<Record<ClearableField, string>> = {
  geminiApiKey: V2_GEMINI_PREFIX,
  tredictToken: V2_TREDICT_PREFIX,
  intervalsToken: V2_INTERVALS_PREFIX,
};

const CLEARABLE_FIELDS: readonly ClearableField[] = [
  'geminiApiKey',
  'tredictToken',
  'intervalsToken',
];

const VALID_CLEARABLE_FIELD_SET = new Set<string>(CLEARABLE_FIELDS);

export const EMPTY_DEVICE_KEYS: Readonly<DeviceKeys> = Object.freeze({
  geminiApiKey: '',
  tredictToken: '',
  intervalsToken: '',
  hasLegacyWatchVault: false,
});

function createEmptyDeviceKeys(): DeviceKeys {
  return {
    geminiApiKey: '',
    tredictToken: '',
    intervalsToken: '',
    hasLegacyWatchVault: false,
  };
}

function normalizeUid(uid: unknown): string | null {
  if (typeof uid !== 'string') {
    return null;
  }
  const trimmed = uid.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function normalizeString(value: string | null | undefined): string {
  return typeof value === 'string' ? value.trim() : '';
}

function getDefaultBrowserStorage(): DeviceKeysStorage | null {
  if (typeof window === 'undefined') {
    return null;
  }
  try {
    return window.localStorage ?? null;
  } catch {
    return null;
  }
}

function resolveStorage(
  storage?: DeviceKeysStorage | null
): DeviceKeysStorage | null {
  if (storage !== undefined) {
    return storage;
  }
  return getDefaultBrowserStorage();
}

function safeGetItem(
  storage: DeviceKeysStorage | null,
  key: string
): string | null {
  if (!storage || typeof storage.getItem !== 'function') {
    return null;
  }
  try {
    const val = storage.getItem(key);
    return typeof val === 'string' ? val : null;
  } catch {
    return null;
  }
}

function safeSetItem(
  storage: DeviceKeysStorage | null,
  key: string,
  value: string
): void {
  if (!storage || typeof storage.setItem !== 'function') {
    return;
  }
  try {
    storage.setItem(key, value);
  } catch {
    // Ignore storage quota / sandbox write errors without throwing.
  }
}

function safeRemoveItem(
  storage: DeviceKeysStorage | null,
  key: string
): void {
  if (!storage || typeof storage.removeItem !== 'function') {
    return;
  }
  try {
    storage.removeItem(key);
  } catch {
    // Ignore storage sandbox removal errors without throwing.
  }
}

function hasJsonObject(raw: string | null): boolean {
  if (typeof raw !== 'string' || !raw.trim()) {
    return false;
  }
  try {
    const parsed: unknown = JSON.parse(raw);
    return typeof parsed === 'object' && parsed !== null && !Array.isArray(parsed);
  } catch {
    return false;
  }
}

interface ClearedState {
  all: boolean;
  fields: Set<ClearableField>;
}

function readClearedState(
  storage: DeviceKeysStorage,
  cleanUid: string
): ClearedState {
  const raw = safeGetItem(storage, `${V2_CLEARED_SENTINEL_PREFIX}${cleanUid}`);
  if (raw === 'all') {
    return { all: true, fields: new Set<ClearableField>() };
  }
  if (!raw) {
    return { all: false, fields: new Set<ClearableField>() };
  }
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      return { all: false, fields: new Set<ClearableField>() };
    }
    const fields = new Set<ClearableField>();
    for (const item of parsed) {
      if (typeof item === 'string' && VALID_CLEARABLE_FIELD_SET.has(item)) {
        fields.add(item as ClearableField);
      }
    }
    return { all: false, fields };
  } catch {
    return { all: false, fields: new Set<ClearableField>() };
  }
}

function writeClearedFields(
  storage: DeviceKeysStorage,
  cleanUid: string,
  fields: Set<ClearableField>
): void {
  const sentinelKey = `${V2_CLEARED_SENTINEL_PREFIX}${cleanUid}`;
  if (fields.size === 0) {
    safeRemoveItem(storage, sentinelKey);
    return;
  }
  safeSetItem(storage, sentinelKey, JSON.stringify([...fields]));
}

function createFilteredLegacyStorage(
  storage: DeviceKeysStorage,
  cleanUid: string,
  clearedFields: Set<ClearableField>
): Pick<Storage, 'getItem' | 'setItem'> {
  const hiddenLegacyKeys = new Set<string>();
  for (const field of clearedFields) {
    hiddenLegacyKeys.add(`${V1_FIELD_PREFIX[field]}${cleanUid}`);
  }
  return {
    getItem(key: string): string | null {
      if (hiddenLegacyKeys.has(key)) {
        return null;
      }
      return storage.getItem(key);
    },
    setItem(key: string, value: string): void {
      storage.setItem(key, value);
    },
  };
}

/**
 * Reads device-only API/watch keys strictly from the `v2:` namespace for a single UID.
 * On first read (when not explicitly cleared), non-destructively inherits verified
 * UID-scoped v1 `celik_*` keys into `v2:` without deleting or mutating any v1 key.
 * Never touches Firestore or logs credential values.
 */
export function readDeviceKeys(
  uid: string,
  storage?: DeviceKeysStorage | null
): DeviceKeys {
  const cleanUid = normalizeUid(uid);
  const targetStorage = resolveStorage(storage);
  if (!cleanUid || !targetStorage) {
    return createEmptyDeviceKeys();
  }

  const cleared = readClearedState(targetStorage, cleanUid);
  if (cleared.all) {
    return {
      geminiApiKey: normalizeString(safeGetItem(targetStorage, `${V2_GEMINI_PREFIX}${cleanUid}`)),
      tredictToken: normalizeString(safeGetItem(targetStorage, `${V2_TREDICT_PREFIX}${cleanUid}`)),
      intervalsToken: normalizeString(
        safeGetItem(targetStorage, `${V2_INTERVALS_PREFIX}${cleanUid}`)
      ),
      hasLegacyWatchVault: hasJsonObject(
        safeGetItem(targetStorage, `${V2_WATCH_VAULT_PREFIX}${cleanUid}`)
      ),
    };
  }

  const migrationStorage =
    cleared.fields.size > 0
      ? createFilteredLegacyStorage(targetStorage, cleanUid, cleared.fields)
      : targetStorage;

  const handoff = migrateLegacyKeysNonDestructively(cleanUid, migrationStorage);

  return {
    geminiApiKey: cleared.fields.has('geminiApiKey') ? '' : normalizeString(handoff.geminiApiKey),
    tredictToken: cleared.fields.has('tredictToken') ? '' : normalizeString(handoff.tredictToken),
    intervalsToken: cleared.fields.has('intervalsToken')
      ? ''
      : normalizeString(handoff.intervalsToken),
    hasLegacyWatchVault: handoff.watchVault !== null,
  };
}

/**
 * Saves device-only keys strictly within the `v2:` namespace for a single UID.
 * Trims string values; removes only the `v2:` key when explicitly saved as empty string.
 * Never mutates or deletes any legacy `celik_*` key and never touches Firestore.
 */
export function saveDeviceKeys(
  uid: string,
  keys: DeviceKeysPatch,
  storage?: DeviceKeysStorage | null
): void {
  const cleanUid = normalizeUid(uid);
  const targetStorage = resolveStorage(storage);
  if (!cleanUid || !targetStorage || !keys || typeof keys !== 'object') {
    return;
  }

  const cleared = readClearedState(targetStorage, cleanUid);
  let clearedDirty = false;

  for (const field of CLEARABLE_FIELDS) {
    const rawValue = keys[field];
    if (rawValue === undefined) {
      continue;
    }
    const v2Key = `${V2_FIELD_PREFIX[field]}${cleanUid}`;
    const trimmed = normalizeString(rawValue);
    if (trimmed.length > 0) {
      safeSetItem(targetStorage, v2Key, trimmed);
      if (!cleared.all && cleared.fields.delete(field)) {
        clearedDirty = true;
      }
    } else {
      safeRemoveItem(targetStorage, v2Key);
      if (!cleared.all && !cleared.fields.has(field)) {
        cleared.fields.add(field);
        clearedDirty = true;
      }
    }
  }

  if (clearedDirty && !cleared.all) {
    writeClearedFields(targetStorage, cleanUid, cleared.fields);
  }
}

/**
 * Clears ONLY the `v2:` device keys for a single UID while leaving all legacy
 * `celik_*` keys untouched for safe v1 rollback. Records a `v2:` sentinel so
 * subsequent reads do not silently re-import cleared v1 credentials.
 */
export function clearDeviceKeys(
  uid: string,
  storage?: DeviceKeysStorage | null
): void {
  const cleanUid = normalizeUid(uid);
  const targetStorage = resolveStorage(storage);
  if (!cleanUid || !targetStorage) {
    return;
  }

  safeRemoveItem(targetStorage, `${V2_GEMINI_PREFIX}${cleanUid}`);
  safeRemoveItem(targetStorage, `${V2_TREDICT_PREFIX}${cleanUid}`);
  safeRemoveItem(targetStorage, `${V2_INTERVALS_PREFIX}${cleanUid}`);
  safeRemoveItem(targetStorage, `${V2_WATCH_VAULT_PREFIX}${cleanUid}`);
  safeSetItem(targetStorage, `${V2_CLEARED_SENTINEL_PREFIX}${cleanUid}`, 'all');
}
