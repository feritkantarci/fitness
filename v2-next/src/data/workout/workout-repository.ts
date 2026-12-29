import { doc, getDoc, setDoc } from 'firebase/firestore';
import { getFirebaseServices } from '@/data/firebase/client';
import {
  MAX_WORKOUT_LOGS,
  V2_HISTORY_PREFIX,
} from '@/data/history/history-repository';
import { readDeviceKeys, type DeviceKeysStorage } from '@/data/local/device-keys';
import { getBaseExercises, resolveCanonicalExercise } from '@/domain/catalog/catalog';
import {
  getExerciseMetricMode,
  isExerciseBodyweight,
} from '@/domain/catalog/unit-classifier';
import { createBridgeCustoms } from '@/domain/customs/bridge-customs';
import { dropUndefinedKeys } from '@/domain/customs/drop-undefined';
import type { WatchActivityInput } from '@/domain/garmin/garmin-matcher';
import {
  calculateExerciseSetVolume,
  sortWorkoutLogsDesc,
  toSafeCloudSubDocId,
  type WorkoutLogRecord,
} from '@/domain/history/history-engine';
import {
  createRestTimerState,
  finalizeWorkoutDraftToLog,
  rememberExerciseWeightInMap,
  type ActiveWorkoutDraftState,
  type FinalizeWorkoutMeta,
  type WatchPushManifestBundle,
} from '@/domain/workout/workout-engine';
import {
  buildSafeUserStatePatch,
  stripForbiddenCloudSecrets,
} from '@/lib/non-destructive-merge';
import { assertCloudWriteAllowed, type WriteGuardConfig } from '@/lib/write-guard';

export const V2_ACTIVE_WORKOUT_PREFIX = 'v2:active_workout:';
export const V2_ACTIVE_WORKOUT_CLEARED_PREFIX = 'v2:active_workout_cleared:';
export const V2_LAST_WEIGHTS_PREFIX = 'v2:last_weights:';

const V1_ACTIVE_WORKOUT_KEY = 'celik_kodu_active_workout';
const V1_ACTIVE_WORKOUT_PREFIX = 'celik_kodu_active_workout_';
const V1_ACTIVE_STATE_PREFIX = 'celik_kodu_active_state_';
const V1_LAST_WEIGHTS_PREFIX = 'celik_kodu_last_weights_';
const V1_HISTORY_PREFIX = 'celik_kodu_history_';
const PROTO_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

export type WorkoutStorageLike = Pick<Storage, 'getItem'> &
  Partial<Pick<Storage, 'setItem' | 'removeItem'>>;

export interface WorkoutRepositoryDeps {
  storage?: WorkoutStorageLike | null;
  now?: () => number;
  setWorkoutItem(
    appUid: string,
    docId: string,
    payload: Record<string, unknown>
  ): Promise<void>;
  getUserStateDoc?(appUid: string): Promise<Record<string, unknown> | null>;
  setUserStateDoc?(
    appUid: string,
    patch: Record<string, unknown>,
    options?: { merge?: boolean }
  ): Promise<void>;
  fetchFn?: typeof fetch;
  apiBaseUrl?: string;
  writeGuardConfig?: WriteGuardConfig;
}

export interface CompleteWorkoutSessionResult {
  log: WorkoutLogRecord;
  logs: WorkoutLogRecord[];
  cloudSynced: boolean;
  shadowBlocked: boolean;
  warning?: string;
}

export interface PushWorkoutToWatchParams {
  bundle: WatchPushManifestBundle;
  idToken?: string | null;
  tredictToken?: string | null;
  intervalsToken?: string | null;
  dateKey?: string;
  saveManifestToCloud?: boolean;
  signal?: AbortSignal;
}

export type PushWorkoutToWatchResult =
  | {
      ok: true;
      provider: string;
      count: number;
      status: number;
    }
  | {
      ok: false;
      status: number;
      reason: string;
      error: string;
    };

export interface PullWatchActivitiesParams {
  idToken?: string | null;
  tredictToken?: string | null;
  intervalsToken?: string | null;
  days?: number;
  signal?: AbortSignal;
}

export type PullWatchActivitiesResult =
  | {
      ok: true;
      provider: string;
      activities: WatchActivityInput[];
      status: number;
    }
  | {
      ok: false;
      status: number;
      reason: string;
      error: string;
    };

function getBrowserStorage(explicit?: WorkoutStorageLike | null): WorkoutStorageLike | null {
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

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function safeParseJson<T>(raw: string | null | undefined): T | null {
  if (typeof raw !== 'string' || !raw.trim()) return null;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

function sanitizeLastWeightsMap(raw: unknown): Record<string, number> {
  if (!isRecord(raw)) return {};
  const out: Record<string, number> = {};
  for (const [k, v] of Object.entries(raw)) {
    if (PROTO_KEYS.has(k)) continue;
    const n = Number(v);
    if (Number.isFinite(n) && n > 0) {
      out[k] = n;
    }
  }
  return out;
}

function createCustomsForWorkout(now: () => number) {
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

function normalizeDraftShape(
  rawDraft: unknown,
  now: () => number
): ActiveWorkoutDraftState | null {
  if (!isRecord(rawDraft) || !isRecord(rawDraft.session)) return null;
  const customs = createCustomsForWorkout(now);
  const cleanSession = customs.sanitizeActiveSession(rawDraft.session);
  if (!cleanSession) return null;

  const { sanitized } = stripForbiddenCloudSecrets({
    ...rawDraft,
    session: cleanSession,
  });
  const cleaned = dropUndefinedKeys(sanitized) as Record<string, unknown>;
  const setsData = isRecord(cleaned.setsData)
    ? (cleaned.setsData as ActiveWorkoutDraftState['setsData'])
    : {};
  const schemeRest = Number(
    isRecord(cleanSession.scheme) ? cleanSession.scheme.rest ?? 45 : 45
  );

  return {
    session: cleanSession as unknown as ActiveWorkoutDraftState['session'],
    startTime: Number(cleaned.startTime) > 0 ? Number(cleaned.startTime) : now(),
    isPaused: Boolean(cleaned.isPaused),
    pausedAt: typeof cleaned.pausedAt === 'number' ? cleaned.pausedAt : null,
    totalPausedMs: Math.max(0, Number(cleaned.totalPausedMs) || 0),
    setsData,
    viewMode: cleaned.viewMode === 'list' ? 'list' : 'focus',
    focusIndex: Math.max(0, Math.trunc(Number(cleaned.focusIndex) || 0)),
    focusSetIndex:
      typeof cleaned.focusSetIndex === 'number' ? cleaned.focusSetIndex : null,
    restTimer: isRecord(cleaned.restTimer)
      ? {
          remainingSec: Math.max(0, Number(cleaned.restTimer.remainingSec) || 0),
          initialSec: Math.max(0, Number(cleaned.restTimer.initialSec) || schemeRest),
          isRunning: Boolean(cleaned.restTimer.isRunning),
          isDaylightRestActive: Boolean(cleaned.restTimer.isDaylightRestActive),
        }
      : createRestTimerState(schemeRest),
  };
}

function readLocalLogsList(
  storage: WorkoutStorageLike | null,
  cleanUid: string,
  now: () => number
): WorkoutLogRecord[] {
  if (!storage) return [];
  const v2Key = `${V2_HISTORY_PREFIX}${cleanUid}`;
  let raw = storage.getItem(v2Key);
  if (raw === null) {
    const legacy = storage.getItem(`${V1_HISTORY_PREFIX}${cleanUid}`);
    if (legacy !== null) {
      raw = legacy;
    }
  }
  const parsed = safeParseJson<unknown[]>(raw);
  if (!Array.isArray(parsed)) return [];
  const customs = createCustomsForWorkout(now);
  return sortWorkoutLogsDesc(
    customs.sanitizeWorkoutLogsList(parsed) as unknown as WorkoutLogRecord[],
    now()
  ).slice(0, MAX_WORKOUT_LOGS);
}

function writeLocalLogsList(
  storage: WorkoutStorageLike | null,
  cleanUid: string,
  logs: readonly WorkoutLogRecord[]
): void {
  if (!storage || typeof storage.setItem !== 'function') return;
  try {
    storage.setItem(`${V2_HISTORY_PREFIX}${cleanUid}`, JSON.stringify(logs));
  } catch {
    // Ignore storage quota errors.
  }
}

export function createWorkoutRepository(deps: WorkoutRepositoryDeps) {
  const now = deps.now ?? (() => Date.now());
  const fetchFn = deps.fetchFn ?? globalThis.fetch;
  const apiBaseUrl = (deps.apiBaseUrl ?? '').replace(/\/+$/, '');

  function readActiveWorkoutDraft(
    appUid: string,
    options: { storage?: WorkoutStorageLike | null } = {}
  ): ActiveWorkoutDraftState | null {
    const cleanUid = normalizeUid(appUid);
    if (!cleanUid) return null;
    const storage = getBrowserStorage(options.storage ?? deps.storage);
    if (!storage) return null;

    const v2Key = `${V2_ACTIVE_WORKOUT_PREFIX}${cleanUid}`;
    const v2Raw = storage.getItem(v2Key);
    if (v2Raw !== null) {
      return normalizeDraftShape(safeParseJson(v2Raw), now);
    }

    if (storage.getItem(`${V2_ACTIVE_WORKOUT_CLEARED_PREFIX}${cleanUid}`) === '1') {
      return null;
    }

    // Non-destructive read from v1 legacy keys without deleting or mutating any v1 key.
    const legacyCandidates = [
      `${V1_ACTIVE_WORKOUT_PREFIX}${cleanUid}`,
      V1_ACTIVE_WORKOUT_KEY,
      `${V1_ACTIVE_STATE_PREFIX}${cleanUid}`,
    ];
    for (const legacyKey of legacyCandidates) {
      const legacyRaw = storage.getItem(legacyKey);
      if (legacyRaw === null) continue;
      const normalized = normalizeDraftShape(safeParseJson(legacyRaw), now);
      if (normalized) {
        if (typeof storage.setItem === 'function') {
          try {
            storage.setItem(v2Key, JSON.stringify(normalized));
          } catch {
            // Ignore quota errors cleanly.
          }
        }
        return normalized;
      }
    }

    return null;
  }

  function saveActiveWorkoutDraft(
    appUid: string,
    draft: ActiveWorkoutDraftState,
    options: { storage?: WorkoutStorageLike | null } = {}
  ): ActiveWorkoutDraftState | null {
    const cleanUid = normalizeUid(appUid);
    if (!cleanUid) return null;
    const storage = getBrowserStorage(options.storage ?? deps.storage);
    const normalized = normalizeDraftShape(draft, now);
    if (!normalized) return null;

    if (storage && typeof storage.setItem === 'function') {
      try {
        storage.removeItem?.(`${V2_ACTIVE_WORKOUT_CLEARED_PREFIX}${cleanUid}`);
        storage.setItem(
          `${V2_ACTIVE_WORKOUT_PREFIX}${cleanUid}`,
          JSON.stringify(normalized)
        );
      } catch {
        // Ignore storage quota errors cleanly.
      }
    }
    return normalized;
  }

  function clearActiveWorkoutDraft(
    appUid: string,
    options: { storage?: WorkoutStorageLike | null } = {}
  ): void {
    const cleanUid = normalizeUid(appUid);
    if (!cleanUid) return;
    const storage = getBrowserStorage(options.storage ?? deps.storage);
    if (!storage) return;
    try {
      // Remove ONLY v2: key; legacy celik_* keys stay intact for safe v1 rollback.
      storage.removeItem?.(`${V2_ACTIVE_WORKOUT_PREFIX}${cleanUid}`);
      storage.setItem?.(`${V2_ACTIVE_WORKOUT_CLEARED_PREFIX}${cleanUid}`, '1');
    } catch {
      // Ignore storage errors.
    }
  }

  function readLastExerciseWeights(
    appUid: string,
    options: { storage?: WorkoutStorageLike | null } = {}
  ): Record<string, number> {
    const cleanUid = normalizeUid(appUid);
    if (!cleanUid) return {};
    const storage = getBrowserStorage(options.storage ?? deps.storage);
    if (!storage) return {};

    const v2Key = `${V2_LAST_WEIGHTS_PREFIX}${cleanUid}`;
    const v2Raw = storage.getItem(v2Key);
    if (v2Raw !== null) {
      return sanitizeLastWeightsMap(safeParseJson(v2Raw));
    }

    const legacyRaw = storage.getItem(`${V1_LAST_WEIGHTS_PREFIX}${cleanUid}`);
    if (legacyRaw !== null) {
      const parsed = sanitizeLastWeightsMap(safeParseJson(legacyRaw));
      if (typeof storage.setItem === 'function') {
        try {
          storage.setItem(v2Key, JSON.stringify(parsed));
        } catch {
          // Ignore quota errors.
        }
      }
      return parsed;
    }

    return {};
  }

  function updateLastExerciseWeightsFromLog(
    cleanUid: string,
    log: WorkoutLogRecord,
    storage: WorkoutStorageLike | null
  ): void {
    if (!storage || typeof storage.setItem !== 'function') return;
    let map = readLastExerciseWeights(cleanUid, { storage });
    for (const ex of log.exercises ?? []) {
      if (!ex || Number(ex.maxWeight) <= 0) continue;
      map = rememberExerciseWeightInMap(map, ex as never, ex.maxWeight);
    }
    try {
      storage.setItem(`${V2_LAST_WEIGHTS_PREFIX}${cleanUid}`, JSON.stringify(map));
    } catch {
      // Ignore storage quota errors.
    }
  }

  async function completeWorkoutSession(
    appUid: string,
    draft: ActiveWorkoutDraftState,
    meta: FinalizeWorkoutMeta & Record<string, unknown> = {},
    options: { storage?: WorkoutStorageLike | null; bodyweightKg?: number } = {}
  ): Promise<CompleteWorkoutSessionResult> {
    const cleanUid = normalizeUid(appUid);
    if (!cleanUid) {
      throw new Error('Antrenman tamamlamak için geçerli sporcu kimliği gerekli.');
    }

    const storage = getBrowserStorage(options.storage ?? deps.storage);
    const ts = meta.nowMs ?? now();
    const rawLog = finalizeWorkoutDraftToLog(
      draft.session,
      draft.setsData,
      { ...meta, nowMs: ts },
      { bodyweightKg: options.bodyweightKg }
    );

    // Strip any extra forbidden/secret keys from metadata before BridgeCustoms validation
    const customs = createCustomsForWorkout(now);
    const mergedRaw = { ...meta, ...rawLog };
    const customsList = customs.sanitizeWorkoutLogsList([mergedRaw]);
    const customsEntry = customsList[0];
    if (!customsEntry) {
      throw new Error('Antrenman kaydı Köprü Gümrüğü doğrulamasından geçemedi.');
    }

    const { sanitized } = stripForbiddenCloudSecrets(customsEntry);
    const cleanLog = dropUndefinedKeys(sanitized) as unknown as WorkoutLogRecord;

    // Persist local completion & history first so offline / Shadow Mode never loses user progress.
    const prevLogs = readLocalLogsList(storage, cleanUid, now);
    const nextLogs = sortWorkoutLogsDesc(
      [cleanLog, ...prevLogs.filter((l) => String(l.id) !== String(cleanLog.id))],
      ts
    ).slice(0, MAX_WORKOUT_LOGS);

    writeLocalLogsList(storage, cleanUid, nextLogs);
    updateLastExerciseWeightsFromLog(cleanUid, cleanLog, storage);
    clearActiveWorkoutDraft(cleanUid, { storage });

    // Enforce Shadow Mode guard before any cloud Firestore write.
    try {
      assertCloudWriteAllowed(cleanUid, 'workout-complete', deps.writeGuardConfig);
    } catch (err) {
      return {
        log: cleanLog,
        logs: nextLogs,
        cloudSynced: false,
        shadowBlocked: true,
        warning: err instanceof Error ? err.message : String(err),
      };
    }

    const docId = toSafeCloudSubDocId(cleanLog.id) || `log_${ts}`;
    const cloudPayload = dropUndefinedKeys(
      stripForbiddenCloudSecrets({
        ...cleanLog,
        deleted: false,
        clientUpdatedAt: ts,
      }).sanitized
    );

    await deps.setWorkoutItem(cleanUid, docId, cloudPayload);

    return {
      log: cleanLog,
      logs: nextLogs,
      cloudSynced: true,
      shadowBlocked: false,
    };
  }

  function resolveDeviceWatchTokens(
    appUid: string,
    explicit: { tredictToken?: string | null; intervalsToken?: string | null },
    storage: WorkoutStorageLike | null
  ): { tredictToken: string; intervalsToken: string } {
    const stored =
      storage && typeof (storage as DeviceKeysStorage).removeItem === 'function'
        ? readDeviceKeys(appUid, storage as DeviceKeysStorage)
        : storage
          ? readDeviceKeys(appUid, {
              getItem: (k) => storage.getItem(k),
              setItem: (k, v) => storage.setItem?.(k, v),
              removeItem: (k) => storage.removeItem?.(k),
            })
          : { tredictToken: '', intervalsToken: '' };

    return {
      tredictToken:
        typeof explicit.tredictToken === 'string' && explicit.tredictToken.trim()
          ? explicit.tredictToken.trim()
          : stored.tredictToken,
      intervalsToken:
        typeof explicit.intervalsToken === 'string' && explicit.intervalsToken.trim()
          ? explicit.intervalsToken.trim()
          : stored.intervalsToken,
    };
  }

  async function pushWorkoutToWatch(
    appUid: string,
    params: PushWorkoutToWatchParams,
    options: { storage?: WorkoutStorageLike | null } = {}
  ): Promise<PushWorkoutToWatchResult> {
    const cleanUid = normalizeUid(appUid);
    if (!cleanUid) {
      return {
        ok: false,
        status: 401,
        reason: 'missing_uid',
        error: 'Geçerli sporcu kimliği gerekli.',
      };
    }

    const storage = getBrowserStorage(options.storage ?? deps.storage);
    const { tredictToken, intervalsToken } = resolveDeviceWatchTokens(
      cleanUid,
      params,
      storage
    );

    if (!tredictToken && !intervalsToken) {
      return {
        ok: false,
        status: 401,
        reason: 'missing_token',
        error: 'Kullanıcı saat bağlantı anahtarı tanımlı değil.',
      };
    }

    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      'X-Client-Tz-Offset': String(new Date().getTimezoneOffset()),
    };
    const idToken = typeof params.idToken === 'string' ? params.idToken.trim() : '';
    if (idToken) {
      headers.Authorization = `Bearer ${idToken}`;
    }
    if (tredictToken) headers['X-Tredict-Token'] = tredictToken;
    if (intervalsToken) headers['X-Intervals-Token'] = intervalsToken;

    let resData: Record<string, unknown> | null = null;
    let status = 0;
    try {
      const res = await fetchFn(`${apiBaseUrl}/api/tredict/push-workout`, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          planPayload: params.bundle.planPayload,
          intervalsEvents: params.bundle.intervalsEvents,
        }),
        signal: params.signal,
      });
      status = res.status;
      resData = (await res.json().catch(() => null)) as Record<string, unknown> | null;
      if (!res.ok || !resData || resData.ok !== true) {
        return {
          ok: false,
          status,
          reason: String(resData?.reason || 'watch_push_failed'),
          error: String(resData?.error || `Saat gönderimi başarısız (HTTP ${status}).`),
        };
      }
    } catch (err) {
      return {
        ok: false,
        status: 0,
        reason: 'network_error',
        error: err instanceof Error ? err.message : 'Saat ağ bağlantısı kurulamadı.',
      };
    }

    if (
      params.saveManifestToCloud &&
      deps.getUserStateDoc &&
      deps.setUserStateDoc
    ) {
      try {
        assertCloudWriteAllowed(cleanUid, 'watch-manifest-save', deps.writeGuardConfig);
        const existingDoc = await deps.getUserStateDoc(cleanUid);
        const existingManifests = isRecord(existingDoc?.garminManifests)
          ? existingDoc.garminManifests
          : {};
        const key = params.dateKey || params.bundle.manifest.activityId || 'latest';
        const { patch } = buildSafeUserStatePatch(existingDoc ?? undefined, {
          garminManifests: {
            ...existingManifests,
            [key]: params.bundle.manifest,
          },
          updatedAt: now(),
        });
        const cleanPatch = dropUndefinedKeys(patch);
        if (Object.keys(cleanPatch).length > 0) {
          await deps.setUserStateDoc(cleanUid, cleanPatch, { merge: true });
        }
      } catch {
        // Non-fatal manifest sync failure or Shadow Mode block.
      }
    }

    return {
      ok: true,
      provider: String(resData.provider || 'tredict_live_calendar'),
      count: Number(resData.count ?? 1),
      status,
    };
  }

  async function pullWatchActivities(
    appUid: string,
    params: PullWatchActivitiesParams = {},
    options: { storage?: WorkoutStorageLike | null } = {}
  ): Promise<PullWatchActivitiesResult> {
    const cleanUid = normalizeUid(appUid);
    if (!cleanUid) {
      return {
        ok: false,
        status: 401,
        reason: 'missing_uid',
        error: 'Geçerli sporcu kimliği gerekli.',
      };
    }

    const storage = getBrowserStorage(options.storage ?? deps.storage);
    const { tredictToken, intervalsToken } = resolveDeviceWatchTokens(
      cleanUid,
      params,
      storage
    );

    if (!tredictToken && !intervalsToken) {
      return {
        ok: false,
        status: 401,
        reason: 'missing_token',
        error: 'Kullanıcı saat bağlantı anahtarı tanımlı değil.',
      };
    }

    const days = Math.min(90, Math.max(7, Number(params.days ?? 14)));
    const headers: Record<string, string> = {
      'X-Client-Tz-Offset': String(new Date().getTimezoneOffset()),
    };
    const idToken = typeof params.idToken === 'string' ? params.idToken.trim() : '';
    if (idToken) {
      headers.Authorization = `Bearer ${idToken}`;
    }
    if (tredictToken) headers['X-Tredict-Token'] = tredictToken;
    if (intervalsToken) headers['X-Intervals-Token'] = intervalsToken;

    try {
      const res = await fetchFn(`${apiBaseUrl}/api/tredict/activities?days=${days}`, {
        method: 'GET',
        headers,
        signal: params.signal,
      });
      const data = (await res.json().catch(() => null)) as Record<string, unknown> | null;
      if (!res.ok || !data || data.ok !== true) {
        return {
          ok: false,
          status: res.status,
          reason: String(data?.reason || 'watch_pull_failed'),
          error: String(data?.error || `Saat aktiviteleri alınamadı (HTTP ${res.status}).`),
        };
      }

      return {
        ok: true,
        provider: String(data.provider || 'tredict'),
        activities: Array.isArray(data.activities)
          ? (data.activities as WatchActivityInput[])
          : [],
        status: res.status,
      };
    } catch (err) {
      return {
        ok: false,
        status: 0,
        reason: 'network_error',
        error: err instanceof Error ? err.message : 'Saat ağ bağlantısı kurulamadı.',
      };
    }
  }

  return {
    readActiveWorkoutDraft,
    saveActiveWorkoutDraft,
    clearActiveWorkoutDraft,
    readLastExerciseWeights,
    completeWorkoutSession,
    pushWorkoutToWatch,
    pullWatchActivities,
  };
}

function createDefaultWorkoutDeps(): WorkoutRepositoryDeps {
  return {
    async setWorkoutItem(appUid: string, docId: string, payload: Record<string, unknown>) {
      const services = getFirebaseServices();
      if (!services) {
        throw new Error('Firebase istemcisi tarayıcı dışında başlatılamaz.');
      }
      const safeId = toSafeCloudSubDocId(docId);
      if (!safeId) throw new Error('Geçersiz antrenman alt belge kimliği.');
      await setDoc(doc(services.db, 'workout_logs', appUid, 'items', safeId), payload);
    },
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

export const workoutRepository = createWorkoutRepository(createDefaultWorkoutDeps());
