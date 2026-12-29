const SECRET_KEYS_LOWER = new Set([
  'password',
  'passwordhash',
  'salt',
  'geminiapikey',
  'apikey',
  'accesstoken',
  'refreshtoken',
  'clientsecret',
  'tredicttoken',
  'intervalstoken',
  'gcaltoken',
  'privatekey',
  'sealedtredict',
  'sealedintervals',
  'sealedgateway',
  'sealedaikey',
]);

// Non-secret user_profiles metadata fields allowed by config/firestore.rules:268.
const NON_SECRET_METADATA_KEYS_LOWER = new Set([
  'passwordstrengthlevel',
  'passwordupdatedat',
  'mustchangepassword',
]);

// Matches v1's secret key patterns from bridge-customs.js & profile-chief.js plus sealed/middle-word token forms.
const SECRET_KEY_PATTERN =
  /(password|passwd|pwd|(^|[_-])salt($|[_-])|api[_-]?key|gemini.*key|openai.*key|client[_-]?secret|private[_-]?key|access[_-]?token|refresh[_-]?token|tredict.*token|intervals.*token|gcal.*token|bearer.*token|id[_-]?token|sealed[_-]?(tredict|intervals|gateway|ai[_-]?key))/i;

const SECRET_VALUE_PATTERN = /^(AIza[0-9A-Za-z_-]{16,}|sk-[0-9A-Za-z_-]{16,})$/;

const PROTO_KEYS = new Set(['__proto__', 'constructor', 'prototype']);
const WATCH_VAULT_KEY = '__watchVault';
const GARMIN_MANIFESTS_KEY = 'garminManifests';
const MAX_DEPTH = 20;

function hasOwn(obj: object, key: string): boolean {
  return Object.prototype.hasOwnProperty.call(obj, key);
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    return false;
  }
  if (value instanceof Date || Object.prototype.toString.call(value) === '[object Date]') {
    return false;
  }
  const proto = Object.getPrototypeOf(value) as object | null;
  if (proto === Object.prototype || proto === null) {
    return true;
  }
  const protoProto = Object.getPrototypeOf(proto) as object | null;
  const ctor = (proto as { constructor?: { name?: unknown } }).constructor;
  return protoProto === null && ctor?.name === 'Object';
}

function isSensitiveKey(key: string): boolean {
  const lower = key.toLowerCase();
  if (NON_SECRET_METADATA_KEYS_LOWER.has(lower)) {
    return false;
  }
  return SECRET_KEYS_LOWER.has(lower) || SECRET_KEY_PATTERN.test(key);
}

function isSensitiveValue(value: unknown): boolean {
  return typeof value === 'string' && SECRET_VALUE_PATTERN.test(value.trim());
}

function joinPath(base: string, key: string): string {
  return base ? `${base}.${key}` : key;
}

function cloneWithoutStripping(
  value: unknown,
  depth = 0,
  ancestors: WeakSet<object> = new WeakSet()
): unknown {
  if (!value || typeof value !== 'object') {
    return value;
  }
  if (value instanceof Date || Object.prototype.toString.call(value) === '[object Date]') {
    return new Date((value as Date).getTime());
  }
  if (depth > MAX_DEPTH || ancestors.has(value)) {
    return Array.isArray(value) ? [] : undefined;
  }
  if (Array.isArray(value)) {
    ancestors.add(value);
    try {
      return value.map((item) => cloneWithoutStripping(item, depth + 1, ancestors));
    } finally {
      ancestors.delete(value);
    }
  }
  if (!isPlainObject(value)) {
    return value;
  }

  ancestors.add(value);
  try {
    const out: Record<string, unknown> = {};
    for (const key of Object.keys(value)) {
      if (PROTO_KEYS.has(key)) {
        continue;
      }
      const nextVal = value[key];
      if (nextVal === undefined) {
        continue;
      }
      const cloned = cloneWithoutStripping(nextVal, depth + 1, ancestors);
      if (cloned !== undefined) {
        out[key] = cloned;
      }
    }
    return out;
  } finally {
    ancestors.delete(value);
  }
}

function stripInternal(
  value: unknown,
  path: string,
  strippedKeys: string[],
  depth: number,
  ancestors: WeakSet<object>
): unknown {
  if (!value || typeof value !== 'object') {
    return value;
  }
  if (value instanceof Date || Object.prototype.toString.call(value) === '[object Date]') {
    return new Date((value as Date).getTime());
  }
  if (depth > MAX_DEPTH) {
    return Array.isArray(value) ? [] : {};
  }
  if (ancestors.has(value)) {
    return undefined;
  }

  if (Array.isArray(value)) {
    ancestors.add(value);
    try {
      const out: unknown[] = [];
      for (let i = 0; i < value.length; i++) {
        const item = value[i];
        const itemPath = `${path}[${i}]`;
        if (item === undefined) {
          continue;
        }
        if (isSensitiveValue(item)) {
          strippedKeys.push(itemPath);
          continue;
        }
        const cleaned = stripInternal(item, itemPath, strippedKeys, depth + 1, ancestors);
        if (cleaned !== undefined) {
          out.push(cleaned);
        }
      }
      return out;
    } finally {
      ancestors.delete(value);
    }
  }

  if (!isPlainObject(value)) {
    return value;
  }

  ancestors.add(value);
  try {
    const clean: Record<string, unknown> = {};
    for (const key of Object.keys(value)) {
      if (PROTO_KEYS.has(key)) {
        continue;
      }
      const entryPath = joinPath(path, key);
      const rawVal = value[key];

      if (isSensitiveKey(key) || isSensitiveValue(rawVal)) {
        strippedKeys.push(entryPath);
        continue;
      }
      if (rawVal === undefined) {
        continue;
      }
      const cleaned = stripInternal(rawVal, entryPath, strippedKeys, depth + 1, ancestors);
      if (cleaned !== undefined) {
        clean[key] = cleaned;
      }
    }
    return clean;
  } finally {
    ancestors.delete(value);
  }
}

function isDeepEqual(
  a: unknown,
  b: unknown,
  depth = 0
): boolean {
  if (Object.is(a, b)) {
    return true;
  }
  if (depth > MAX_DEPTH || !a || !b || typeof a !== 'object' || typeof b !== 'object') {
    return false;
  }
  const aIsDate = a instanceof Date || Object.prototype.toString.call(a) === '[object Date]';
  const bIsDate = b instanceof Date || Object.prototype.toString.call(b) === '[object Date]';
  if (aIsDate || bIsDate) {
    return aIsDate && bIsDate && Object.is((a as Date).getTime(), (b as Date).getTime());
  }
  if (Array.isArray(a) || Array.isArray(b)) {
    if (!Array.isArray(a) || !Array.isArray(b) || a.length !== b.length) {
      return false;
    }
    for (let i = 0; i < a.length; i++) {
      if (!isDeepEqual(a[i], b[i], depth + 1)) {
        return false;
      }
    }
    return true;
  }
  if (!isPlainObject(a) || !isPlainObject(b)) {
    return false;
  }
  const aKeys = Object.keys(a).filter((k) => !PROTO_KEYS.has(k));
  const bKeys = Object.keys(b).filter((k) => !PROTO_KEYS.has(k));
  if (aKeys.length !== bKeys.length) {
    return false;
  }
  for (const key of aKeys) {
    if (!hasOwn(b, key) || !isDeepEqual(a[key], b[key], depth + 1)) {
      return false;
    }
  }
  return true;
}

/**
 * Recursively strips forbidden credentials, API keys, watch tokens, secret-shaped strings,
 * and prototype-pollution keys without mutating the input value.
 */
export function stripForbiddenCloudSecrets<T>(value: T): {
  sanitized: T;
  strippedKeys: string[];
} {
  const strippedKeys: string[] = [];
  const sanitized = stripInternal(value, '', strippedKeys, 0, new WeakSet()) as T;
  return { sanitized, strippedKeys };
}

/**
 * Drops any incoming v2 `__watchVault` write and re-attaches `existingManifests.__watchVault`
 * verbatim (deep-cloned) only when it already exists on `existingManifests`.
 */
export function preserveLegacyWatchVault(
  existingManifests: Record<string, unknown> | undefined,
  nextManifests: Record<string, unknown>
): Record<string, unknown> {
  const result: Record<string, unknown> = {};

  if (isPlainObject(nextManifests)) {
    for (const key of Object.keys(nextManifests)) {
      if (PROTO_KEYS.has(key) || key === WATCH_VAULT_KEY) {
        continue;
      }
      const nextVal = nextManifests[key];
      if (nextVal === undefined) {
        continue;
      }
      const cloned = cloneWithoutStripping(nextVal);
      if (cloned !== undefined) {
        result[key] = cloned;
      }
    }
  }

  if (
    isPlainObject(existingManifests) &&
    hasOwn(existingManifests, WATCH_VAULT_KEY) &&
    existingManifests[WATCH_VAULT_KEY] !== undefined
  ) {
    const preservedVault = cloneWithoutStripping(existingManifests[WATCH_VAULT_KEY]);
    if (preservedVault !== undefined) {
      result[WATCH_VAULT_KEY] = preservedVault;
    }
  }

  return result;
}

/**
 * Builds a minimal, sanitized merge patch for `user_state/{uid}` containing only changed keys.
 * Never deletes untouched v1/Phase 8 fields (e.g. `mobilityTests`) and preserves legacy `__watchVault`.
 *
 * Callers MUST apply the returned patch with `setDoc(docRef, patch, { merge: true })`
 * (or preserve sibling map entries explicitly if using `updateDoc`).
 */
export function buildSafeUserStatePatch(
  existingDoc: Record<string, unknown> | undefined,
  partialUpdate: Record<string, unknown>
): { patch: Record<string, unknown>; strippedKeys: string[] } {
  if (!isPlainObject(partialUpdate)) {
    return { patch: {}, strippedKeys: [] };
  }

  const existing = isPlainObject(existingDoc) ? existingDoc : undefined;
  const { sanitized, strippedKeys } = stripForbiddenCloudSecrets(partialUpdate);
  const patch: Record<string, unknown> = {};

  for (const key of Object.keys(partialUpdate)) {
    if (PROTO_KEYS.has(key) || !hasOwn(sanitized, key)) {
      continue;
    }

    const rawVal = partialUpdate[key];
    const sanitizedVal = sanitized[key];
    let nextValue: unknown = sanitizedVal;

    if (key === GARMIN_MANIFESTS_KEY) {
      const existingManifests =
        existing && isPlainObject(existing[GARMIN_MANIFESTS_KEY])
          ? existing[GARMIN_MANIFESTS_KEY]
          : undefined;
      const hasLegacyVault =
        existingManifests !== undefined &&
        hasOwn(existingManifests, WATCH_VAULT_KEY) &&
        existingManifests[WATCH_VAULT_KEY] !== undefined;

      if (!isPlainObject(sanitizedVal)) {
        if (hasLegacyVault) {
          continue;
        }
      } else {
        if (hasOwn(sanitizedVal, WATCH_VAULT_KEY)) {
          strippedKeys.push(`${GARMIN_MANIFESTS_KEY}.${WATCH_VAULT_KEY}`);
        }
        const rawKeyCount = isPlainObject(rawVal)
          ? Object.keys(rawVal).filter((k) => !PROTO_KEYS.has(k)).length
          : 0;
        const remainingIncomingKeys = Object.keys(sanitizedVal).filter(
          (k) => !PROTO_KEYS.has(k) && k !== WATCH_VAULT_KEY
        );
        const hadStripped = strippedKeys.some(
          (k) =>
            k.startsWith(`${GARMIN_MANIFESTS_KEY}.`) ||
            k.startsWith(`${GARMIN_MANIFESTS_KEY}[`)
        );
        // Avoid emitting an empty or vault-only garminManifests map when all incoming entries were stripped.
        if (rawKeyCount > 0 && remainingIncomingKeys.length === 0 && hadStripped) {
          continue;
        }
        nextValue = preserveLegacyWatchVault(existingManifests, sanitizedVal);
      }
    } else if (
      isPlainObject(rawVal) &&
      Object.keys(rawVal).length > 0 &&
      isPlainObject(sanitizedVal) &&
      Object.keys(sanitizedVal).length === 0 &&
      strippedKeys.some((k) => k.startsWith(`${key}.`) || k.startsWith(`${key}[`))
    ) {
      // Avoid overwriting an existing valid object when every incoming child was stripped as a secret.
      continue;
    }

    if (existing && hasOwn(existing, key) && isDeepEqual(existing[key], nextValue)) {
      continue;
    }

    patch[key] = nextValue;
  }

  return { patch, strippedKeys };
}
