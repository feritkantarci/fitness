import { describe, it, expect, vi } from 'vitest';
import {
  createMasterCatalogRepository,
  MASTER_CATALOG_CACHE_TTL_MS,
  type MasterCatalogRepositoryDeps,
} from '@/data/catalog/master-catalog-repository';
import {
  createExcludedExercisesRepository,
  type ExcludedExercisesRepositoryDeps,
} from '@/data/catalog/excluded-exercises-repository';
import {
  createCustomProgramsRepository,
  MAX_CUSTOM_PROGRAMS,
  type CustomProgramsRepositoryDeps,
} from '@/data/catalog/custom-programs-repository';
import {
  RETIRED_CATALOG_EXERCISE_IDS,
  getBaseExercises,
} from '@/domain/catalog/catalog';
import type { CustomProgram } from '@/domain/catalog/classic-programs';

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

function makeSampleProgram(overrides: Partial<CustomProgram> = {}): CustomProgram {
  return {
    id: overrides.id ?? 'prog_custom_1',
    title: overrides.title ?? 'Üst Vücut Güç',
    split: overrides.split ?? 'upper_lower',
    style: overrides.style ?? 'hypertrophy',
    duration: overrides.duration ?? 45,
    exercises: overrides.exercises ?? [
      {
        id: 'db_bench_press',
        name: 'Dumbbell Bench Press',
        targetSets: 3,
        targetReps: '8-12',
        sets: 3,
        metricMode: 'reps',
        isCardioMinutes: false,
        isTimeBased: false,
        isBodyweight: false,
        equipment: 'dumbbell',
        primaryMuscles: ['chest'],
        secondaryMuscles: ['triceps', 'shoulders'],
      },
    ],
    updatedAt: overrides.updatedAt ?? 1_760_000_000_000,
    isCustom: true,
    ...overrides,
  };
}

describe('masterCatalogRepository', () => {
  function createFakeMasterDeps(overrides: Partial<MasterCatalogRepositoryDeps> = {}) {
    const storage = createMemoryStorage();
    const currentTime = { value: 1_760_000_000_000 };
    let cloudDoc: Record<string, unknown> | null = {
      version: 412,
      updatedAt: 1_759_999_000_000,
      exerciseOverridesJson: JSON.stringify({
        db_bench_press: {
          primaryMuscles: ['chest'],
          secondaryMuscles: ['triceps', 'shoulders'],
          requiredEquipments: ['dumbbell', 'bench'],
          libraryGroup: 'fitness',
          adminEditedAt: 1_759_999_000_000,
        },
      }),
    };

    const getMasterCatalogDoc = vi.fn(async () => cloudDoc);
    const setMasterCatalogDoc = vi.fn(
      async (data: Record<string, unknown>, options?: { merge?: boolean }) => {
        if (options?.merge && cloudDoc) {
          cloudDoc = { ...cloudDoc, ...data };
        } else {
          cloudDoc = { ...data };
        }
      }
    );

    const deps: MasterCatalogRepositoryDeps = {
      storage,
      now: () => currentTime.value,
      getCurrentAuthUser: vi.fn(() => ({ uid: 'fb_admin', email: 'admin@example.com' })),
      getAdminRole: vi.fn(async (authUid: string) =>
        authUid === 'fb_admin' ? { role: 'admin' as const, appUid: 'usr_admin' } : { role: 'athlete' as const, appUid: 'usr_athlete' }
      ),
      getMasterCatalogDoc,
      setMasterCatalogDoc,
      writeGuardConfig: { mode: 'open' },
      ...overrides,
    };

    return {
      deps,
      storage,
      currentTime,
      getMasterCatalogDoc,
      setMasterCatalogDoc,
      setCloudDoc: (next: Record<string, unknown> | null) => {
        cloudDoc = next;
      },
      getCloudDoc: () => cloudDoc,
    };
  }

  it('uses 24h cache hit to avoid redundant Firestore reads and refreshes after TTL or forceRefresh', async () => {
    const { deps, currentTime, getMasterCatalogDoc } = createFakeMasterDeps();
    const repo = createMasterCatalogRepository(deps);

    const first = await repo.loadHydratedCatalog();
    expect(first.source).toBe('cloud');
    expect(first.version).toBe(412);
    expect(getMasterCatalogDoc).toHaveBeenCalledTimes(1);

    currentTime.value += MASTER_CATALOG_CACHE_TTL_MS - 10_000;
    const second = await repo.loadHydratedCatalog();
    expect(second.source).toBe('cache');
    expect(second.version).toBe(412);
    expect(getMasterCatalogDoc).toHaveBeenCalledTimes(1);

    const forced = await repo.loadHydratedCatalog({ forceRefresh: true });
    expect(forced.source).toBe('cloud');
    expect(getMasterCatalogDoc).toHaveBeenCalledTimes(2);

    currentTime.value += MASTER_CATALOG_CACHE_TTL_MS + 1000;
    const expired = await repo.loadHydratedCatalog();
    expect(expired.source).toBe('cloud');
    expect(getMasterCatalogDoc).toHaveBeenCalledTimes(3);
  });

  it('strips retired exercise IDs from cloud payload exercises and overrides without mutating base SSOT', async () => {
    const retiredId = RETIRED_CATALOG_EXERCISE_IDS[0]!;
    const baseBefore = getBaseExercises().length;

    const { deps } = createFakeMasterDeps({
      getMasterCatalogDoc: vi.fn(async () => ({
        version: 420,
        updatedAt: 1_760_000_000_000,
        exercisesJson: JSON.stringify([
          ...getBaseExercises(),
          {
            id: retiredId,
            name: 'Emekli Hareket',
            category: 'strength',
            equipment: 'dumbbell',
            mechanic: 'compound',
            muscle: 'Göğüs',
            cue: '',
            diagram: '',
            isComplex: false,
            primaryMuscles: ['chest'],
            secondaryMuscles: [],
            tags: [],
          },
        ]),
        exerciseOverridesJson: JSON.stringify({
          [retiredId]: {
            libraryGroup: 'fitness',
            primaryMuscles: ['chest'],
          },
          db_bench_press: {
            libraryGroup: 'fitness',
            primaryMuscles: ['chest'],
            secondaryMuscles: ['triceps'],
            requiredEquipments: ['dumbbell', 'bench'],
          },
        }),
      })),
    });

    const repo = createMasterCatalogRepository(deps);
    const hydrated = await repo.loadHydratedCatalog();

    expect(hydrated.exercises.some((e) => e.id === retiredId)).toBe(false);
    expect(Object.prototype.hasOwnProperty.call(hydrated.overrides, retiredId)).toBe(false);
    expect(hydrated.overrides.db_bench_press?.libraryGroup).toBe('fitness');
    expect(getBaseExercises().length).toBe(baseBefore);
  });

  it('strips cancelled seq_*.svg diagrams from cloud exercisesJson and preserves real OpenGym media', async () => {
    const poisoned = getBaseExercises().map((ex) => ({
      ...ex,
      diagram:
        ex.id === 'db_single_leg_rdl'
          ? ''
          : ex.id === 'mach_leg_curl'
            ? 'assets/diagrams/seq_leg_curl.svg'
            : 'assets/diagrams/seq_floor_press.svg',
    }));

    const { deps } = createFakeMasterDeps({
      getMasterCatalogDoc: vi.fn(async () => ({
        version: 421,
        updatedAt: 1_760_000_000_000,
        exercisesJson: JSON.stringify(poisoned),
      })),
    });

    const repo = createMasterCatalogRepository(deps);
    const hydrated = await repo.loadHydratedCatalog();

    const rdl = hydrated.exercises.find((e) => e.id === 'db_single_leg_rdl');
    const legCurl = hydrated.exercises.find((e) => e.id === 'mach_leg_curl');

    expect(rdl?.clip).toBe('assets/opengym/clips/1757.mp4');
    expect(rdl?.still).toBe('assets/opengym/stills/1757.webp');
    expect(rdl?.diagram).toBe('assets/opengym/stills/1757.webp');
    expect(legCurl?.clip).toBe('assets/opengym/clips/3195.mp4');
    expect(legCurl?.still).toBe('assets/opengym/stills/3195.webp');
    expect(legCurl?.diagram).not.toContain('seq_');
  });

  it('prevents legacy cloud payload (version < 392) from overwriting bundled v392 names, equipment, and 3D OpenGym clips', async () => {
    const legacyFrontRaise = getBaseExercises().find((e) => e.id === 'kneeling_plate_front_raise')!;
    const legacySwing = getBaseExercises().find((e) => e.id === 'db_swing')!;

    const { deps } = createFakeMasterDeps({
      getMasterCatalogDoc: vi.fn(async () => ({
        version: 358,
        updatedAt: 1_750_000_000_000,
        exercisesJson: JSON.stringify([
          {
            ...legacyFrontRaise,
            name: 'Diz Üstü Plaka Ön Omuz Kaldırış',
            equipment: 'barbell',
          },
          {
            ...legacySwing,
            diagram: 'assets/guides/guide_db_swing_form.jpg',
            clip: 'assets/opengym/clips/0549.mp4',
            still: 'assets/opengym/stills/0549.webp',
          },
        ]),
      })),
    });

    const repo = createMasterCatalogRepository(deps);
    const hydrated = await repo.loadHydratedCatalog();

    const frontRaise = hydrated.exercises.find((e) => e.id === 'kneeling_plate_front_raise');
    const swing = hydrated.exercises.find((e) => e.id === 'db_swing');

    expect(frontRaise?.name).toBe('Dambıl Ön Omuz Kaldırış');
    expect(frontRaise?.equipment).toBe('dumbbell');
    expect(swing?.clip).toBe('assets/opengym/clips/3368.mp4');
    expect(swing?.still).toBe('assets/opengym/stills/3368.webp');
  });

  it('rejects non-admin and non-allowlisted UIDs from publishing to app_system/master_catalog', async () => {
    const nonAdmin = createFakeMasterDeps({
      getCurrentAuthUser: vi.fn(() => ({ uid: 'fb_athlete', email: 'a@example.com' })),
    });
    const nonAdminRepo = createMasterCatalogRepository(nonAdmin.deps);

    await expect(
      nonAdminRepo.publishExerciseOverride('usr_athlete', 'db_bench_press', {
        libraryGroup: 'fitness',
      })
    ).rejects.toThrow(/yönetici/i);
    expect(nonAdmin.setMasterCatalogDoc).not.toHaveBeenCalled();

    const shadowAdmin = createFakeMasterDeps({
      writeGuardConfig: { mode: 'allowlist', allowlistRaw: 'usr_only_qa' },
    });
    const shadowRepo = createMasterCatalogRepository(shadowAdmin.deps);

    await expect(
      shadowRepo.publishExerciseOverride('usr_admin', 'db_bench_press', {
        libraryGroup: 'fitness',
      })
    ).rejects.toThrow(/Salt-Okunur/i);
    expect(shadowAdmin.setMasterCatalogDoc).not.toHaveBeenCalled();
  });

  it('publishes clean dropUndefinedKeys + stripForbiddenCloudSecrets payload with merge: true for valid admin', async () => {
    const { deps, setMasterCatalogDoc, getCloudDoc } = createFakeMasterDeps();
    const repo = createMasterCatalogRepository(deps);

    const dirtyOverride = {
      primaryMuscles: ['chest', 'shoulders'],
      secondaryMuscles: ['triceps'],
      requiredEquipments: ['dumbbell', 'bench'],
      libraryGroup: 'fitness' as const,
      adminEditedAt: undefined,
      geminiApiKey: 'AIzaSySecretLeakShouldBeStripped123456',
    } as unknown as Parameters<typeof repo.publishExerciseOverride>[2];

    await repo.publishExerciseOverride('usr_admin', 'db_bench_press', dirtyOverride);

    expect(setMasterCatalogDoc).toHaveBeenCalledTimes(1);
    const [writtenPayload, writeOpts] = setMasterCatalogDoc.mock.calls[0]!;
    expect(writeOpts).toEqual({ merge: true });
    expect(writtenPayload.version).toBe(413);
    expect(JSON.stringify(writtenPayload)).not.toContain('AIzaSy');
    expect(JSON.stringify(writtenPayload)).not.toContain('geminiApiKey');
    expect(Object.values(writtenPayload)).not.toContain(undefined);

    const parsedOverrides = JSON.parse(String(getCloudDoc()?.exerciseOverridesJson || '{}'));
    expect(parsedOverrides.db_bench_press.primaryMuscles).toEqual(['chest', 'shoulders']);
    expect(parsedOverrides.db_bench_press.geminiApiKey).toBeUndefined();
  });

  it('throws on transient getMasterCatalogDoc failure instead of clobbering existing overrides', async () => {
    const { deps, setMasterCatalogDoc } = createFakeMasterDeps({
      getMasterCatalogDoc: vi.fn(async () => {
        throw new Error('Firestore geçici bağlantı hatası');
      }),
    });
    const repo = createMasterCatalogRepository(deps);

    await expect(
      repo.publishExerciseOverride('usr_admin', 'db_bench_press', {
        libraryGroup: 'functional',
      })
    ).rejects.toThrow(/Firestore geçici bağlantı hatası/);
    expect(setMasterCatalogDoc).not.toHaveBeenCalled();
  });
});

describe('excludedExercisesRepository', () => {
  function createFakeExcludedDeps(
    overrides: Partial<ExcludedExercisesRepositoryDeps> = {},
    initialStorage: Record<string, string> = {}
  ) {
    const storage = createMemoryStorage(initialStorage);
    const currentTime = { value: 1_760_000_100_000 };
    const userStateDocs = new Map<string, Record<string, unknown>>([
      [
        'usr_ayse',
        {
          excludedExercises: [],
          excludedExercisesUpdatedAt: 1_759_000_000_000,
          mobilityTests: { ankleWallCm: 11, shoulderPass: true },
          garminManifests: {
            __watchVault: { sealedToken: 'v1_opaque_vault', updatedAt: 12345 },
            '2026-11-01': { workoutId: 'w_1' },
          },
        },
      ],
    ]);

    const getUserStateDoc = vi.fn(async (uid: string) => userStateDocs.get(uid) ?? null);
    const setUserStateDoc = vi.fn(
      async (uid: string, patch: Record<string, unknown>, options?: { merge?: boolean }) => {
        const existing = userStateDocs.get(uid) ?? {};
        userStateDocs.set(uid, options?.merge ? { ...existing, ...patch } : { ...patch });
      }
    );

    const deps: ExcludedExercisesRepositoryDeps = {
      storage,
      now: () => currentTime.value,
      getUserStateDoc,
      setUserStateDoc,
      writeGuardConfig: { mode: 'open' },
      ...overrides,
    };

    return { deps, storage, userStateDocs, currentTime, getUserStateDoc, setUserStateDoc };
  }

  it('inherits legacy celik_excluded_exercises non-destructively into v2:excluded_exercises:{uid} without deleting legacy key', () => {
    const legacyValue = JSON.stringify(['bw_burpee', 'kb_snatch']);
    const { deps, storage } = createFakeExcludedDeps(
      {},
      { celik_excluded_exercises: legacyValue }
    );
    const repo = createExcludedExercisesRepository(deps);

    const excluded = repo.readExcludedIds('usr_ayse');
    expect(excluded).toEqual(['bw_burpee', 'kb_snatch']);
    expect(storage.getItem('v2:excluded_exercises:usr_ayse')).toBe(legacyValue);
    expect(storage.getItem('celik_excluded_exercises')).toBe(legacyValue);
  });

  it('toggles hide/unhide locally and syncs to user_state/{uid} via buildSafeUserStatePatch while preserving __watchVault and mobilityTests', async () => {
    const legacyValue = JSON.stringify(['bw_burpee']);
    const { deps, storage, userStateDocs, setUserStateDoc } = createFakeExcludedDeps(
      {},
      { celik_excluded_exercises: legacyValue }
    );
    const repo = createExcludedExercisesRepository(deps);

    // Hide db_bench_press
    const afterHide = await repo.toggleExcludedExercise('usr_ayse', 'db_bench_press');
    expect(afterHide).toEqual(['bw_burpee', 'db_bench_press']);
    expect(JSON.parse(storage.getItem('v2:excluded_exercises:usr_ayse')!)).toEqual([
      'bw_burpee',
      'db_bench_press',
    ]);
    // Legacy key must remain intact
    expect(storage.getItem('celik_excluded_exercises')).toBe(legacyValue);

    expect(setUserStateDoc).toHaveBeenCalledTimes(1);
    const [writtenUid, writtenPatch, writeOptions] = setUserStateDoc.mock.calls[0]!;
    expect(writtenUid).toBe('usr_ayse');
    expect(writeOptions).toEqual({ merge: true });
    expect(writtenPatch).toEqual({
      excludedExercises: ['bw_burpee', 'db_bench_press'],
      excludedExercisesUpdatedAt: 1_760_000_100_000,
    });
    expect(userStateDocs.get('usr_ayse')?.mobilityTests).toEqual({
      ankleWallCm: 11,
      shoulderPass: true,
    });
    expect(
      (userStateDocs.get('usr_ayse')?.garminManifests as Record<string, unknown>).__watchVault
    ).toEqual({ sealedToken: 'v1_opaque_vault', updatedAt: 12345 });

    // Unhide bw_burpee
    const afterUnhide = await repo.toggleExcludedExercise('usr_ayse', 'bw_burpee');
    expect(afterUnhide).toEqual(['db_bench_press']);
  });

  it('toggles locally in Shadow Mode without firing forbidden cloud writes', async () => {
    const { deps, storage, setUserStateDoc } = createFakeExcludedDeps({
      writeGuardConfig: { mode: 'allowlist', allowlistRaw: 'usr_other' },
    });
    const repo = createExcludedExercisesRepository(deps);

    const next = await repo.toggleExcludedExercise('usr_ayse', 'db_bench_press');
    expect(next).toEqual(['db_bench_press']);
    expect(JSON.parse(storage.getItem('v2:excluded_exercises:usr_ayse')!)).toEqual([
      'db_bench_press',
    ]);
    expect(setUserStateDoc).not.toHaveBeenCalled();
  });

  it('preserves existing cloud excludedExercises when toggling on a fresh device and supports hydrateExcludedIdsFromCloud', async () => {
    const { deps, storage, userStateDocs, setUserStateDoc } = createFakeExcludedDeps();
    userStateDocs.set('usr_ayse', {
      excludedExercises: ['bw_burpee', 'kb_snatch'],
      excludedExercisesUpdatedAt: 1_759_500_000_000,
      mobilityTests: { ankleWallCm: 11 },
    });
    const repo = createExcludedExercisesRepository(deps);

    // Fresh device has no v2 or legacy local key yet: toggling db_bench_press must union cloud exclusions
    const next = await repo.toggleExcludedExercise('usr_ayse', 'db_bench_press');
    expect(next).toEqual(['bw_burpee', 'kb_snatch', 'db_bench_press']);
    expect(JSON.parse(storage.getItem('v2:excluded_exercises:usr_ayse')!)).toEqual([
      'bw_burpee',
      'kb_snatch',
      'db_bench_press',
    ]);
    expect(setUserStateDoc).toHaveBeenCalledTimes(1);
    expect(userStateDocs.get('usr_ayse')?.excludedExercises).toEqual([
      'bw_burpee',
      'kb_snatch',
      'db_bench_press',
    ]);

    // Separate fresh device hydrating from cloud
    const freshStorage = createMemoryStorage();
    const hydrated = await repo.hydrateExcludedIdsFromCloud('usr_ayse', {
      storage: freshStorage,
    });
    expect(hydrated).toEqual(['bw_burpee', 'kb_snatch', 'db_bench_press']);
    expect(JSON.parse(freshStorage.getItem('v2:excluded_exercises:usr_ayse')!)).toEqual([
      'bw_burpee',
      'kb_snatch',
      'db_bench_press',
    ]);
  });
});

describe('customProgramsRepository', () => {
  function createFakeProgramsDeps(
    overrides: Partial<CustomProgramsRepositoryDeps> = {},
    initialUserState?: Record<string, unknown>
  ) {
    const storage = createMemoryStorage();
    const currentTime = { value: 1_760_000_200_000 };
    const userStateDocs = new Map<string, Record<string, unknown>>([
      [
        'usr_ayse',
        initialUserState ?? {
          customPrograms: [makeSampleProgram({ id: 'prog_1', title: 'İlk Program' })],
          deletedCustomProgramIds: [],
          mobilityTests: { thoracicRot: 45 },
          garminManifests: {
            __watchVault: { sealedToken: 'vault_keep_me' },
          },
        },
      ],
    ]);

    const getUserStateDoc = vi.fn(async (uid: string) => userStateDocs.get(uid) ?? null);
    const setUserStateDoc = vi.fn(
      async (uid: string, patch: Record<string, unknown>, options?: { merge?: boolean }) => {
        const existing = userStateDocs.get(uid) ?? {};
        userStateDocs.set(uid, options?.merge ? { ...existing, ...patch } : { ...patch });
      }
    );

    const deps: CustomProgramsRepositoryDeps = {
      storage,
      now: () => currentTime.value,
      getUserStateDoc,
      setUserStateDoc,
      writeGuardConfig: { mode: 'open' },
      ...overrides,
    };

    return { deps, storage, userStateDocs, currentTime, getUserStateDoc, setUserStateDoc };
  }

  it('supports overwrite (same ID) and save_as (new ID, original preserved)', async () => {
    const { deps, currentTime } = createFakeProgramsDeps();
    const repo = createCustomProgramsRepository(deps);

    currentTime.value += 1000;
    const overwritten = await repo.saveCustomProgram(
      'usr_ayse',
      makeSampleProgram({ id: 'prog_1', title: 'Güncel Üst Vücut' }),
      'overwrite'
    );
    expect(overwritten).toHaveLength(1);
    expect(overwritten[0]!.id).toBe('prog_1');
    expect(overwritten[0]!.title).toBe('Güncel Üst Vücut');

    currentTime.value += 1000;
    const cloned = await repo.saveCustomProgram(
      'usr_ayse',
      makeSampleProgram({ id: 'prog_1', title: 'Kopya Program' }),
      'save_as'
    );
    expect(cloned).toHaveLength(2);
    expect(cloned.some((p) => p.id === 'prog_1' && p.title === 'Güncel Üst Vücut')).toBe(true);
    const newCopy = cloned.find((p) => p.id !== 'prog_1');
    expect(newCopy).toBeDefined();
    expect(newCopy!.title).toBe('Kopya Program');
    expect(newCopy!.isCustom).toBe(true);
  });

  it('blocks writes in Shadow Mode and strips undefined + forbidden secrets', async () => {
    const shadow = createFakeProgramsDeps({
      writeGuardConfig: { mode: 'allowlist', allowlistRaw: 'usr_qa_only' },
    });
    const shadowRepo = createCustomProgramsRepository(shadow.deps);

    await expect(
      shadowRepo.saveCustomProgram('usr_ayse', makeSampleProgram(), 'save_as')
    ).rejects.toThrow(/Salt-Okunur/i);
    await expect(shadowRepo.deleteCustomProgram('usr_ayse', 'prog_1')).rejects.toThrow(
      /Salt-Okunur/i
    );
    expect(shadow.setUserStateDoc).not.toHaveBeenCalled();

    const open = createFakeProgramsDeps();
    const openRepo = createCustomProgramsRepository(open.deps);
    const dirtyProgram = {
      ...makeSampleProgram({ id: 'prog_clean_check', title: 'Temiz Program' }),
      splitName: undefined,
      geminiApiKey: 'AIzaSyMustNotReachFirestore1234567890',
      tredictToken: 'tok_secret',
    } as unknown as CustomProgram;

    await openRepo.saveCustomProgram('usr_ayse', dirtyProgram, 'overwrite');
    const [, writtenPatch] = open.setUserStateDoc.mock.calls[0]!;
    const serialized = JSON.stringify(writtenPatch);
    expect(serialized).not.toContain('AIzaSy');
    expect(serialized).not.toContain('geminiApiKey');
    expect(serialized).not.toContain('tredictToken');
    expect(serialized).not.toContain('"splitName":');
  });

  it('enforces max 200 programs when adding a new program while permitting overwrite at 200', async () => {
    const twoHundred = Array.from({ length: MAX_CUSTOM_PROGRAMS }, (_, idx) =>
      makeSampleProgram({
        id: `prog_${idx + 1}`,
        title: `Program ${idx + 1}`,
        updatedAt: 1_760_000_000_000 + idx,
      })
    );

    const { deps, setUserStateDoc } = createFakeProgramsDeps({}, {
      customPrograms: twoHundred,
      deletedCustomProgramIds: [],
    });
    const repo = createCustomProgramsRepository(deps);

    await expect(
      repo.saveCustomProgram(
        'usr_ayse',
        makeSampleProgram({ id: 'prog_201', title: 'Fazla Program' }),
        'save_as'
      )
    ).rejects.toThrow(/200/);
    expect(setUserStateDoc).not.toHaveBeenCalled();

    const updated = await repo.saveCustomProgram(
      'usr_ayse',
      makeSampleProgram({ id: 'prog_1', title: 'Program 1 Güncel' }),
      'overwrite'
    );
    expect(updated).toHaveLength(MAX_CUSTOM_PROGRAMS);
    expect(updated.find((p) => p.id === 'prog_1')?.title).toBe('Program 1 Güncel');
  });

  it('records deletedCustomProgramIds tombstones on delete while preserving untouched user_state fields', async () => {
    const { deps, userStateDocs, setUserStateDoc } = createFakeProgramsDeps();
    const repo = createCustomProgramsRepository(deps);

    const remaining = await repo.deleteCustomProgram('usr_ayse', 'prog_1');
    expect(remaining).toEqual([]);

    expect(setUserStateDoc).toHaveBeenCalledTimes(1);
    const [, patch, opts] = setUserStateDoc.mock.calls[0]!;
    expect(opts).toEqual({ merge: true });
    expect(patch.customPrograms).toEqual([]);
    expect(patch.deletedCustomProgramIds).toContain('prog_1');

    const stored = userStateDocs.get('usr_ayse')!;
    expect(stored.mobilityTests).toEqual({ thoracicRot: 45 });
    expect((stored.garminManifests as Record<string, unknown>).__watchVault).toEqual({
      sealedToken: 'vault_keep_me',
    });
  });

  it('rejects overwrite on classic templates (celik_kodu_day1 and alias el_codigo_day1) while save_as clones cleanly', async () => {
    const { deps, setUserStateDoc } = createFakeProgramsDeps();
    const repo = createCustomProgramsRepository(deps);

    await expect(
      repo.saveCustomProgram(
        'usr_ayse',
        makeSampleProgram({ id: 'celik_kodu_day1', title: 'Klasik Gün 1' }),
        'overwrite'
      )
    ).rejects.toThrow(/Klasik şablonların üzerine yazılamaz/i);

    await expect(
      repo.saveCustomProgram(
        'usr_ayse',
        makeSampleProgram({ id: 'el_codigo_day1', title: 'Alias Klasik Gün 1' }),
        'overwrite'
      )
    ).rejects.toThrow(/Klasik şablonların üzerine yazılamaz/i);
    expect(setUserStateDoc).not.toHaveBeenCalled();

    const cloned = await repo.saveCustomProgram(
      'usr_ayse',
      makeSampleProgram({ id: 'el_codigo_day1', title: 'Klonlanmış Gün 1' }),
      'save_as'
    );
    expect(setUserStateDoc).toHaveBeenCalledTimes(1);
    const cloneEntry = cloned.find((p) => p.title === 'Klonlanmış Gün 1');
    expect(cloneEntry).toBeDefined();
    expect(cloneEntry!.id).not.toBe('el_codigo_day1');
    expect(cloneEntry!.id).not.toBe('celik_kodu_day1');
    expect(cloneEntry!.isCustom).toBe(true);
  });
});
