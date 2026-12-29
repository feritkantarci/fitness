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
    const current = readExcludedIds(cleanUid, storage);
    const next = current.includes(cleanExId)
      ? current.filter((id) => id !== cleanExId)
      : sanitizeExcludedExerciseIds([...current, cleanExId]);

    const ts = now();
    writeV2ExcludedStorage(storage, cleanUid, next, ts);

    if (
      options.syncCloud !== false &&
      canUidWriteToCloud(cleanUid, deps.writeGuardConfig) &&
      deps.getUserStateDoc &&
      deps.setUserStateDoc
    ) {
      const existingDoc = await deps.getUserStateDoc(cleanUid);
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
