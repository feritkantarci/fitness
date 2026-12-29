import { doc, getDoc, setDoc } from 'firebase/firestore';
import { getFirebaseServices } from '@/data/firebase/client';
import type {
  MeasurementLogEntry,
  ScaleLogEntry,
} from '@/domain/analytics/analytics-engine';
import { createBridgeCustoms } from '@/domain/customs/bridge-customs';
import { dropUndefinedKeys } from '@/domain/customs/drop-undefined';
import { stripForbiddenCloudSecrets } from '@/lib/non-destructive-merge';
import { assertCloudWriteAllowed, type WriteGuardConfig } from '@/lib/write-guard';

export const MAX_METRIC_LOGS = 500;
export const V2_SCALE_LOGS_PREFIX = 'v2:scale_logs:';
export const V2_MEASUREMENT_LOGS_PREFIX = 'v2:measurement_logs:';

const V1_SCALE_PREFIX = 'celik_kodu_scale_';
const V1_MEASUREMENT_PREFIX = 'celik_kodu_measurements_';
const PROTO_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

export type StorageLike = Pick<Storage, 'getItem'> & Partial<Pick<Storage, 'setItem'>>;

export interface MetricsRepositoryDeps {
  storage?: StorageLike | null;
  now?: () => number;
  getScaleLogsDoc(appUid: string): Promise<Record<string, unknown> | null>;
  setScaleLogsDoc(appUid: string, payload: Record<string, unknown>): Promise<void>;
  getMeasurementLogsDoc(appUid: string): Promise<Record<string, unknown> | null>;
  setMeasurementLogsDoc(appUid: string, payload: Record<string, unknown>): Promise<void>;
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

function sortDescByDate<T extends { date?: string; timestamp?: number }>(
  logs: readonly T[]
): T[] {
  return [...logs].sort((a, b) => {
    const ta = new Date(a?.date || a?.timestamp || 0).getTime() || 0;
    const tb = new Date(b?.date || b?.timestamp || 0).getTime() || 0;
    return tb !== ta ? tb - ta : (Number(b?.timestamp) || 0) - (Number(a?.timestamp) || 0);
  });
}

function sanitizeScaleLogs(raw: unknown, now: () => number): ScaleLogEntry[] {
  const customs = createBridgeCustoms({ now });
  return sortDescByDate(
    customs.sanitizeScaleLogsList(raw).map((entry) => {
      const { sanitized } = stripForbiddenCloudSecrets(entry);
      return dropUndefinedKeys(sanitized) as unknown as ScaleLogEntry;
    })
  ).slice(0, MAX_METRIC_LOGS);
}

function sanitizeMeasurementLogs(raw: unknown, now: () => number): MeasurementLogEntry[] {
  const customs = createBridgeCustoms({ now });
  return sortDescByDate(
    customs.sanitizeMeasurementLogsList(raw).map((entry) => {
      const { sanitized } = stripForbiddenCloudSecrets(entry);
      return dropUndefinedKeys(sanitized) as unknown as MeasurementLogEntry;
    })
  ).slice(0, MAX_METRIC_LOGS);
}

function readLocalMetricLogs<T>(
  storage: StorageLike | null,
  v2Key: string,
  v1Key: string,
  sanitizer: (raw: unknown) => T[]
): T[] {
  if (!storage) return [];
  let raw = storage.getItem(v2Key);
  if (raw === null) {
    const legacyRaw = storage.getItem(v1Key);
    if (legacyRaw !== null) {
      raw = legacyRaw;
      if (typeof storage.setItem === 'function') {
        try {
          storage.setItem(v2Key, legacyRaw);
        } catch {
          // Ignore quota error.
        }
      }
    }
  }
  return sanitizer(safeParseJson(raw));
}

function writeLocalMetricLogs<T>(
  storage: StorageLike | null,
  v2Key: string,
  logs: readonly T[]
): void {
  if (!storage || typeof storage.setItem !== 'function') return;
  try {
    storage.setItem(v2Key, JSON.stringify(logs));
  } catch {
    // Ignore quota error.
  }
}

export function createMetricsRepository(deps: MetricsRepositoryDeps) {
  const now = deps.now ?? (() => Date.now());

  async function listScaleLogs(
    appUid: string,
    options: { storage?: StorageLike | null } = {}
  ): Promise<ScaleLogEntry[]> {
    const cleanUid = normalizeUid(appUid);
    if (!cleanUid) return [];

    const storage = getBrowserStorage(options.storage ?? deps.storage);
    const v2Key = `${V2_SCALE_LOGS_PREFIX}${cleanUid}`;
    const localLogs = readLocalMetricLogs(
      storage,
      v2Key,
      `${V1_SCALE_PREFIX}${cleanUid}`,
      (raw) => sanitizeScaleLogs(raw, now)
    );

    let cloudDoc: Record<string, unknown> | null = null;
    try {
      cloudDoc = await deps.getScaleLogsDoc(cleanUid);
    } catch {
      cloudDoc = null;
    }

    if (cloudDoc && Array.isArray(cloudDoc.logs)) {
      const cloudLogs = sanitizeScaleLogs(cloudDoc.logs, now);
      const map = new Map<string, ScaleLogEntry>();
      localLogs.forEach((l) => map.set(l.id, l));
      cloudLogs.forEach((l) => map.set(l.id, l));
      const merged = sortDescByDate(Array.from(map.values())).slice(0, MAX_METRIC_LOGS);
      writeLocalMetricLogs(storage, v2Key, merged);
      return merged;
    }

    writeLocalMetricLogs(storage, v2Key, localLogs);
    return localLogs;
  }

  async function addScaleLog(
    appUid: string,
    rawEntry: Record<string, unknown>,
    options: { storage?: StorageLike | null } = {}
  ): Promise<ScaleLogEntry[]> {
    const cleanUid = normalizeUid(appUid);
    if (!cleanUid) {
      throw new Error('Tartı kaydı eklemek için geçerli sporcu kimliği gerekli.');
    }

    assertCloudWriteAllowed(cleanUid, 'scale-log-add', deps.writeGuardConfig);

    const cleanEntry = sanitizeScaleLogs([rawEntry], now)[0];
    if (!cleanEntry) {
      throw new Error('Geçersiz tartı kaydı engellendi.');
    }

    const storage = getBrowserStorage(options.storage ?? deps.storage);
    const current = await listScaleLogs(cleanUid, { storage });
    const nextLogs = sortDescByDate([
      cleanEntry,
      ...current.filter((l) => l.date !== cleanEntry.date && l.id !== cleanEntry.id),
    ]).slice(0, MAX_METRIC_LOGS);

    const ts = now();
    const { sanitized } = stripForbiddenCloudSecrets({
      logs: nextLogs,
      clientUpdatedAt: ts,
      updatedAt: ts,
    });
    const cleanPayload = dropUndefinedKeys(sanitized);

    await deps.setScaleLogsDoc(cleanUid, cleanPayload);
    writeLocalMetricLogs(storage, `${V2_SCALE_LOGS_PREFIX}${cleanUid}`, nextLogs);
    return nextLogs;
  }

  async function deleteScaleLog(
    appUid: string,
    entryIdOrDate: string,
    options: { storage?: StorageLike | null } = {}
  ): Promise<ScaleLogEntry[]> {
    const cleanUid = normalizeUid(appUid);
    const targetKey = typeof entryIdOrDate === 'string' ? entryIdOrDate.trim() : '';
    if (!cleanUid || !targetKey || PROTO_KEYS.has(targetKey)) {
      throw new Error('Silinecek tartı kaydı kimliği geçersiz.');
    }

    assertCloudWriteAllowed(cleanUid, 'scale-log-delete', deps.writeGuardConfig);

    const storage = getBrowserStorage(options.storage ?? deps.storage);
    const current = await listScaleLogs(cleanUid, { storage });
    const nextLogs = current.filter((l) => l.id !== targetKey && l.date !== targetKey);

    const ts = now();
    const { sanitized } = stripForbiddenCloudSecrets({
      logs: nextLogs,
      clientUpdatedAt: ts,
      updatedAt: ts,
    });
    const cleanPayload = dropUndefinedKeys(sanitized);

    await deps.setScaleLogsDoc(cleanUid, cleanPayload);
    writeLocalMetricLogs(storage, `${V2_SCALE_LOGS_PREFIX}${cleanUid}`, nextLogs);
    return nextLogs;
  }

  async function listMeasurementLogs(
    appUid: string,
    options: { storage?: StorageLike | null } = {}
  ): Promise<MeasurementLogEntry[]> {
    const cleanUid = normalizeUid(appUid);
    if (!cleanUid) return [];

    const storage = getBrowserStorage(options.storage ?? deps.storage);
    const v2Key = `${V2_MEASUREMENT_LOGS_PREFIX}${cleanUid}`;
    const localLogs = readLocalMetricLogs(
      storage,
      v2Key,
      `${V1_MEASUREMENT_PREFIX}${cleanUid}`,
      (raw) => sanitizeMeasurementLogs(raw, now)
    );

    let cloudDoc: Record<string, unknown> | null = null;
    try {
      cloudDoc = await deps.getMeasurementLogsDoc(cleanUid);
    } catch {
      cloudDoc = null;
    }

    if (cloudDoc && Array.isArray(cloudDoc.logs)) {
      const cloudLogs = sanitizeMeasurementLogs(cloudDoc.logs, now);
      const map = new Map<string, MeasurementLogEntry>();
      localLogs.forEach((l) => map.set(l.id, l));
      cloudLogs.forEach((l) => map.set(l.id, l));
      const merged = sortDescByDate(Array.from(map.values())).slice(0, MAX_METRIC_LOGS);
      writeLocalMetricLogs(storage, v2Key, merged);
      return merged;
    }

    writeLocalMetricLogs(storage, v2Key, localLogs);
    return localLogs;
  }

  async function addMeasurementLog(
    appUid: string,
    rawEntry: Record<string, unknown>,
    options: { storage?: StorageLike | null } = {}
  ): Promise<MeasurementLogEntry[]> {
    const cleanUid = normalizeUid(appUid);
    if (!cleanUid) {
      throw new Error('Mezura kaydı eklemek için geçerli sporcu kimliği gerekli.');
    }

    assertCloudWriteAllowed(cleanUid, 'measurement-log-add', deps.writeGuardConfig);

    const cleanEntry = sanitizeMeasurementLogs([rawEntry], now)[0];
    if (!cleanEntry) {
      throw new Error('Geçersiz mezura kaydı engellendi.');
    }

    const storage = getBrowserStorage(options.storage ?? deps.storage);
    const current = await listMeasurementLogs(cleanUid, { storage });
    const nextLogs = sortDescByDate([
      cleanEntry,
      ...current.filter((l) => l.date !== cleanEntry.date && l.id !== cleanEntry.id),
    ]).slice(0, MAX_METRIC_LOGS);

    const ts = now();
    const { sanitized } = stripForbiddenCloudSecrets({
      logs: nextLogs,
      clientUpdatedAt: ts,
      updatedAt: ts,
    });
    const cleanPayload = dropUndefinedKeys(sanitized);

    await deps.setMeasurementLogsDoc(cleanUid, cleanPayload);
    writeLocalMetricLogs(storage, `${V2_MEASUREMENT_LOGS_PREFIX}${cleanUid}`, nextLogs);
    return nextLogs;
  }

  async function deleteMeasurementLog(
    appUid: string,
    entryIdOrDate: string,
    options: { storage?: StorageLike | null } = {}
  ): Promise<MeasurementLogEntry[]> {
    const cleanUid = normalizeUid(appUid);
    const targetKey = typeof entryIdOrDate === 'string' ? entryIdOrDate.trim() : '';
    if (!cleanUid || !targetKey || PROTO_KEYS.has(targetKey)) {
      throw new Error('Silinecek mezura kaydı kimliği geçersiz.');
    }

    assertCloudWriteAllowed(cleanUid, 'measurement-log-delete', deps.writeGuardConfig);

    const storage = getBrowserStorage(options.storage ?? deps.storage);
    const current = await listMeasurementLogs(cleanUid, { storage });
    const nextLogs = current.filter((l) => l.id !== targetKey && l.date !== targetKey);

    const ts = now();
    const { sanitized } = stripForbiddenCloudSecrets({
      logs: nextLogs,
      clientUpdatedAt: ts,
      updatedAt: ts,
    });
    const cleanPayload = dropUndefinedKeys(sanitized);

    await deps.setMeasurementLogsDoc(cleanUid, cleanPayload);
    writeLocalMetricLogs(storage, `${V2_MEASUREMENT_LOGS_PREFIX}${cleanUid}`, nextLogs);
    return nextLogs;
  }

  return {
    listScaleLogs,
    addScaleLog,
    deleteScaleLog,
    listMeasurementLogs,
    addMeasurementLog,
    deleteMeasurementLog,
  };
}

function createDefaultMetricsDeps(): MetricsRepositoryDeps {
  return {
    async getScaleLogsDoc(appUid: string) {
      const services = getFirebaseServices();
      if (!services) return null;
      const snap = await getDoc(doc(services.db, 'scale_logs', appUid));
      return snap.exists() ? (snap.data() as Record<string, unknown>) : null;
    },
    async setScaleLogsDoc(appUid: string, payload: Record<string, unknown>) {
      const services = getFirebaseServices();
      if (!services) {
        throw new Error('Firebase istemcisi tarayıcı dışında başlatılamaz.');
      }
      await setDoc(doc(services.db, 'scale_logs', appUid), payload);
    },
    async getMeasurementLogsDoc(appUid: string) {
      const services = getFirebaseServices();
      if (!services) return null;
      const snap = await getDoc(doc(services.db, 'measurement_logs', appUid));
      return snap.exists() ? (snap.data() as Record<string, unknown>) : null;
    },
    async setMeasurementLogsDoc(appUid: string, payload: Record<string, unknown>) {
      const services = getFirebaseServices();
      if (!services) {
        throw new Error('Firebase istemcisi tarayıcı dışında başlatılamaz.');
      }
      await setDoc(doc(services.db, 'measurement_logs', appUid), payload);
    },
  };
}

export const metricsRepository = createMetricsRepository(createDefaultMetricsDeps());
