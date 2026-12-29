import { doc, getDoc, setDoc } from 'firebase/firestore';
import { getFirebaseServices } from '@/data/firebase/client';
import { dropUndefinedKeys } from '@/domain/customs/drop-undefined';
import {
  migrateLegacyKeysNonDestructively,
  readLegacyClientHandoff,
} from '@/lib/legacy-storage';
import { buildSafeUserStatePatch } from '@/lib/non-destructive-merge';
import {
  canUidWriteToCloud,
  type WriteGuardConfig,
} from '@/lib/write-guard';

export const MAX_EXCLUDED_EXERCISES = 1000;
export const V2_EXCLUDED_EXERCISES_PREFIX = 'v2:excluded_exercises:';
export const V2_EXCLUDED_EXERCISES_TS_PREFIX = 'v2:excluded_exercises_updated_at:';

const PROTO_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

export type StorageLike = Pick<Storage, 'getItem'> & Partial<Pick<Storage, 'setItem'>>;

export interface ExcludedExercisesRepositoryDeps {
  storage?: StorageLike | null;
  now?: () => number;
  getUserStateDoc?(appUid: string): Promise<Record<string, unknown> | null>;
  setUserStateDoc?(
    appUid: string,
    patch: Record<string, unknown>,
    options?: { merge?: boolean }
  ): Promise<void>;
  writeGuardConfig?: WriteGuardConfig;
}

function getBrowserStorage(explicit?: StorageLike | null): StorageLike | null {
  if (explicit !== undefined) return explicit;
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

function normalizeUid(appUid: unknown): string {
  return typeof appUid === 'string' ? appUid.trim() : '';
}

export function sanitizeExcludedExerciseIds(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of raw) {
    if (out.length >= MAX_EXCLUDED_EXERCISES) break;
    if (typeof item !== 'string') continue;
    const clean = item.trim();
    if (!clean || clean.length > 120 || PROTO_KEYS.has(clean) || seen.has(clean)) {
      continue;
    }
    seen.add(clean);
    out.push(clean);
  }
  return out;
}

function writeV2ExcludedStorage(
  storage: StorageLike | null,
  appUid: string,
  ids: readonly string[],
  updatedAt: number
): void {
  if (!storage || typeof storage.setItem !== 'function') return;
  try {
    storage.setItem(`${V2_EXCLUDED_EXERCISES_PREFIX}${appUid}`, JSON.stringify(ids));
    storage.setItem(`${V2_EXCLUDED_EXERCISES_TS_PREFIX}${appUid}`, String(updatedAt));
  } catch {
    // Ignore storage quota errors cleanly.
  }
}

function parseExcludedTimestamp(raw: unknown): number {
  if (typeof raw === 'number') {
    return Number.isFinite(raw) && raw > 0 ? raw : 0;
  }
  if (typeof raw === 'string') {
    const asNum = Number(raw);
    if (Number.isFinite(asNum) && asNum > 0) return asNum;
    const parsedDate = Date.parse(raw);
    return Number.isFinite(parsedDate) && parsedDate > 0 ? parsedDate : 0;
  }
  if (raw && typeof raw === 'object' && typeof (raw as { toMillis?: unknown }).toMillis === 'function') {
    const ms = Number((raw as { toMillis: () => number }).toMillis());
    return Number.isFinite(ms) && ms > 0 ? ms : 0;
  }
  return 0;
}

export function createExcludedExercisesRepository(
  deps: ExcludedExercisesRepositoryDeps = {}
) {
  const now = deps.now ?? (() => Date.now());

  function readExcludedIds(
    appUid: string,
    explicitStorage?: StorageLike | null
  ): string[] {
    const cleanUid = normalizeUid(appUid);
    if (!cleanUid) return [];
    const storage = getBrowserStorage(explicitStorage ?? deps.storage);
    if (!storage) return [];

    if (typeof storage.setItem === 'function') {
      const handoff = migrateLegacyKeysNonDestructively(
        cleanUid,
        storage as Pick<Storage, 'getItem' | 'setItem'>
      );
      return sanitizeExcludedExerciseIds(handoff.excludedExerciseIds);
    }

    const handoff = readLegacyClientHandoff(cleanUid, storage);
    return sanitizeExcludedExerciseIds(handoff.excludedExerciseIds);
  }

  async function hydrateExcludedIdsFromCloud(
    appUid: string,
    options: { storage?: StorageLike | null } = {}
  ): Promise<string[]> {
    const cleanUid = normalizeUid(appUid);
    if (!cleanUid) return [];

    const storage = getBrowserStorage(options.storage ?? deps.storage);
    const v2Key = `${V2_EXCLUDED_EXERCISES_PREFIX}${cleanUid}`;
    const v2TsKey = `${V2_EXCLUDED_EXERCISES_TS_PREFIX}${cleanUid}`;
    const hadV2KeyBefore = storage !== null && storage.getItem(v2Key) !== null;
    const localIds = readExcludedIds(cleanUid, storage);
    const localTs = storage ? parseExcludedTimestamp(storage.getItem(v2TsKey)) : 0;

    if (!deps.getUserStateDoc) {
      return localIds;
    }

    const cloudDoc = await deps.getUserStateDoc(cleanUid);
    if (!cloudDoc || !Array.isArray(cloudDoc.excludedExercises)) {
      return localIds;
    }

    const cloudIds = sanitizeExcludedExerciseIds(cloudDoc.excludedExercises);
    const cloudTs = parseExcludedTimestamp(cloudDoc.excludedExercisesUpdatedAt);

    if (!hadV2KeyBefore) {
      const seeded = sanitizeExcludedExerciseIds([...cloudIds, ...localIds]);
      writeV2ExcludedStorage(storage, cleanUid, seeded, cloudTs || now());
      return seeded;
    }

    if (cloudTs >= localTs && (cloudTs > 0 || localTs === 0)) {
      writeV2ExcludedStorage(storage, cleanUid, cloudIds, cloudTs || now());
      return cloudIds;
    }

    return localIds;
  }

  async function toggleExcludedExercise(
    appUid: string,
    exerciseId: string,
    options: { syncCloud?: boolean; storage?: StorageLike | null } = {}
  ): Promise<string[]> {
    const cleanUid = normalizeUid(appUid);
    const cleanExId = typeof exerciseId === 'string' ? exerciseId.trim() : '';
    if (!cleanUid || !cleanExId || cleanExId.length > 120 || PROTO_KEYS.has(cleanExId)) {
      return readExcludedIds(cleanUid, options.storage);
    }

    const storage = getBrowserStorage(options.storage ?? deps.storage);
    const v2Key = `${V2_EXCLUDED_EXERCISES_PREFIX}${cleanUid}`;
    const hadV2KeyBefore = storage !== null && storage.getItem(v2Key) !== null;
    const localCurrent = readExcludedIds(cleanUid, storage);

    let existingDoc: Record<string, unknown> | null = null;
    let cloudReadSucceeded = false;
    const shouldAttemptCloudRead =
      Boolean(deps.getUserStateDoc) &&
      (!hadV2KeyBefore ||
        (options.syncCloud !== false &&
          canUidWriteToCloud(cleanUid, deps.writeGuardConfig) &&
          Boolean(deps.setUserStateDoc)));

    if (shouldAttemptCloudRead && deps.getUserStateDoc) {
      try {
        existingDoc = await deps.getUserStateDoc(cleanUid);
        cloudReadSucceeded = true;
      } catch {
        cloudReadSucceeded = false;
      }
    }

    const baseIds =
      !hadV2KeyBefore &&
      cloudReadSucceeded &&
      existingDoc &&
      Array.isArray(existingDoc.excludedExercises)
        ? sanitizeExcludedExerciseIds([
            ...sanitizeExcludedExerciseIds(existingDoc.excludedExercises),
            ...localCurrent,
          ])
        : localCurrent;

    const next = baseIds.includes(cleanExId)
      ? baseIds.filter((id) => id !== cleanExId)
      : sanitizeExcludedExerciseIds([...baseIds, cleanExId]);

    const ts = now();
    writeV2ExcludedStorage(storage, cleanUid, next, ts);

    if (
      options.syncCloud !== false &&
      canUidWriteToCloud(cleanUid, deps.writeGuardConfig) &&
      deps.getUserStateDoc &&
      deps.setUserStateDoc &&
      cloudReadSucceeded
    ) {
      const { patch } = buildSafeUserStatePatch(existingDoc ?? undefined, {
        excludedExercises: next,
        excludedExercisesUpdatedAt: ts,
      });
      const cleanPatch = dropUndefinedKeys(patch);
      if (Object.keys(cleanPatch).length > 0) {
        await deps.setUserStateDoc(cleanUid, cleanPatch, { merge: true });
      }
    }

    return next;
  }

  return {
    readExcludedIds,
    hydrateExcludedIdsFromCloud,
    toggleExcludedExercise,
  };
}

function createDefaultExcludedDeps(): ExcludedExercisesRepositoryDeps {
  return {
    async getUserStateDoc(appUid: string) {
      const services = getFirebaseServices();
      if (!services) return null;
      const snap = await getDoc(doc(services.db, 'user_state', appUid));
      return snap.exists() ? (snap.data() as Record<string, unknown>) : null;
    },
    async setUserStateDoc(appUid, patch, options) {
      const services = getFirebaseServices();
      if (!services) {
        throw new Error('Firebase istemcisi tarayıcı dışında başlatılamaz.');
      }
      await setDoc(doc(services.db, 'user_state', appUid), patch, {
        merge: options?.merge ?? true,
      });
    },
  };
}

export const excludedExercisesRepository = createExcludedExercisesRepository(
  createDefaultExcludedDeps()
);
