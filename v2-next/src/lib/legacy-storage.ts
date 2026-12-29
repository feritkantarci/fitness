export interface LegacyClientHandoff {
  geminiApiKey: string | null;
  watchVault: Record<string, unknown> | null;
  tredictToken: string | null;
  intervalsToken: string | null;
  syncSeal: string | null;
  activeWorkoutDraft: Record<string, unknown> | null;
  excludedExerciseIds: string[];
  lastGeneratedWorkout: Record<string, unknown> | null;
}

const V1_GEMINI_KEY_PREFIX = 'celik_kodu_gemini_api_key_';
const V1_WATCH_VAULT_PREFIX = 'celik_garmin_watch_vault_v1_';
const V1_TREDICT_TOKEN_PREFIX = 'celik_garmin_tredict_token_';
const V1_INTERVALS_TOKEN_PREFIX = 'celik_garmin_intervals_token_';
const V1_CLOUD_SEAL_USER_STATE_PREFIX = 'celik_kodu_cloud_seal_user_state_';
const V1_CLOUD_SEAL_PREFIX = 'celik_kodu_cloud_seal_';
const V1_ACTIVE_STATE_PREFIX = 'celik_kodu_active_state_';
const V1_EXCLUDED_EXERCISES_KEY = 'celik_excluded_exercises';
const V1_LAST_WORKOUT_KEY = 'celik_kodu_last_generated_workout';

const PROTO_KEYS = new Set(['__proto__', 'constructor', 'prototype']);
const MAX_JSON_DEPTH = 20;

function normalizeUid(uid: unknown): string | null {
  if (typeof uid !== 'string') {
    return null;
  }
  const trimmed = uid.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function normalizeNonEmptyString(value: string | null | undefined): string | null {
  if (typeof value !== 'string') {
    return null;
  }
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

/**
 * Reads a key safely; distinguishes absent (`null`) from throwing storage (`undefined`).
 */
function safeGetItem(
  storage: Pick<Storage, 'getItem'> | null | undefined,
  key: string
): string | null | undefined {
  if (!storage || typeof storage.getItem !== 'function') {
    return undefined;
  }
  try {
    const val = storage.getItem(key);
    return typeof val === 'string' ? val : null;
  } catch {
    return undefined;
  }
}

function safeSetItem(
  storage: Pick<Storage, 'setItem'> | null | undefined,
  key: string,
  value: string
): boolean {
  if (!storage || typeof storage.setItem !== 'function') {
    return false;
  }
  try {
    storage.setItem(key, value);
    return true;
  } catch {
    return false;
  }
}

function sanitizeJsonValue(
  value: unknown,
  depth = 0,
  ancestors: WeakSet<object> = new WeakSet()
): unknown {
  if (value === null || typeof value !== 'object') {
    return value;
  }
  if (depth > MAX_JSON_DEPTH || ancestors.has(value)) {
    return Array.isArray(value) ? [] : undefined;
  }
  ancestors.add(value);
  try {
    if (Array.isArray(value)) {
      return value.map((item) => sanitizeJsonValue(item, depth + 1, ancestors));
    }
    const clean: Record<string, unknown> = {};
    for (const key of Object.keys(value)) {
      if (PROTO_KEYS.has(key)) {
        continue;
      }
      const next = sanitizeJsonValue((value as Record<string, unknown>)[key], depth + 1, ancestors);
      if (next !== undefined) {
        clean[key] = next;
      }
    }
    return clean;
  } finally {
    ancestors.delete(value);
  }
}

function safeParseRecord(raw: string | null | undefined): Record<string, unknown> | null {
  if (typeof raw !== 'string' || !raw.trim()) {
    return null;
  }
  try {
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
      return null;
    }
    return sanitizeJsonValue(parsed) as Record<string, unknown>;
  } catch {
    return null;
  }
}

function safeParseStringArray(
  raw: string | null | undefined
): { valid: boolean; items: string[] } {
  if (typeof raw !== 'string' || !raw.trim()) {
    return { valid: false, items: [] };
  }
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      return { valid: false, items: [] };
    }
    const seen = new Set<string>();
    const items: string[] = [];
    for (const entry of parsed) {
      if (typeof entry !== 'string') {
        continue;
      }
      const trimmed = entry.trim();
      if (trimmed.length > 0 && !seen.has(trimmed)) {
        seen.add(trimmed);
        items.push(trimmed);
      }
    }
    return { valid: true, items };
  } catch {
    return { valid: false, items: [] };
  }
}

function readFirstAvailableRaw(
  storage: Pick<Storage, 'getItem'> | null | undefined,
  keys: readonly string[]
): string | null | undefined {
  for (const key of keys) {
    const raw = safeGetItem(storage, key);
    if (typeof raw === 'string') {
      return raw;
    }
  }
  return null;
}

function readFirstAvailableNonEmptyString(
  storage: Pick<Storage, 'getItem'> | null | undefined,
  keys: readonly string[]
): string | null {
  for (const key of keys) {
    const normalized = normalizeNonEmptyString(safeGetItem(storage, key));
    if (normalized !== null) {
      return normalized;
    }
  }
  return null;
}

function readLegacyInternal(
  uid: string,
  storage: Pick<Storage, 'getItem'>
): { handoff: LegacyClientHandoff; hasValidV1Excluded: boolean } {
  const cleanUid = normalizeUid(uid);

  // Strictly UID-scoped reads prevent cross-account credential leakage on shared browsers.
  const geminiApiKey = cleanUid
    ? normalizeNonEmptyString(safeGetItem(storage, `${V1_GEMINI_KEY_PREFIX}${cleanUid}`))
    : null;
  const watchVault = cleanUid
    ? safeParseRecord(safeGetItem(storage, `${V1_WATCH_VAULT_PREFIX}${cleanUid}`))
    : null;
  const tredictToken = cleanUid
    ? normalizeNonEmptyString(safeGetItem(storage, `${V1_TREDICT_TOKEN_PREFIX}${cleanUid}`))
    : null;
  const intervalsToken = cleanUid
    ? normalizeNonEmptyString(safeGetItem(storage, `${V1_INTERVALS_TOKEN_PREFIX}${cleanUid}`))
    : null;
  const syncSeal = cleanUid
    ? readFirstAvailableNonEmptyString(storage, [
        `${V1_CLOUD_SEAL_USER_STATE_PREFIX}${cleanUid}`,
        `${V1_CLOUD_SEAL_PREFIX}${cleanUid}`,
      ])
    : null;

  const activeWorkoutDraft = cleanUid
    ? safeParseRecord(safeGetItem(storage, `${V1_ACTIVE_STATE_PREFIX}${cleanUid}`))
    : null;

  const excludedRaw = readFirstAvailableRaw(
    storage,
    cleanUid
      ? [`${V1_EXCLUDED_EXERCISES_KEY}_${cleanUid}`, V1_EXCLUDED_EXERCISES_KEY]
      : [V1_EXCLUDED_EXERCISES_KEY]
  );
  const parsedExcluded = safeParseStringArray(excludedRaw);

  const lastWorkoutRaw = readFirstAvailableRaw(
    storage,
    cleanUid
      ? [`${V1_LAST_WORKOUT_KEY}_${cleanUid}`, V1_LAST_WORKOUT_KEY]
      : [V1_LAST_WORKOUT_KEY]
  );
  const lastGeneratedWorkout = safeParseRecord(lastWorkoutRaw);

  return {
    handoff: {
      geminiApiKey,
      watchVault,
      tredictToken,
      intervalsToken,
      syncSeal,
      activeWorkoutDraft,
      excludedExerciseIds: parsedExcluded.items,
      lastGeneratedWorkout,
    },
    hasValidV1Excluded: parsedExcluded.valid,
  };
}

/**
 * Reads verified v1 `celik_*` localStorage keys in strict read-only mode.
 * Recovers cleanly from corrupt JSON, wrong value shapes, and throwing storage APIs.
 */
export function readLegacyClientHandoff(
  uid: string,
  storage: Pick<Storage, 'getItem'>
): LegacyClientHandoff {
  return readLegacyInternal(uid, storage).handoff;
}

/**
 * Copies verified v1 `celik_*` keys into the `v2:` namespace without mutating or deleting
 * any original v1 key. Target `v2:` keys that already exist are preserved untouched.
 */
export function migrateLegacyKeysNonDestructively(
  uid: string,
  storage: Pick<Storage, 'getItem' | 'setItem'>
): LegacyClientHandoff {
  const { handoff: legacy, hasValidV1Excluded } = readLegacyInternal(uid, storage);
  const cleanUid = normalizeUid(uid);
  if (!cleanUid) {
    return legacy;
  }

  const syncStringKey = (v2Key: string, legacyVal: string | null): string | null => {
    const existing = safeGetItem(storage, v2Key);
    if (existing === undefined) {
      return legacyVal;
    }
    if (existing !== null) {
      return normalizeNonEmptyString(existing);
    }
    if (legacyVal !== null) {
      safeSetItem(storage, v2Key, legacyVal);
    }
    return legacyVal;
  };

  const syncRecordKey = (
    v2Key: string,
    legacyVal: Record<string, unknown> | null
  ): Record<string, unknown> | null => {
    const existing = safeGetItem(storage, v2Key);
    if (existing === undefined) {
      return legacyVal;
    }
    if (existing !== null) {
      return safeParseRecord(existing);
    }
    if (legacyVal !== null) {
      safeSetItem(storage, v2Key, JSON.stringify(legacyVal));
    }
    return legacyVal;
  };

  const syncExcludedKey = (v2Key: string): string[] => {
    const existing = safeGetItem(storage, v2Key);
    if (existing === undefined) {
      return legacy.excludedExerciseIds;
    }
    if (existing !== null) {
      return safeParseStringArray(existing).items;
    }
    if (hasValidV1Excluded) {
      safeSetItem(storage, v2Key, JSON.stringify(legacy.excludedExerciseIds));
    }
    return legacy.excludedExerciseIds;
  };

  return {
    geminiApiKey: syncStringKey(`v2:gemini_api_key:${cleanUid}`, legacy.geminiApiKey),
    watchVault: syncRecordKey(`v2:legacy_watch_vault:${cleanUid}`, legacy.watchVault),
    tredictToken: syncStringKey(`v2:tredict_token:${cleanUid}`, legacy.tredictToken),
    intervalsToken: syncStringKey(`v2:intervals_token:${cleanUid}`, legacy.intervalsToken),
    syncSeal: syncStringKey(`v2:sync_seal:${cleanUid}`, legacy.syncSeal),
    activeWorkoutDraft: syncRecordKey(`v2:active_state:${cleanUid}`, legacy.activeWorkoutDraft),
    excludedExerciseIds: syncExcludedKey(`v2:excluded_exercises:${cleanUid}`),
    lastGeneratedWorkout: syncRecordKey(
      `v2:last_generated_workout:${cleanUid}`,
      legacy.lastGeneratedWorkout
    ),
  };
}
