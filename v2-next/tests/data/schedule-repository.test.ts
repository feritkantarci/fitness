import { describe, it, expect, vi } from 'vitest';
import {
  createScheduleRepository,
  V2_DATE_SCHEDULE_PREFIX,
  V2_NEXT_WEEKLY_SCHEDULE_PREFIX,
  V2_WEEKLY_SCHEDULE_PREFIX,
  type ScheduleRepositoryDeps,
  type ScheduleSlot,
} from '@/data/generator/schedule-repository';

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

describe('scheduleRepository & /api/tredict/ai-generate client', () => {
  function createFakeDeps(
    overrides: Partial<ScheduleRepositoryDeps> = {},
    initialStorage: Record<string, string> = {},
    initialCloudDoc: Record<string, unknown> | null = null
  ) {
    const storage = createMemoryStorage(initialStorage);
    const currentTime = { value: Date.parse('2026-11-11T12:00:00.000Z') };
    let cloudDoc: Record<string, unknown> | null = initialCloudDoc
      ? JSON.parse(JSON.stringify(initialCloudDoc))
      : null;

    const getUserStateDoc = vi.fn(async (_uid: string) =>
      cloudDoc ? JSON.parse(JSON.stringify(cloudDoc)) : null
    );
    const setUserStateDoc = vi.fn(
      async (
        _uid: string,
        patch: Record<string, unknown>,
        options?: { merge?: boolean }
      ) => {
        expect(options?.merge).toBe(true);
        cloudDoc = options?.merge ? { ...(cloudDoc ?? {}), ...patch } : { ...patch };
      }
    );

    const fetchFn = vi.fn(async () =>
      new Response(
        JSON.stringify({
          ok: true,
          text: '{"action":"generate","title":"Test"}',
          model: 'gemini-3.5-flash-lite',
          source: 'central_ai_bridge',
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      )
    ) as unknown as typeof fetch;

    const deps: ScheduleRepositoryDeps = {
      storage,
      now: () => currentTime.value,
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
      getCloudDoc: () => cloudDoc,
      getUserStateDoc,
      setUserStateDoc,
      fetchFn,
    };
  }

  it('migrates legacy v1 schedule keys non-destructively into v2 namespace', async () => {
    const legacyWeeklyKey = 'celik_kodu_weekly_schedule_usr_ayse';
    const legacyNextKey = 'celik_kodu_next_weekly_schedule_usr_ayse';
    const legacyDateKey = 'celik_kodu_date_schedule_usr_ayse';

    const legacyWeeklyVal = JSON.stringify({
      '1': { id: 'wk_mon', title: 'Pzt İtiş', type: 'custom_generated', rest: false },
    });
    const legacyNextVal = JSON.stringify({
      '3': { id: 'wk_next_wed', title: 'Çar Tüm Vücut', type: 'custom_generated', rest: false },
    });
    const legacyDateVal = JSON.stringify({
      '2026-11-11': { id: 'ov_wed', title: 'Özel Seans', type: 'custom_generated', rest: false },
    });

    const { deps, storage } = createFakeDeps({}, {
      [legacyWeeklyKey]: legacyWeeklyVal,
      [legacyNextKey]: legacyNextVal,
      [legacyDateKey]: legacyDateVal,
    });
    const repo = createScheduleRepository(deps);

    const state = await repo.loadScheduleState('usr_ayse');
    expect(state.weeklySchedule['1']?.title).toBe('Pzt İtiş');
    expect(state.nextWeeklySchedule['3']?.title).toBe('Çar Tüm Vücut');
    expect(state.dateSchedule['2026-11-11']?.title).toBe('Özel Seans');

    // Legacy keys remain intact while v2 keys are populated
    expect(storage.getItem(legacyWeeklyKey)).toBe(legacyWeeklyVal);
    expect(storage.getItem(legacyNextKey)).toBe(legacyNextVal);
    expect(storage.getItem(legacyDateKey)).toBe(legacyDateVal);
    expect(storage.getItem(`${V2_WEEKLY_SCHEDULE_PREFIX}usr_ayse`)).not.toBeNull();
    expect(storage.getItem(`${V2_NEXT_WEEKLY_SCHEDULE_PREFIX}usr_ayse`)).not.toBeNull();
    expect(storage.getItem(`${V2_DATE_SCHEDULE_PREFIX}usr_ayse`)).not.toBeNull();
  });

  it('blocks all cloud writes in Shadow Mode via assertCloudWriteAllowed without mutating Firestore', async () => {
    const { deps, setUserStateDoc } = createFakeDeps({
      writeGuardConfig: { mode: 'allowlist', allowlistRaw: 'usr_qa_only' },
    });
    const repo = createScheduleRepository(deps);

    await expect(
      repo.saveWeeklySchedule('usr_ayse', {
        '1': { id: 'wk_1', title: 'Pzt', type: 'custom_generated', rest: false },
      })
    ).rejects.toThrow(/Salt-Okunur/i);

    await expect(
      repo.saveNextWeeklySchedule('usr_ayse', {
        '1': { id: 'wk_next_1', title: 'Gelecek Pzt', type: 'custom_generated', rest: false },
      })
    ).rejects.toThrow(/Salt-Okunur/i);

    await expect(
      repo.saveDateScheduleEntry('usr_ayse', '2026-11-11', {
        id: 'd_1',
        title: 'Özel',
        type: 'custom_generated',
        rest: false,
      })
    ).rejects.toThrow(/Salt-Okunur/i);

    expect(setUserStateDoc).not.toHaveBeenCalled();
  });

  it('writes user_state/{uid} with merge:true preserving __watchVault & Phase 8 fields while stripping undefined keys and secrets', async () => {
    const existingCloud = {
      garminManifests: {
        __watchVault: {
          sealedTredict: 'v1:sealed-keep-me',
          sealedIntervals: 'v1:intervals-keep-me',
        },
        '2026-11-10': { externalId: 'w_10' },
      },
      mobilityTests: {
        ankleLeftCm: 11.5,
        shoulderFlexion: 'pass',
      },
      coachNotes: 'Phase 8 untouched field',
      customPrograms: [{ id: 'saved_1', title: 'Kayıtlı Program' }],
    };

    const { deps, setUserStateDoc, getCloudDoc } = createFakeDeps({}, {}, existingCloud);
    const repo = createScheduleRepository(deps);

    const dirtySlot: ScheduleSlot = {
      id: 'wk_mon_dirty',
      title: 'Pzt Güç',
      type: 'custom_generated',
      rest: false,
      desc: undefined,
      exercises: [{ id: 'db_bench_press', targetSets: 3, targetReps: '10' }],
      customWorkout: {
        id: 'wk_mon_dirty',
        title: 'Pzt Güç',
        geminiApiKey: 'AIzaSyMustBeStrippedImmediately123456',
        passwordHash: 'sha256:badhash',
        tredictToken: 'tok_must_strip',
        notes: undefined,
        exercises: [{ id: 'db_bench_press', targetSets: 3, targetReps: '10' }],
      },
    };

    await repo.saveWeeklySchedule('usr_ayse', { '1': dirtySlot });

    expect(setUserStateDoc).toHaveBeenCalledTimes(1);
    const [, sentPatch, sentOpts] = setUserStateDoc.mock.calls[0]!;
    expect(sentOpts).toEqual({ merge: true });

    // No undefined keys leaked
    const serializedPatch = JSON.stringify(sentPatch);
    expect(serializedPatch).not.toContain('AIzaSy');
    expect(serializedPatch).not.toContain('geminiApiKey');
    expect(serializedPatch).not.toContain('passwordHash');
    expect(serializedPatch).not.toContain('tredictToken');

    const storedSlot = (sentPatch.weeklySchedule as Record<string, ScheduleSlot>)['1']!;
    expect(Object.prototype.hasOwnProperty.call(storedSlot, 'desc')).toBe(false);
    // Single-copy rule: top-level exercises removed when customWorkout.exercises exists
    expect(Object.prototype.hasOwnProperty.call(storedSlot, 'exercises')).toBe(false);
    expect(storedSlot.customWorkout?.exercises).toHaveLength(1);

    // __watchVault and Phase 8 fields remain untouched on user_state/{uid}
    const mergedCloud = getCloudDoc()!;
    expect(
      (mergedCloud.garminManifests as Record<string, unknown>).__watchVault
    ).toEqual(existingCloud.garminManifests.__watchVault);
    expect(mergedCloud.mobilityTests).toEqual(existingCloud.mobilityTests);
    expect(mergedCloud.coachNotes).toBe('Phase 8 untouched field');
    expect(mergedCloud.customPrograms).toEqual(existingCloud.customPrograms);
  });

  it('compacts stale (>7d) dateSchedule entries while preserving primarySubKeys and recent entries', async () => {
    const { deps, getCloudDoc } = createFakeDeps({}, {}, {});
    const repo = createScheduleRepository(deps);

    await repo.saveDateScheduleMap('usr_ayse', {
      '2026-10-01': {
        id: 'old_1',
        title: 'Eski Seans',
        type: 'custom_generated',
        rest: false,
        customWorkout: {
          id: 'old_1',
          title: 'Eski Seans',
          exercises: [{ id: 'db_bench_press', name: 'Dambıl Bench Press' }],
        },
      },
      '2026-11-10': {
        id: 'recent_1',
        title: 'Dünkü Seans',
        type: 'custom_generated',
        rest: false,
        customWorkout: {
          id: 'recent_1',
          title: 'Dünkü Seans',
          exercises: [{ id: 'db_goblet_squat', name: 'Goblet Squat' }],
        },
      },
    });

    const dateSched = (getCloudDoc()?.dateSchedule ?? {}) as Record<string, ScheduleSlot>;
    expect(dateSched['2026-10-01']?.customWorkout).toBeUndefined();
    expect(dateSched['2026-10-01']?.primarySubKeys).toContain('chest_mid');
    expect(dateSched['2026-11-10']?.customWorkout?.exercises).toHaveLength(1);
  });

  it('calls /api/tredict/ai-generate with auth token and optional BYOK key and handles errors safely', async () => {
    const { deps, fetchFn } = createFakeDeps();
    const repo = createScheduleRepository(deps);

    const okRes = await repo.requestAiGenerate({
      prompt: 'Üst vücut programı öner',
      systemInstruction: 'Kısa JSON döndür',
      maxTokens: 2048,
      idToken: 'fb_id_token_abc',
      geminiApiKey: 'AIzaSyUserByok1234567890',
    });

    expect(okRes.ok).toBe(true);
    if (okRes.ok) {
      expect(okRes.text).toContain('"action":"generate"');
      expect(okRes.model).toBe('gemini-3.5-flash-lite');
    }

    const fetchMock = fetchFn as unknown as ReturnType<typeof vi.fn>;
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('/api/tredict/ai-generate');
    expect(init.method).toBe('POST');
    const headers = new Headers(init.headers);
    expect(headers.get('authorization')).toBe('Bearer fb_id_token_abc');
    expect(headers.get('x-gemini-key')).toBe('AIzaSyUserByok1234567890');
    expect(headers.get('content-type')).toBe('application/json');
    expect(JSON.parse(String(init.body))).toEqual({
      prompt: 'Üst vücut programı öner',
      systemInstruction: 'Kısa JSON döndür',
      maxTokens: 2048,
    });

    // Error response handling (e.g., 503 missing key)
    const errDeps = createFakeDeps({
      fetchFn: vi.fn(async () =>
        new Response(
          JSON.stringify({
            ok: false,
            layer: 'gemini-bridge',
            error: 'Merkez AI anahtarı tanımlı değil.',
          }),
          { status: 503, headers: { 'Content-Type': 'application/json' } }
        )
      ) as unknown as typeof fetch,
    }).deps;
    const errRepo = createScheduleRepository(errDeps);
    const failRes = await errRepo.requestAiGenerate({ prompt: 'Test', idToken: 'tok' });
    expect(failRes.ok).toBe(false);
    if (!failRes.ok) {
      expect(failRes.status).toBe(503);
      expect(failRes.layer).toBe('gemini-bridge');
    }
  });
});
