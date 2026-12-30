import { doc, getDoc, setDoc } from 'firebase/firestore';
import { getFirebaseServices } from '@/data/firebase/client';
import { getExerciseAnatomy } from '@/domain/biomechanics/biomechanics-engine';
import { getBaseExercises, resolveCanonicalExercise } from '@/domain/catalog/catalog';
import { dropUndefinedKeys } from '@/domain/customs/drop-undefined';
import {
  buildSafeUserStatePatch,
  stripForbiddenCloudSecrets,
} from '@/lib/non-destructive-merge';
import { assertCloudWriteAllowed, type WriteGuardConfig } from '@/lib/write-guard';

export const V2_WEEKLY_SCHEDULE_PREFIX = 'v2:weekly_schedule:';
export const V2_NEXT_WEEKLY_SCHEDULE_PREFIX = 'v2:next_weekly_schedule:';
export const V2_DATE_SCHEDULE_PREFIX = 'v2:date_schedule:';
export const V2_LAST_GENERATED_WORKOUT_PREFIX = 'v2:last_generated_workout:';
export const V2_LAST_GENERATED_WORKOUT_CLEARED_PREFIX = 'v2:last_generated_workout_cleared:';

const V1_WEEKLY_SCHEDULE_PREFIX = 'celik_kodu_weekly_schedule_';
const V1_NEXT_WEEKLY_SCHEDULE_PREFIX = 'celik_kodu_next_weekly_schedule_';
const V1_DATE_SCHEDULE_PREFIX = 'celik_kodu_date_schedule_';
const V1_LAST_GENERATED_KEY = 'celik_kodu_last_generated_workout';

const PROTO_KEYS = new Set(['__proto__', 'constructor', 'prototype']);
const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export type StorageLike = Pick<Storage, 'getItem'> &
  Partial<Pick<Storage, 'setItem' | 'removeItem'>>;

export interface ScheduleWorkoutExercise {
  id: string;
  name?: string;
  targetSets?: number;
  sets?: number;
  targetReps?: string | number;
  reps?: string | number;
  [key: string]: unknown;
}

export interface ScheduleCustomWorkout {
  id: string;
  title: string;
  exercises: ScheduleWorkoutExercise[];
  duration?: number;
  style?: string;
  [key: string]: unknown;
}

export interface ScheduleSlot {
  id?: string;
  title?: string;
  type?: string;
  desc?: string;
  rest?: boolean;
  updatedAt?: number;
  primarySubKeys?: string[];
  extraCardioSessions?: unknown[];
  exercises?: ScheduleWorkoutExercise[];
  customWorkout?: ScheduleCustomWorkout;
  [key: string]: unknown;
}

export type WeeklyScheduleMap = Record<string, ScheduleSlot>;
export type DateScheduleMap = Record<string, ScheduleSlot>;

export interface ScheduleStateSnapshot {
  weeklySchedule: WeeklyScheduleMap;
  nextWeeklySchedule: WeeklyScheduleMap;
  dateSchedule: DateScheduleMap;
  lastGeneratedWorkout: Record<string, unknown> | null;
}

export interface AiGenerateRequest {
  prompt: string;
  systemInstruction?: string;
  maxTokens?: number;
  idToken?: string | null;
  geminiApiKey?: string | null;
  signal?: AbortSignal;
}

export type AiGenerateResponse =
  | {
      ok: true;
      text: string;
      model: string;
      source: 'user_byok' | 'central_ai_bridge';
    }
  | {
      ok: false;
      status: number;
      layer: string;
      error: string;
    };

export interface AiStatusResponse {
  ok: boolean;
  configured: boolean;
  status: number;
}

export interface ScheduleRepositoryDeps {
  storage?: StorageLike | null;
  now?: () => number;
  getUserStateDoc(appUid: string): Promise<Record<string, unknown> | null>;
  setUserStateDoc(
    appUid: string,
    patch: Record<string, unknown>,
    options?: { merge?: boolean }
  ): Promise<void>;
  fetchFn?: typeof fetch;
  apiBaseUrl?: string;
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

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function safeParseRecord(raw: string | null | undefined): Record<string, unknown> | null {
  if (typeof raw !== 'string' || !raw.trim()) return null;
  try {
    const parsed: unknown = JSON.parse(raw);
    return isRecord(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

function extractPrimarySubKeysFromSlotExercises(exList: unknown[]): string[] {
  const catalog = getBaseExercises();
  const keys = new Set<string>();
  for (const rawEx of exList) {
    if (!isRecord(rawEx)) continue;
    const resolved = resolveCanonicalExercise(rawEx as never) ?? rawEx;
    const anat = getExerciseAnatomy(resolved as never, catalog);
    if (Array.isArray(anat.primarySubKeys) && anat.primarySubKeys.length > 0) {
      for (const pk of anat.primarySubKeys) {
        if (pk) keys.add(String(pk));
      }
    } else if (anat.subKey && anat.subKey !== 'general') {
      keys.add(String(anat.subKey));
    }
  }
  return Array.from(keys);
}

export function normalizeScheduleSlotSingleCopy(rawSlot: unknown): ScheduleSlot | null {
  if (!isRecord(rawSlot)) return null;
  const { sanitized } = stripForbiddenCloudSecrets(rawSlot);
  const copy = dropUndefinedKeys({ ...sanitized }) as ScheduleSlot;
  if (
    copy.customWorkout &&
    isRecord(copy.customWorkout) &&
    Array.isArray(copy.customWorkout.exercises)
  ) {
    delete copy.exercises;
  }
  return copy;
}

export function slimStaleCalendarDayEntry(
  dateStr: string,
  entry: unknown,
  refDayMs: number
): ScheduleSlot | null {
  const clean = normalizeScheduleSlotSingleCopy(entry);
  if (!clean) return null;
  if (!ISO_DATE_RE.test(String(dateStr || ''))) return clean;

  const refNum = Number(refDayMs) || Date.now();
  const refDt = new Date(refNum);
  const refIso = `${refDt.getUTCFullYear()}-${String(refDt.getUTCMonth() + 1).padStart(2, '0')}-${String(refDt.getUTCDate()).padStart(2, '0')}`;
  const refNoonUtcMs = Date.parse(`${refIso}T12:00:00Z`);
  const dayNoonUtcMs = Date.parse(`${dateStr}T12:00:00Z`);
  const isOlderThan7d =
    Number.isFinite(refNoonUtcMs) &&
    Number.isFinite(dayNoonUtcMs) &&
    refNoonUtcMs - dayNoonUtcMs > 7 * 86_400_000;
  if (!isOlderThan7d) return clean;

  const hadHeavyPayload = Boolean(clean.customWorkout || clean.exercises);
  const rawExList =
    clean.customWorkout && Array.isArray(clean.customWorkout.exercises)
      ? clean.customWorkout.exercises
      : Array.isArray(clean.exercises)
        ? clean.exercises
        : [];
  const primarySubKeys =
    Array.isArray(clean.primarySubKeys) && clean.primarySubKeys.length > 0
      ? Array.from(new Set(clean.primarySubKeys.map(String).filter(Boolean)))
      : extractPrimarySubKeysFromSlotExercises(rawExList);
  const prevTs = Number(clean.updatedAt || 0);

  const slim: ScheduleSlot = {
    type: String(clean.type || (clean.rest ? 'rest' : 'custom_generated')),
    title: String(
      clean.title ||
        clean.customWorkout?.title ||
        (clean.rest ? 'Dinlenme' : 'Antrenman')
    ),
    rest: Boolean(clean.rest),
    desc: String(clean.desc || ''),
    updatedAt: hadHeavyPayload ? Math.max(refNum, prevTs + 1) : prevTs || refNum,
  };
  if (clean.id) slim.id = String(clean.id);
  if (Array.isArray(clean.extraCardioSessions) && clean.extraCardioSessions.length > 0) {
    slim.extraCardioSessions = clean.extraCardioSessions;
  }
  if (primarySubKeys.length > 0) {
    slim.primarySubKeys = primarySubKeys;
  }
  return slim;
}

export function sanitizeWeeklyScheduleMap(raw: unknown): WeeklyScheduleMap {
  if (!isRecord(raw)) return {};
  const out: WeeklyScheduleMap = {};
  for (const [k, v] of Object.entries(raw)) {
    if (PROTO_KEYS.has(k) || !/^[0-6]$/.test(k)) continue;
    const norm = normalizeScheduleSlotSingleCopy(v);
    if (norm) out[k] = norm;
  }
  return out;
}

export function sanitizeDateScheduleMap(
  raw: unknown,
  refDayMs: number
): DateScheduleMap {
  if (!isRecord(raw)) return {};
  const out: DateScheduleMap = {};
  for (const [dateStr, v] of Object.entries(raw)) {
    if (PROTO_KEYS.has(dateStr) || !ISO_DATE_RE.test(dateStr)) continue;
    const slim = slimStaleCalendarDayEntry(dateStr, v, refDayMs);
    if (slim) out[dateStr] = slim;
  }
  return out;
}

function readLocalScheduleMap(
  storage: StorageLike | null,
  v2Key: string,
  v1Key: string
): Record<string, unknown> {
  if (!storage) return {};
  const v2Raw = storage.getItem(v2Key);
  if (v2Raw !== null) {
    return safeParseRecord(v2Raw) ?? {};
  }
  const v1Raw = storage.getItem(v1Key);
  if (v1Raw !== null) {
    const parsed = safeParseRecord(v1Raw);
    if (parsed && typeof storage.setItem === 'function') {
      try {
        storage.setItem(v2Key, JSON.stringify(parsed));
      } catch {
        // Ignore quota errors cleanly.
      }
    }
    return parsed ?? {};
  }
  return {};
}

function writeLocalJson(
  storage: StorageLike | null,
  key: string,
  value: unknown
): void {
  if (!storage || typeof storage.setItem !== 'function') return;
  try {
    storage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore quota errors cleanly.
  }
}

export function createScheduleRepository(deps: ScheduleRepositoryDeps) {
  const now = deps.now ?? (() => Date.now());
  const fetchFn = deps.fetchFn ?? globalThis.fetch;
  const apiBaseUrl = (deps.apiBaseUrl ?? '').replace(/\/+$/, '');

  function readLocalScheduleState(
    appUid: string,
    explicitStorage?: StorageLike | null
  ): ScheduleStateSnapshot {
    const cleanUid = normalizeUid(appUid);
    if (!cleanUid) {
      return {
        weeklySchedule: {},
        nextWeeklySchedule: {},
        dateSchedule: {},
        lastGeneratedWorkout: null,
      };
    }
    const storage = getBrowserStorage(explicitStorage ?? deps.storage);
    const refMs = now();

    const weeklyRaw = readLocalScheduleMap(
      storage,
      `${V2_WEEKLY_SCHEDULE_PREFIX}${cleanUid}`,
      `${V1_WEEKLY_SCHEDULE_PREFIX}${cleanUid}`
    );
    const nextWeeklyRaw = readLocalScheduleMap(
      storage,
      `${V2_NEXT_WEEKLY_SCHEDULE_PREFIX}${cleanUid}`,
      `${V1_NEXT_WEEKLY_SCHEDULE_PREFIX}${cleanUid}`
    );
    const dateRaw = readLocalScheduleMap(
      storage,
      `${V2_DATE_SCHEDULE_PREFIX}${cleanUid}`,
      `${V1_DATE_SCHEDULE_PREFIX}${cleanUid}`
    );

    let lastGeneratedWorkout: Record<string, unknown> | null = null;
    if (storage) {
      const v2LastKey = `${V2_LAST_GENERATED_WORKOUT_PREFIX}${cleanUid}`;
      const v2LastRaw = storage.getItem(v2LastKey);
      const isCleared =
        v2LastRaw === null &&
        storage.getItem(`${V2_LAST_GENERATED_WORKOUT_CLEARED_PREFIX}${cleanUid}`) === '1';
      const rawLast = isCleared
        ? null
        : (v2LastRaw ??
          storage.getItem(`${V1_LAST_GENERATED_KEY}_${cleanUid}`) ??
          storage.getItem(V1_LAST_GENERATED_KEY));
      const parsedLast = safeParseRecord(rawLast);
      if (parsedLast) {
        const { sanitized } = stripForbiddenCloudSecrets(parsedLast);
        lastGeneratedWorkout = dropUndefinedKeys(sanitized);
        if (v2LastRaw === null) {
          writeLocalJson(storage, v2LastKey, lastGeneratedWorkout);
        }
      }
    }

    return {
      weeklySchedule: sanitizeWeeklyScheduleMap(weeklyRaw),
      nextWeeklySchedule: sanitizeWeeklyScheduleMap(nextWeeklyRaw),
      dateSchedule: sanitizeDateScheduleMap(dateRaw, refMs),
      lastGeneratedWorkout,
    };
  }

  async function loadScheduleState(
    appUid: string,
    options: { storage?: StorageLike | null } = {}
  ): Promise<ScheduleStateSnapshot> {
    const cleanUid = normalizeUid(appUid);
    if (!cleanUid) {
      return {
        weeklySchedule: {},
        nextWeeklySchedule: {},
        dateSchedule: {},
        lastGeneratedWorkout: null,
      };
    }

    const storage = getBrowserStorage(options.storage ?? deps.storage);
    const localState = readLocalScheduleState(cleanUid, storage);

    let cloudDoc: Record<string, unknown> | null = null;
    try {
      cloudDoc = await deps.getUserStateDoc(cleanUid);
    } catch {
      cloudDoc = null;
    }

    if (!cloudDoc) return localState;

    const refMs = now();
    const cloudWeekly = sanitizeWeeklyScheduleMap(cloudDoc.weeklySchedule);
    const cloudNext = sanitizeWeeklyScheduleMap(cloudDoc.nextWeeklySchedule);
    const cloudDate = sanitizeDateScheduleMap(cloudDoc.dateSchedule, refMs);

    const mergedWeekly =
      Object.keys(cloudWeekly).length > 0 ? cloudWeekly : localState.weeklySchedule;
    const mergedNext =
      Object.keys(cloudNext).length > 0 ? cloudNext : localState.nextWeeklySchedule;
    const mergedDate =
      Object.keys(cloudDate).length > 0 ? cloudDate : localState.dateSchedule;

    writeLocalJson(storage, `${V2_WEEKLY_SCHEDULE_PREFIX}${cleanUid}`, mergedWeekly);
    writeLocalJson(storage, `${V2_NEXT_WEEKLY_SCHEDULE_PREFIX}${cleanUid}`, mergedNext);
    writeLocalJson(storage, `${V2_DATE_SCHEDULE_PREFIX}${cleanUid}`, mergedDate);

    return {
      weeklySchedule: mergedWeekly,
      nextWeeklySchedule: mergedNext,
      dateSchedule: mergedDate,
      lastGeneratedWorkout: localState.lastGeneratedWorkout,
    };
  }

  async function persistUserStateSchedules(
    appUid: string,
    action: string,
    partialUpdate: Record<string, unknown>,
    storage: StorageLike | null
  ): Promise<void> {
    assertCloudWriteAllowed(appUid, action, deps.writeGuardConfig);
    const ts = now();
    const existingDoc = await deps.getUserStateDoc(appUid);
    const { patch } = buildSafeUserStatePatch(existingDoc ?? undefined, {
      ...partialUpdate,
      updatedAt: ts,
      clientUpdatedAt: ts,
    });
    const cleanPatch = dropUndefinedKeys(patch);
    if (Object.keys(cleanPatch).length > 0) {
      await deps.setUserStateDoc(appUid, cleanPatch, { merge: true });
    }
    void storage;
  }

  async function saveWeeklySchedule(
    appUid: string,
    weeklySchedule: WeeklyScheduleMap,
    options: { storage?: StorageLike | null } = {}
  ): Promise<WeeklyScheduleMap> {
    const cleanUid = normalizeUid(appUid);
    if (!cleanUid) throw new Error('Geçersiz kullanıcı kimliği.');

    const cleanMap = sanitizeWeeklyScheduleMap(weeklySchedule);
    const storage = getBrowserStorage(options.storage ?? deps.storage);
    await persistUserStateSchedules(
      cleanUid,
      'weekly-schedule-save',
      { weeklySchedule: cleanMap },
      storage
    );
    writeLocalJson(storage, `${V2_WEEKLY_SCHEDULE_PREFIX}${cleanUid}`, cleanMap);
    return cleanMap;
  }

  async function saveNextWeeklySchedule(
    appUid: string,
    nextWeeklySchedule: WeeklyScheduleMap,
    options: { storage?: StorageLike | null } = {}
  ): Promise<WeeklyScheduleMap> {
    const cleanUid = normalizeUid(appUid);
    if (!cleanUid) throw new Error('Geçersiz kullanıcı kimliği.');

    const cleanMap = sanitizeWeeklyScheduleMap(nextWeeklySchedule);
    const storage = getBrowserStorage(options.storage ?? deps.storage);
    await persistUserStateSchedules(
      cleanUid,
      'next-weekly-schedule-save',
      { nextWeeklySchedule: cleanMap },
      storage
    );
    writeLocalJson(storage, `${V2_NEXT_WEEKLY_SCHEDULE_PREFIX}${cleanUid}`, cleanMap);
    return cleanMap;
  }

  async function saveDateScheduleMap(
    appUid: string,
    dateSchedule: DateScheduleMap,
    options: { storage?: StorageLike | null } = {}
  ): Promise<DateScheduleMap> {
    const cleanUid = normalizeUid(appUid);
    if (!cleanUid) throw new Error('Geçersiz kullanıcı kimliği.');

    const cleanMap = sanitizeDateScheduleMap(dateSchedule, now());
    const storage = getBrowserStorage(options.storage ?? deps.storage);
    await persistUserStateSchedules(
      cleanUid,
      'date-schedule-save',
      { dateSchedule: cleanMap },
      storage
    );
    writeLocalJson(storage, `${V2_DATE_SCHEDULE_PREFIX}${cleanUid}`, cleanMap);
    return cleanMap;
  }

  async function saveDateScheduleEntry(
    appUid: string,
    dateYmd: string,
    entry: ScheduleSlot,
    options: { storage?: StorageLike | null } = {}
  ): Promise<DateScheduleMap> {
    const cleanUid = normalizeUid(appUid);
    if (!cleanUid || !ISO_DATE_RE.test(String(dateYmd || ''))) {
      throw new Error('Geçersiz tarih veya kullanıcı kimliği.');
    }
    const storage = getBrowserStorage(options.storage ?? deps.storage);
    const current = readLocalScheduleState(cleanUid, storage).dateSchedule;
    const normEntry = slimStaleCalendarDayEntry(dateYmd, entry, now());
    const nextMap: DateScheduleMap = { ...current };
    if (normEntry) {
      nextMap[dateYmd] = normEntry;
    }
    return saveDateScheduleMap(cleanUid, nextMap, { storage });
  }

  function saveLastGeneratedWorkoutLocal(
    appUid: string,
    workout: Record<string, unknown>,
    options: { storage?: StorageLike | null } = {}
  ): Record<string, unknown> | null {
    const cleanUid = normalizeUid(appUid);
    if (!cleanUid || !isRecord(workout)) return null;
    const storage = getBrowserStorage(options.storage ?? deps.storage);
    const { sanitized } = stripForbiddenCloudSecrets(workout);
    const clean = dropUndefinedKeys(sanitized);
    try {
      storage?.removeItem?.(`${V2_LAST_GENERATED_WORKOUT_CLEARED_PREFIX}${cleanUid}`);
    } catch {
      // Ignore storage errors.
    }
    writeLocalJson(storage, `${V2_LAST_GENERATED_WORKOUT_PREFIX}${cleanUid}`, clean);
    return clean;
  }

  function clearLastGeneratedWorkoutLocal(
    appUid: string,
    options: { storage?: StorageLike | null } = {}
  ): void {
    const cleanUid = normalizeUid(appUid);
    if (!cleanUid) return;
    const storage = getBrowserStorage(options.storage ?? deps.storage);
    if (!storage) return;
    try {
      storage.removeItem?.(`${V2_LAST_GENERATED_WORKOUT_PREFIX}${cleanUid}`);
      storage.setItem?.(`${V2_LAST_GENERATED_WORKOUT_CLEARED_PREFIX}${cleanUid}`, '1');
    } catch {
      // Ignore storage errors.
    }
  }

  async function fetchAiStatus(): Promise<AiStatusResponse> {
    try {
      const res = await fetchFn(`${apiBaseUrl}/api/tredict/ai-status`, { method: 'GET' });
      const data = (await res.json().catch(() => null)) as { ok?: boolean; configured?: boolean } | null;
      return {
        ok: Boolean(res.ok && data?.ok),
        configured: Boolean(data?.configured),
        status: res.status,
      };
    } catch {
      return { ok: false, configured: false, status: 0 };
    }
  }

  async function requestAiGenerate(params: AiGenerateRequest): Promise<AiGenerateResponse> {
    const prompt = String(params.prompt || '').trim();
    if (!prompt) {
      return {
        ok: false,
        status: 400,
        layer: 'client',
        error: 'Prompt gerekli.',
      };
    }

    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    };
    const idToken = typeof params.idToken === 'string' ? params.idToken.trim() : '';
    if (idToken) {
      headers.Authorization = `Bearer ${idToken}`;
    }
    const geminiApiKey =
      typeof params.geminiApiKey === 'string' ? params.geminiApiKey.trim() : '';
    if (geminiApiKey) {
      headers['X-Gemini-Key'] = geminiApiKey;
    }

    const payload = dropUndefinedKeys({
      prompt,
      systemInstruction:
        typeof params.systemInstruction === 'string' && params.systemInstruction.trim()
          ? params.systemInstruction.trim()
          : undefined,
      maxTokens:
        typeof params.maxTokens === 'number' && Number.isFinite(params.maxTokens)
          ? Math.round(params.maxTokens)
          : undefined,
    });

    try {
      const res = await fetchFn(`${apiBaseUrl}/api/tredict/ai-generate`, {
        method: 'POST',
        headers,
        body: JSON.stringify(payload),
        signal: params.signal,
      });

      const data = (await res.json().catch(() => null)) as Record<string, unknown> | null;
      if (!res.ok || !data || data.ok !== true) {
        return {
          ok: false,
          status: res.status,
          layer: String(data?.layer || 'gemini-bridge'),
          error: String(data?.error || `Yapay zekâ isteği başarısız (HTTP ${res.status}).`),
        };
      }

      return {
        ok: true,
        text: String(data.text || ''),
        model: String(data.model || ''),
        source:
          data.source === 'user_byok' ? 'user_byok' : 'central_ai_bridge',
      };
    } catch (err) {
      return {
        ok: false,
        status: 0,
        layer: 'network',
        error: err instanceof Error ? err.message : 'Ağ hatası oluştu.',
      };
    }
  }

  return {
    readLocalScheduleState,
    loadScheduleState,
    saveWeeklySchedule,
    saveNextWeeklySchedule,
    saveDateScheduleMap,
    saveDateScheduleEntry,
    saveLastGeneratedWorkoutLocal,
    clearLastGeneratedWorkoutLocal,
    fetchAiStatus,
    requestAiGenerate,
  };
}

function createDefaultScheduleDeps(): ScheduleRepositoryDeps {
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

export const scheduleRepository = createScheduleRepository(createDefaultScheduleDeps());
