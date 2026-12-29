import { describe, it, expect, vi } from 'vitest';
import {
  createHistoryRepository,
  type HistoryRepositoryDeps,
} from '@/data/history/history-repository';
import {
  createMetricsRepository,
  type MetricsRepositoryDeps,
} from '@/data/analytics/metrics-repository';

function createMemoryStorage(initial: Record<string, string> = {}): Storage {
  const map = new Map<string, string>(Object.entries(initial));
  return {
    get length() {
      return map.size;
    },
    clear() {
      map.clear();
    },
    getItem(key: string) {
      return map.has(key) ? (map.get(key) ?? null) : null;
    },
    key(index: number) {
      return [...map.keys()][index] ?? null;
    },
    removeItem(key: string) {
      map.delete(key);
    },
    setItem(key: string, value: string) {
      map.set(key, String(value));
    },
  };
}

describe('historyRepository', () => {
  function createFakeHistoryDeps(
    overrides: Partial<HistoryRepositoryDeps> = {},
    initialStorage: Record<string, string> = {}
  ) {
    const storage = createMemoryStorage(initialStorage);
    const currentTime = { value: Date.parse('2026-11-11T12:00:00.000Z') };
    const workoutSummaryDocs = new Map<string, Record<string, unknown>>();
    const workoutItemDocs = new Map<string, Map<string, Record<string, unknown>>>();

    const getWorkoutItems = vi.fn(async (uid: string) => {
      const m = workoutItemDocs.get(uid);
      if (!m) return [];
      return Array.from(m.entries()).map(([id, data]) => ({ id, data }));
    });
    const setWorkoutItem = vi.fn(
      async (uid: string, docId: string, payload: Record<string, unknown>) => {
        let m = workoutItemDocs.get(uid);
        if (!m) {
          m = new Map();
          workoutItemDocs.set(uid, m);
        }
        m.set(docId, payload);
      }
    );
    const getWorkoutSummaryDoc = vi.fn(async (uid: string) => workoutSummaryDocs.get(uid) ?? null);
    const setWorkoutSummaryDoc = vi.fn(
      async (uid: string, payload: Record<string, unknown>) => {
        workoutSummaryDocs.set(uid, payload);
      }
    );

    const deps: HistoryRepositoryDeps = {
      storage,
      now: () => currentTime.value,
      getWorkoutItems,
      setWorkoutItem,
      getWorkoutSummaryDoc,
      setWorkoutSummaryDoc,
      writeGuardConfig: { mode: 'open' },
      ...overrides,
    };

    return {
      deps,
      storage,
      currentTime,
      workoutItemDocs,
      workoutSummaryDocs,
      getWorkoutItems,
      setWorkoutItem,
      getWorkoutSummaryDoc,
      setWorkoutSummaryDoc,
    };
  }

  it('reads and migrates legacy celik_kodu_history_{uid} non-destructively and sanitizes dirty entries', async () => {
    const legacyKey = 'celik_kodu_history_usr_ayse';
    const legacyValue = JSON.stringify([
      { exercises: [] },
      {
        id: 'log_leg_1',
        date: '2026-11-10',
        exercises: [
          {
            id: 'cond_indoor_row',
            weight: 40,
            sets: [{ weight: 40, reps: 20, completed: true }],
          },
        ],
      },
    ]);

    const { deps, storage } = createFakeHistoryDeps({}, { [legacyKey]: legacyValue });
    const repo = createHistoryRepository(deps);

    const logs = await repo.listWorkoutLogs('usr_ayse');
    expect(logs).toHaveLength(1);
    expect(logs[0]?.id).toBe('log_leg_1');
    expect(logs[0]?.exercises?.[0]?.isCardioMinutes).toBe(true);
    const firstSets = logs[0]?.exercises?.[0]?.sets;
    expect(Array.isArray(firstSets) ? firstSets[0]?.weight : undefined).toBe(0);
    // Legacy key must remain intact
    expect(storage.getItem(legacyKey)).toBe(legacyValue);
  });

  it('blocks writes in Shadow Mode via assertCloudWriteAllowed without modifying Firestore', async () => {
    const { deps, setWorkoutItem, setWorkoutSummaryDoc } = createFakeHistoryDeps({
      writeGuardConfig: { mode: 'allowlist', allowlistRaw: 'usr_qa_only' },
    });
    const repo = createHistoryRepository(deps);

    await expect(
      repo.upsertWorkoutLog('usr_ayse', {
        id: 'log_shadow_1',
        date: '2026-11-11',
        exercises: [{ id: 'db_bench_press', sets: [{ weight: 30, reps: 10, completed: true }] }],
      })
    ).rejects.toThrow(/Salt-Okunur/i);

    await expect(repo.deleteWorkoutLog('usr_ayse', 'log_shadow_1')).rejects.toThrow(/Salt-Okunur/i);
    expect(setWorkoutItem).not.toHaveBeenCalled();
    expect(setWorkoutSummaryDoc).not.toHaveBeenCalled();
  });

  it('writes sanitized workout_logs/{uid}/items/{docId} with dropUndefinedKeys and stripForbiddenCloudSecrets', async () => {
    const { deps, setWorkoutItem, workoutItemDocs } = createFakeHistoryDeps();
    const repo = createHistoryRepository(deps);

    const dirtyLog = {
      id: 'log_clean_1',
      date: '2026-11-11',
      notes: undefined,
      geminiApiKey: 'AIzaSySecretMustBeStripped123456',
      passwordHash: 'sha256:bad',
      exercises: [
        {
          id: 'db_bench_press',
          name: 'Dambıl Bench Press',
          sets: [{ setNo: 1, weight: 30, reps: 10, completed: true }],
        },
      ],
    };

    const listAfterUpsert = await repo.upsertWorkoutLog('usr_ayse', dirtyLog as never);
    expect(listAfterUpsert).toHaveLength(1);
    expect(setWorkoutItem).toHaveBeenCalledTimes(1);

    const storedItem = workoutItemDocs.get('usr_ayse')?.get('log_clean_1');
    expect(storedItem).toBeDefined();
    expect(storedItem?.deleted).toBe(false);
    expect(Object.prototype.hasOwnProperty.call(storedItem ?? {}, 'notes')).toBe(false);
    const serialized = JSON.stringify(storedItem);
    expect(serialized).not.toContain('AIzaSy');
    expect(serialized).not.toContain('geminiApiKey');
    expect(serialized).not.toContain('passwordHash');

    // Edit log
    const afterEdit = await repo.editWorkoutLog('usr_ayse', 'log_clean_1', (prev) => ({
      ...prev,
      program: 'Güncel İtiş',
    }));
    expect(afterEdit[0]?.program).toBe('Güncel İtiş');
    expect(workoutItemDocs.get('usr_ayse')?.get('log_clean_1')?.program).toBe('Güncel İtiş');

    // Delete log creates tombstone (deleted: true) and filters active list
    const afterDelete = await repo.deleteWorkoutLog('usr_ayse', 'log_clean_1');
    expect(afterDelete).toHaveLength(0);
    expect(workoutItemDocs.get('usr_ayse')?.get('log_clean_1')?.deleted).toBe(true);
  });
});

describe('metricsRepository (scale_logs & measurement_logs)', () => {
  function createFakeMetricsDeps(
    overrides: Partial<MetricsRepositoryDeps> = {},
    initialStorage: Record<string, string> = {}
  ) {
    const storage = createMemoryStorage(initialStorage);
    const currentTime = { value: Date.parse('2026-11-11T12:00:00.000Z') };
    const scaleDocs = new Map<string, Record<string, unknown>>();
    const measurementDocs = new Map<string, Record<string, unknown>>();

    const deps: MetricsRepositoryDeps = {
      storage,
      now: () => currentTime.value,
      getScaleLogsDoc: vi.fn(async (uid: string) => scaleDocs.get(uid) ?? null),
      setScaleLogsDoc: vi.fn(async (uid: string, payload: Record<string, unknown>) => {
        scaleDocs.set(uid, payload);
      }),
      getMeasurementLogsDoc: vi.fn(async (uid: string) => measurementDocs.get(uid) ?? null),
      setMeasurementLogsDoc: vi.fn(async (uid: string, payload: Record<string, unknown>) => {
        measurementDocs.set(uid, payload);
      }),
      writeGuardConfig: { mode: 'open' },
      ...overrides,
    };

    return { deps, storage, scaleDocs, measurementDocs };
  }

  it('reads/adds/deletes scale_logs and measurement_logs through BridgeCustoms, dropUndefinedKeys, and stripForbiddenCloudSecrets', async () => {
    const { deps, scaleDocs, measurementDocs } = createFakeMetricsDeps();
    const repo = createMetricsRepository(deps);

    const addedScale = await repo.addScaleLog('usr_ayse', {
      date: '2026-11-11',
      weight: '83.5',
      notes: undefined,
      tredictToken: 'tok_secret_123',
    } as never);
    expect(addedScale).toHaveLength(1);
    expect(addedScale[0]?.weight).toBe(83.5);

    const cloudScale = scaleDocs.get('usr_ayse');
    expect(cloudScale).toBeDefined();
    expect(JSON.stringify(cloudScale)).not.toContain('tredictToken');
    expect(JSON.stringify(cloudScale)).not.toContain('"notes":');

    // Out-of-bounds scale weight rejected
    await expect(
      repo.addScaleLog('usr_ayse', { date: '2026-11-11', weight: 999 })
    ).rejects.toThrow();

    const afterScaleDelete = await repo.deleteScaleLog('usr_ayse', String(addedScale[0]?.id));
    expect(afterScaleDelete).toHaveLength(0);

    const addedMeas = await repo.addMeasurementLog('usr_ayse', {
      date: '2026-11-11',
      waist: '86.4',
      chest: 103,
      geminiApiKey: 'AIzaSyBadSecretKey1234567890',
    } as never);
    expect(addedMeas).toHaveLength(1);
    expect(addedMeas[0]?.waist).toBe(86.4);
    expect(JSON.stringify(measurementDocs.get('usr_ayse'))).not.toContain('AIzaSy');

    const afterMeasDelete = await repo.deleteMeasurementLog('usr_ayse', String(addedMeas[0]?.id));
    expect(afterMeasDelete).toHaveLength(0);
  });

  it('blocks cloud writes in Shadow Mode for both scale_logs and measurement_logs', async () => {
    const { deps } = createFakeMetricsDeps({
      writeGuardConfig: { mode: 'allowlist', allowlistRaw: 'usr_qa_only' },
    });
    const repo = createMetricsRepository(deps);

    await expect(
      repo.addScaleLog('usr_ayse', { date: '2026-11-11', weight: 80 })
    ).rejects.toThrow(/Salt-Okunur/i);
    await expect(repo.deleteScaleLog('usr_ayse', 's1')).rejects.toThrow(/Salt-Okunur/i);
    await expect(
      repo.addMeasurementLog('usr_ayse', { date: '2026-11-11', waist: 85 })
    ).rejects.toThrow(/Salt-Okunur/i);
    await expect(repo.deleteMeasurementLog('usr_ayse', 'm1')).rejects.toThrow(/Salt-Okunur/i);
    expect(deps.setScaleLogsDoc).not.toHaveBeenCalled();
    expect(deps.setMeasurementLogsDoc).not.toHaveBeenCalled();
  });
});
