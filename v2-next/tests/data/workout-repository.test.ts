import { describe, it, expect, vi } from 'vitest';
import {
  createWorkoutRepository,
  V2_ACTIVE_WORKOUT_PREFIX,
  type WorkoutRepositoryDeps,
} from '@/data/workout/workout-repository';
import { V2_HISTORY_PREFIX } from '@/data/history/history-repository';
import { saveDeviceKeys } from '@/data/local/device-keys';
import { buildWatchPushManifest, initializeActiveWorkoutSession } from '@/domain/workout/workout-engine';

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

describe('workoutRepository & watch sync client', () => {
  function createFakeDeps(
    overrides: Partial<WorkoutRepositoryDeps> = {},
    initialStorage: Record<string, string> = {}
  ) {
    const storage = createMemoryStorage(initialStorage);
    const currentTime = { value: Date.parse('2026-11-16T18:30:00.000Z') };
    const cloudWorkoutItems = new Map<string, Map<string, Record<string, unknown>>>();
    const userStateDocs = new Map<string, Record<string, unknown>>();

    const setWorkoutItem = vi.fn(
      async (uid: string, docId: string, payload: Record<string, unknown>) => {
        let m = cloudWorkoutItems.get(uid);
        if (!m) {
          m = new Map();
          cloudWorkoutItems.set(uid, m);
        }
        m.set(docId, payload);
      }
    );

    const getUserStateDoc = vi.fn(async (uid: string) => userStateDocs.get(uid) ?? null);
    const setUserStateDoc = vi.fn(
      async (uid: string, patch: Record<string, unknown>) => {
        const prev = userStateDocs.get(uid) ?? {};
        userStateDocs.set(uid, { ...prev, ...patch });
      }
    );

    const fetchFn = vi.fn(async () =>
      new Response(
        JSON.stringify({
          ok: true,
          provider: 'tredict_live_calendar',
          count: 1,
          activities: [],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      )
    ) as unknown as typeof fetch;

    const deps: WorkoutRepositoryDeps = {
      storage,
      now: () => currentTime.value,
      setWorkoutItem,
      getUserStateDoc,
      setUserStateDoc,
      fetchFn,
      writeGuardConfig: { mode: 'open' },
      ...overrides,
    };

    return {
      deps,
      storage,
      currentTime,
      cloudWorkoutItems,
      userStateDocs,
      setWorkoutItem,
      getUserStateDoc,
      setUserStateDoc,
      fetchFn,
    };
  }

  it('saves, reads, and clears offline v2: workout drafts and reads legacy celik_kodu_active_workout non-destructively', () => {
    const legacyDraft = {
      session: {
        id: 'sess_legacy',
        title: 'Eski Yarıda Kalan Seans',
        exercises: [
          {
            id: 'db_bench_press',
            name: 'Dambıl Bench Press',
            targetSets: 3,
            targetReps: '10',
          },
        ],
      },
      startTime: 1763040000000,
      isPaused: false,
      pausedAt: null,
      totalPausedMs: 0,
      setsData: {
        db_bench_press: [
          { setNo: 1, weight: 20, reps: 10, completed: true, completedAt: 1763040100000 },
        ],
      },
      viewMode: 'focus',
      focusIndex: 0,
      focusSetIndex: null,
    };
    const legacyRaw = JSON.stringify(legacyDraft);

    const { deps, storage } = createFakeDeps(
      {},
      { celik_kodu_active_workout: legacyRaw }
    );
    const repo = createWorkoutRepository(deps);

    const restored = repo.readActiveWorkoutDraft('usr_ayse');
    expect(restored).not.toBeNull();
    expect(restored?.session.id).toBe('sess_legacy');
    expect(restored?.setsData.db_bench_press?.[0]?.weight).toBe(20);

    // Migrated into v2: without deleting legacy key
    expect(storage.getItem(`${V2_ACTIVE_WORKOUT_PREFIX}usr_ayse`)).not.toBeNull();
    expect(storage.getItem('celik_kodu_active_workout')).toBe(legacyRaw);

    // Save updated v2 draft offline
    const freshDraft = initializeActiveWorkoutSession({
      id: 'sess_v2',
      title: 'Yeni Seans',
      exercises: [{ id: 'db_goblet_squat', name: 'Goblet Squat', targetSets: 2, targetReps: '10' }],
    });
    repo.saveActiveWorkoutDraft('usr_ayse', freshDraft);
    expect(repo.readActiveWorkoutDraft('usr_ayse')?.session.id).toBe('sess_v2');

    // Clear v2 draft leaves legacy key intact
    repo.clearActiveWorkoutDraft('usr_ayse');
    expect(repo.readActiveWorkoutDraft('usr_ayse')).toBeNull();
    expect(storage.getItem('celik_kodu_active_workout')).toBe(legacyRaw);
  });

  it('completes workout session through BridgeCustoms, strips undefined/secrets, and saves to Firestore when write-allowed', async () => {
    const { deps, storage, cloudWorkoutItems, setWorkoutItem } = createFakeDeps();
    const repo = createWorkoutRepository(deps);

    let draft = initializeActiveWorkoutSession({
      id: 'sess_complete_1',
      title: 'Tamamlanacak Seans',
      exercises: [
        {
          id: 'db_bench_press',
          name: 'Dambıl Bench Press',
          equipment: 'dumbbell',
          muscle: 'Göğüs',
          targetSets: 2,
          targetReps: '10',
        },
      ],
    });
    draft.setsData.db_bench_press![0] = {
      setNo: 1,
      weight: 24,
      reps: 10,
      completed: true,
      completedAt: 1763317800000,
    };
    repo.saveActiveWorkoutDraft('usr_ayse', draft);

    const result = await repo.completeWorkoutSession('usr_ayse', draft, {
      programName: 'Tamamlanacak Seans',
      durationMin: 40,
      durationSecs: 2400,
      notes: undefined,
      extraUnsafe: {
        geminiApiKey: 'AIzaSyMustNeverEnterCloud123456',
        tredictToken: 'tr_secret_token',
        passwordHash: 'sha256:bad',
      },
    } as never);

    expect(result.cloudSynced).toBe(true);
    expect(result.shadowBlocked).toBe(false);
    expect(result.log.totalVolumeKg).toBe(240);
    expect(result.log.totalSetsCompleted).toBe(1);
    expect(setWorkoutItem).toHaveBeenCalledTimes(1);

    const cloudDoc = cloudWorkoutItems.get('usr_ayse')?.get(result.log.id);
    expect(cloudDoc).toBeDefined();
    expect(Object.prototype.hasOwnProperty.call(cloudDoc ?? {}, 'notes')).toBe(false);
    const serialized = JSON.stringify(cloudDoc);
    expect(serialized).not.toContain('AIzaSy');
    expect(serialized).not.toContain('tredictToken');
    expect(serialized).not.toContain('passwordHash');

    // Active v2 draft cleared and local history populated
    expect(repo.readActiveWorkoutDraft('usr_ayse')).toBeNull();
    const localHistoryRaw = storage.getItem(`${V2_HISTORY_PREFIX}usr_ayse`);
    expect(localHistoryRaw).not.toBeNull();
    expect(JSON.parse(localHistoryRaw!)).toHaveLength(1);
  });

  it('blocks Shadow Mode cloud write via assertCloudWriteAllowed while keeping local completion and history state', async () => {
    const { deps, storage, setWorkoutItem } = createFakeDeps({
      writeGuardConfig: { mode: 'allowlist', allowlistRaw: 'usr_qa_only' },
    });
    const repo = createWorkoutRepository(deps);

    const draft = initializeActiveWorkoutSession({
      id: 'sess_shadow',
      title: 'Shadow Seans',
      exercises: [
        {
          id: 'db_bench_press',
          name: 'Dambıl Bench Press',
          equipment: 'dumbbell',
          muscle: 'Göğüs',
          targetSets: 1,
          targetReps: '10',
        },
      ],
    });
    draft.setsData.db_bench_press![0] = {
      setNo: 1,
      weight: 20,
      reps: 10,
      completed: true,
      completedAt: 1763317800000,
    };
    repo.saveActiveWorkoutDraft('usr_ayse', draft);

    const result = await repo.completeWorkoutSession('usr_ayse', draft, {
      programName: 'Shadow Seans',
      durationMin: 25,
      durationSecs: 1500,
    });

    expect(result.cloudSynced).toBe(false);
    expect(result.shadowBlocked).toBe(true);
    expect(setWorkoutItem).not.toHaveBeenCalled();

    // Local completion state and local history must remain persisted!
    expect(repo.readActiveWorkoutDraft('usr_ayse')).toBeNull();
    const localHistory = JSON.parse(storage.getItem(`${V2_HISTORY_PREFIX}usr_ayse`) || '[]');
    expect(localHistory).toHaveLength(1);
    expect(localHistory[0]?.totalVolumeKg).toBe(200);
  });

  it('pushWorkoutToWatch & pullWatchActivities pass device-only watch headers + Bearer token and never store watch tokens in Firestore', async () => {
    const { deps, storage, fetchFn, setUserStateDoc, userStateDocs } = createFakeDeps();
    saveDeviceKeys(
      'usr_ayse',
      {
        tredictToken: 'tr_device_secret_123',
        intervalsToken: 'icu_device_secret_456',
      },
      storage
    );

    const repo = createWorkoutRepository(deps);
    const bundle = buildWatchPushManifest({
      title: 'İtiş',
      isoDate: '2026-11-16',
      exercises: [
        {
          id: 'db_bench_press',
          name: 'Dambıl Bench Press',
          equipment: 'dumbbell',
          primaryMuscles: ['chest'],
          fitCategory: 'bench_press',
          fitName: 'dumbbell_bench_press',
          targetSets: 3,
          targetReps: '10',
        },
      ],
    });

    const pushRes = await repo.pushWorkoutToWatch('usr_ayse', {
      bundle,
      idToken: 'firebase_bearer_xyz',
      dateKey: 'date_2026-11-16',
    });
    expect(pushRes.ok).toBe(true);

    const fetchMock = fetchFn as unknown as ReturnType<typeof vi.fn>;
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [pushUrl, pushInit] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(pushUrl).toBe('/api/tredict/push-workout');
    expect(pushInit.method).toBe('POST');
    const pushHeaders = new Headers(pushInit.headers);
    expect(pushHeaders.get('authorization')).toBe('Bearer firebase_bearer_xyz');
    expect(pushHeaders.get('x-tredict-token')).toBe('tr_device_secret_123');
    expect(pushHeaders.get('x-intervals-token')).toBe('icu_device_secret_456');

    // If manifest was persisted to user_state, watch tokens must NEVER appear in Firestore
    const cloudDoc = userStateDocs.get('usr_ayse');
    if (cloudDoc) {
      const serialized = JSON.stringify(cloudDoc);
      expect(serialized).not.toContain('tr_device_secret_123');
      expect(serialized).not.toContain('icu_device_secret_456');
      expect(serialized).not.toContain('tredictToken');
      expect(serialized).not.toContain('intervalsToken');
    } else {
      expect(setUserStateDoc).not.toHaveBeenCalled();
    }

    // Pull activities
    const pullRes = await repo.pullWatchActivities('usr_ayse', {
      idToken: 'firebase_bearer_xyz',
      days: 14,
    });
    expect(pullRes.ok).toBe(true);
    const [pullUrl, pullInit] = fetchMock.mock.calls[1] as [string, RequestInit];
    expect(pullUrl).toBe('/api/tredict/activities?days=14');
    expect(pullInit.method).toBe('GET');
    const pullHeaders = new Headers(pullInit.headers);
    expect(pullHeaders.get('authorization')).toBe('Bearer firebase_bearer_xyz');
    expect(pullHeaders.get('x-tredict-token')).toBe('tr_device_secret_123');
    expect(pullHeaders.get('x-intervals-token')).toBe('icu_device_secret_456');
  });

  it('rejects watch push/pull cleanly when no device watch token is configured', async () => {
    const { deps, fetchFn } = createFakeDeps();
    const repo = createWorkoutRepository(deps);

    const bundle = buildWatchPushManifest({
      title: 'İtiş',
      isoDate: '2026-11-16',
      exercises: [{ id: 'db_bench_press', name: 'Dambıl Bench Press', targetSets: 3, targetReps: '10' }],
    });

    const pushRes = await repo.pushWorkoutToWatch('usr_ayse', {
      bundle,
      idToken: 'firebase_bearer_xyz',
    });
    expect(pushRes.ok).toBe(false);
    if (!pushRes.ok) {
      expect(pushRes.reason).toBe('missing_token');
    }
    expect(fetchFn).not.toHaveBeenCalled();

    const pullRes = await repo.pullWatchActivities('usr_ayse', {
      idToken: 'firebase_bearer_xyz',
    });
    expect(pullRes.ok).toBe(false);
    if (!pullRes.ok) {
      expect(pullRes.reason).toBe('missing_token');
    }
    expect(fetchFn).not.toHaveBeenCalled();
  });
});
