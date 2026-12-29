import { collection, doc, getDoc, getDocs, setDoc } from 'firebase/firestore';
import { getFirebaseServices } from '@/data/firebase/client';
import { getBaseExercises, resolveCanonicalExercise } from '@/domain/catalog/catalog';
import {
  getExerciseMetricMode,
  isExerciseBodyweight,
} from '@/domain/catalog/unit-classifier';
import { createBridgeCustoms } from '@/domain/customs/bridge-customs';
import { dropUndefinedKeys } from '@/domain/customs/drop-undefined';
import {
  applyIncrementalWorkoutItemsFromCloud,
  calculateExerciseSetVolume,
  computeWorkoutLogsCloudDiff,
  mergeWorkoutLogCollections,
  sortWorkoutLogsDesc,
  toSafeCloudSubDocId,
  type WorkoutLogRecord,
} from '@/domain/history/history-engine';
import { stripForbiddenCloudSecrets } from '@/lib/non-destructive-merge';
import { assertCloudWriteAllowed, type WriteGuardConfig } from '@/lib/write-guard';

export const MAX_WORKOUT_LOGS = 500;
export const MAX_DELETED_WORKOUT_LOG_IDS = 250;
export const V2_HISTORY_PREFIX = 'v2:history:';
export const V2_DELETED_WORKOUT_LOGS_PREFIX = 'v2:deleted_workout_logs:';
export const V2_WORKOUT_ITEM_SIGS_PREFIX = 'v2:workout_item_sigs:';
export const V2_WORKOUT_PULL_AT_PREFIX = 'v2:workout_pull_at:';

const V1_HISTORY_PREFIX = 'celik_kodu_history_';
const V1_DELETED_LOGS_PREFIX = 'celik_kodu_deleted_logs_';
const PROTO_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

export type StorageLike = Pick<Storage, 'getItem'> & Partial<Pick<Storage, 'setItem'>>;

export interface HistoryRepositoryDeps {
  storage?: StorageLike | null;
  now?: () => number;
  getWorkoutItems(
    appUid: string
  ): Promise<Array<{ id: string; data: Record<string, unknown> }>>;
  setWorkoutItem(
    appUid: string,
    docId: string,
    payload: Record<string, unknown>
  ): Promise<void>;
  getWorkoutSummaryDoc(appUid: string): Promise<Record<string, unknown> | null>;
  setWorkoutSummaryDoc(appUid: string, payload: Record<string, unknown>): Promise<void>;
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

function safeParseJson<T>(raw: string | null | undefined): T | null {
  if (typeof raw !== 'string' || !raw.trim()) return null;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

function sanitizeDeletedIds(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of raw) {
    if (typeof item !== 'string') continue;
    const clean = item.trim();
    if (!clean || clean.length > 128 || PROTO_KEYS.has(clean) || seen.has(clean)) continue;
    seen.add(clean);
    out.push(clean);
  }
  return out.slice(-MAX_DELETED_WORKOUT_LOG_IDS);
}

function createCustomsForHistory(now: () => number) {
  const catalog = getBaseExercises();
  return createBridgeCustoms({
    now,
    resolveExercise: (ex) =>
      resolveCanonicalExercise(ex as never) as unknown as Record<string, unknown> | null,
    getMetricMode: (ex) => getExerciseMetricMode(ex as never, catalog),
    isBodyweight: (ex) => isExerciseBodyweight(ex as never, catalog),
    calculateSetVolume: (ex, weight, reps) =>
      calculateExerciseSetVolume(ex as never, weight, reps, 75, catalog),
  });
}

function sanitizeWorkoutLogs(
  rawLogs: unknown,
  now: () => number
): WorkoutLogRecord[] {
  const customs = createCustomsForHistory(now);
  const cleaned = customs.sanitizeWorkoutLogsList(rawLogs);
  return cleaned
    .map((entry) => {
      const { sanitized } = stripForbiddenCloudSecrets(entry);
      return dropUndefinedKeys(sanitized) as unknown as WorkoutLogRecord;
    })
    .slice(0, MAX_WORKOUT_LOGS);
}

function readLocalHistoryState(
  storage: StorageLike | null,
  appUid: string,
  now: () => number
): {
  logs: WorkoutLogRecord[];
  deletedIds: string[];
  sigs: Record<string, string>;
  pullAt: number;
} {
  if (!storage) {
    return { logs: [], deletedIds: [], sigs: {}, pullAt: 0 };
  }

  const v2HistKey = `${V2_HISTORY_PREFIX}${appUid}`;
  let rawLogs = storage.getItem(v2HistKey);
  if (rawLogs === null) {
    const legacyRaw = storage.getItem(`${V1_HISTORY_PREFIX}${appUid}`);
    if (legacyRaw !== null) {
      rawLogs = legacyRaw;
      if (typeof storage.setItem === 'function') {
        try {
          storage.setItem(v2HistKey, legacyRaw);
        } catch {
          // Ignore quota error.
        }
      }
    }
  }

  const v2DelKey = `${V2_DELETED_WORKOUT_LOGS_PREFIX}${appUid}`;
  let rawDeleted = storage.getItem(v2DelKey);
  if (rawDeleted === null) {
    const legacyDel = storage.getItem(`${V1_DELETED_LOGS_PREFIX}${appUid}`);
    if (legacyDel !== null) {
      rawDeleted = legacyDel;
      if (typeof storage.setItem === 'function') {
        try {
          storage.setItem(v2DelKey, legacyDel);
        } catch {
          // Ignore quota error.
        }
      }
    }
  }

  const deletedIds = sanitizeDeletedIds(safeParseJson(rawDeleted));
  const deletedSet = new Set(deletedIds);
  const logs = sortWorkoutLogsDesc(
    sanitizeWorkoutLogs(safeParseJson(rawLogs), now).filter(
      (l) =>
        !deletedSet.has(String(l.id)) &&
        !(l.garminActivityId && deletedSet.has(String(l.garminActivityId)))
    ),
    now()
  );

  const rawSigs = safeParseJson<Record<string, string>>(
    storage.getItem(`${V2_WORKOUT_ITEM_SIGS_PREFIX}${appUid}`)
  );
  const sigs =
    rawSigs && typeof rawSigs === 'object' && !Array.isArray(rawSigs) ? rawSigs : {};
  const pullAt = Number(storage.getItem(`${V2_WORKOUT_PULL_AT_PREFIX}${appUid}`) || 0) || 0;

  return { logs, deletedIds, sigs, pullAt };
}

function writeLocalHistoryState(
  storage: StorageLike | null,
  appUid: string,
  logs: readonly WorkoutLogRecord[],
  deletedIds?: readonly string[],
  sigs?: Readonly<Record<string, string>>,
  pullAt?: number
): void {
  if (!storage || typeof storage.setItem !== 'function') return;
  try {
    storage.setItem(`${V2_HISTORY_PREFIX}${appUid}`, JSON.stringify(logs));
    if (deletedIds !== undefined) {
      storage.setItem(`${V2_DELETED_WORKOUT_LOGS_PREFIX}${appUid}`, JSON.stringify(deletedIds));
    }
    if (sigs !== undefined) {
      storage.setItem(`${V2_WORKOUT_ITEM_SIGS_PREFIX}${appUid}`, JSON.stringify(sigs));
    }
    if (pullAt !== undefined) {
      storage.setItem(`${V2_WORKOUT_PULL_AT_PREFIX}${appUid}`, String(pullAt));
    }
  } catch {
    // Ignore storage quota errors cleanly.
  }
}

export function createHistoryRepository(deps: HistoryRepositoryDeps) {
  const now = deps.now ?? (() => Date.now());

  async function listWorkoutLogs(
    appUid: string,
    options: { storage?: StorageLike | null } = {}
  ): Promise<WorkoutLogRecord[]> {
    const cleanUid = normalizeUid(appUid);
    if (!cleanUid) return [];

    const storage = getBrowserStorage(options.storage ?? deps.storage);
    const localState = readLocalHistoryState(storage, cleanUid, now);

    let items: Array<{ id: string; data: Record<string, unknown> }> = [];
    try {
      items = await deps.getWorkoutItems(cleanUid);
    } catch {
      items = [];
    }

    if (items.length > 0) {
      const inc = applyIncrementalWorkoutItemsFromCloud(
        localState.logs,
        items,
        localState.sigs,
        localState.deletedIds,
        {
          nowMs: now(),
          lastPullAt: localState.pullAt,
          sanitizeLogs: (raw) => sanitizeWorkoutLogs(raw, now),
        }
      );
      writeLocalHistoryState(
        storage,
        cleanUid,
        inc.mergedLogs,
        inc.nextDeletedIds,
        inc.nextKnownSigs,
        inc.nextPullAt
      );
      return inc.mergedLogs;
    }

    let summaryDoc: Record<string, unknown> | null = null;
    try {
      summaryDoc = await deps.getWorkoutSummaryDoc(cleanUid);
    } catch {
      summaryDoc = null;
    }

    if (summaryDoc && Array.isArray(summaryDoc.logs)) {
      const cloudLogs = sanitizeWorkoutLogs(summaryDoc.logs, now);
      const merged = mergeWorkoutLogCollections(
        localState.logs,
        cloudLogs,
        localState.deletedIds,
        now()
      );
      writeLocalHistoryState(storage, cleanUid, merged.mergedLogs, localState.deletedIds);
      return merged.mergedLogs;
    }

    writeLocalHistoryState(storage, cleanUid, localState.logs);
    return localState.logs;
  }

  async function syncAndPersistWorkoutLogs(
    cleanUid: string,
    nextLogs: readonly WorkoutLogRecord[],
    deletedIds: readonly string[],
    sigs: Readonly<Record<string, string>>,
    storage: StorageLike | null
  ): Promise<WorkoutLogRecord[]> {
    const ts = now();
    const sortedSanitized = sortWorkoutLogsDesc(sanitizeWorkoutLogs(nextLogs, now), ts);
    const diff = computeWorkoutLogsCloudDiff(sortedSanitized, sigs, deletedIds, ts);
    const nextSigs: Record<string, string> = { ...sigs };

    for (const item of [...diff.upserts, ...diff.tombstones]) {
      const { sanitized } = stripForbiddenCloudSecrets(item.payload);
      const cleanPayload = dropUndefinedKeys(sanitized);
      await deps.setWorkoutItem(cleanUid, item.docId, cleanPayload);
      nextSigs[item.docId] = item.sig;
    }

    writeLocalHistoryState(storage, cleanUid, sortedSanitized, deletedIds, nextSigs, ts);
    return sortedSanitized;
  }

  async function upsertWorkoutLog(
    appUid: string,
    rawLog: Partial<WorkoutLogRecord>,
    options: { storage?: StorageLike | null } = {}
  ): Promise<WorkoutLogRecord[]> {
    const cleanUid = normalizeUid(appUid);
    if (!cleanUid) {
      throw new Error('Antrenman kaydetmek için geçerli sporcu kimliği gerekli.');
    }

    assertCloudWriteAllowed(cleanUid, 'workout-log-upsert', deps.writeGuardConfig);

    const storage = getBrowserStorage(options.storage ?? deps.storage);
    const localState = readLocalHistoryState(storage, cleanUid, now);

    const cleanedEntryList = sanitizeWorkoutLogs([rawLog], now);
    const cleanEntry = cleanedEntryList[0];
    if (!cleanEntry) {
      throw new Error('Geçersiz antrenman kaydı engellendi.');
    }

    const nextLogs = [
      cleanEntry,
      ...localState.logs.filter((l) => String(l.id) !== String(cleanEntry.id)),
    ];
    const nextDeleted = localState.deletedIds.filter(
      (d) => d !== String(cleanEntry.id) && d !== String(cleanEntry.garminActivityId || '')
    );

    return syncAndPersistWorkoutLogs(cleanUid, nextLogs, nextDeleted, localState.sigs, storage);
  }

  async function editWorkoutLog(
    appUid: string,
    logId: string,
    updater:
      | Partial<WorkoutLogRecord>
      | ((prev: WorkoutLogRecord) => WorkoutLogRecord),
    options: { storage?: StorageLike | null } = {}
  ): Promise<WorkoutLogRecord[]> {
    const cleanUid = normalizeUid(appUid);
    const cleanLogId = typeof logId === 'string' ? logId.trim() : '';
    if (!cleanUid || !cleanLogId || PROTO_KEYS.has(cleanLogId)) {
      throw new Error('Düzenlenecek antrenman kaydı kimliği geçersiz.');
    }

    assertCloudWriteAllowed(cleanUid, 'workout-log-edit', deps.writeGuardConfig);

    const storage = getBrowserStorage(options.storage ?? deps.storage);
    const localState = readLocalHistoryState(storage, cleanUid, now);
    const existing = localState.logs.find((l) => String(l.id) === cleanLogId);
    if (!existing) {
      throw new Error('Düzenlenecek antrenman kaydı bulunamadı.');
    }

    const ts = now();
    const candidate =
      typeof updater === 'function'
        ? updater(existing)
        : { ...existing, ...updater, id: existing.id };
    const updatedCandidate: WorkoutLogRecord = {
      ...candidate,
      id: existing.id,
      userEditedAt: ts,
    };

    const cleanedEntry = sanitizeWorkoutLogs([updatedCandidate], now)[0];
    if (!cleanedEntry) {
      throw new Error('Düzenlenen antrenman kaydı geçersiz.');
    }

    const nextLogs = localState.logs.map((l) =>
      String(l.id) === cleanLogId ? cleanedEntry : l
    );

    return syncAndPersistWorkoutLogs(
      cleanUid,
      nextLogs,
      localState.deletedIds,
      localState.sigs,
      storage
    );
  }

  async function deleteWorkoutLog(
    appUid: string,
    logId: string,
    options: { storage?: StorageLike | null } = {}
  ): Promise<WorkoutLogRecord[]> {
    const cleanUid = normalizeUid(appUid);
    const cleanLogId = typeof logId === 'string' ? logId.trim() : '';
    if (!cleanUid || !cleanLogId || PROTO_KEYS.has(cleanLogId)) {
      throw new Error('Silinecek antrenman kaydı kimliği geçersiz.');
    }

    assertCloudWriteAllowed(cleanUid, 'workout-log-delete', deps.writeGuardConfig);

    const storage = getBrowserStorage(options.storage ?? deps.storage);
    const localState = readLocalHistoryState(storage, cleanUid, now);
    const target = localState.logs.find((l) => String(l.id) === cleanLogId);

    const extraDel = [cleanLogId];
    if (target?.garminActivityId) extraDel.push(String(target.garminActivityId));
    const nextDeleted = sanitizeDeletedIds([...localState.deletedIds, ...extraDel]);
    const nextLogs = localState.logs.filter((l) => String(l.id) !== cleanLogId);

    return syncAndPersistWorkoutLogs(cleanUid, nextLogs, nextDeleted, localState.sigs, storage);
  }

  return {
    listWorkoutLogs,
    upsertWorkoutLog,
    editWorkoutLog,
    deleteWorkoutLog,
  };
}

function createDefaultHistoryDeps(): HistoryRepositoryDeps {
  return {
    async getWorkoutItems(appUid: string) {
      const services = getFirebaseServices();
      if (!services) return [];
      const snap = await getDocs(collection(services.db, 'workout_logs', appUid, 'items'));
      return snap.docs.map((d) => ({ id: d.id, data: d.data() as Record<string, unknown> }));
    },
    async setWorkoutItem(appUid: string, docId: string, payload: Record<string, unknown>) {
      const services = getFirebaseServices();
      if (!services) {
        throw new Error('Firebase istemcisi tarayıcı dışında başlatılamaz.');
      }
      const safeId = toSafeCloudSubDocId(docId);
      if (!safeId) throw new Error('Geçersiz antrenman alt belge kimliği.');
      await setDoc(doc(services.db, 'workout_logs', appUid, 'items', safeId), payload);
    },
    async getWorkoutSummaryDoc(appUid: string) {
      const services = getFirebaseServices();
      if (!services) return null;
      const snap = await getDoc(doc(services.db, 'workout_logs', appUid));
      return snap.exists() ? (snap.data() as Record<string, unknown>) : null;
    },
    async setWorkoutSummaryDoc(appUid: string, payload: Record<string, unknown>) {
      const services = getFirebaseServices();
      if (!services) {
        throw new Error('Firebase istemcisi tarayıcı dışında başlatılamaz.');
      }
      await setDoc(doc(services.db, 'workout_logs', appUid), payload);
    },
  };
}

export const historyRepository = createHistoryRepository(createDefaultHistoryDeps());
