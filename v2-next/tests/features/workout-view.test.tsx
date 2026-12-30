// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import React from 'react';
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppShell } from '@/components/shell/AppShell';
import type { AuthUserIdentity } from '@/data/firebase/auth-repository';
import type { DeviceKeysStorage } from '@/data/local/device-keys';
import {
  createScheduleRepository,
  V2_LAST_GENERATED_WORKOUT_PREFIX,
  type DateScheduleMap,
  type ScheduleStateSnapshot,
  type WeeklyScheduleMap,
} from '@/data/generator/schedule-repository';
import type {
  CompleteWorkoutSessionResult,
  PullWatchActivitiesResult,
  PushWorkoutToWatchResult,
} from '@/data/workout/workout-repository';
import {
  applyExerciseOverrides,
  getBaseExercises,
} from '@/domain/catalog/catalog';
import type { WorkoutLogRecord } from '@/domain/history/history-engine';
import {
  initializeActiveWorkoutSession,
  type ActiveWorkoutDraftState,
  type FinalizeWorkoutMeta,
} from '@/domain/workout/workout-engine';
import {
  AuthProvider,
  type AuthContextRepository,
} from '@/features/auth/AuthContext';
import { WorkoutView } from '@/features/workout/WorkoutView';

vi.mock('next/navigation', () => ({
  useRouter: () => ({
    push: vi.fn(),
    replace: vi.fn(),
  }),
}));

const PICTOGRAPHIC_RE = /\p{Extended_Pictographic}/u;
const FROZEN_NOW_MS = Date.parse('2026-11-18T14:00:00.000Z');

const originalWriteGuardMode = process.env.NEXT_PUBLIC_WRITE_GUARD_MODE;
const originalAllowlist = process.env.NEXT_PUBLIC_CLOUD_WRITE_ALLOWLIST;
const originalServerWriteGuardMode = process.env.WRITE_GUARD_MODE;
const originalServerAllowlist = process.env.CLOUD_WRITE_ALLOWLIST;

function setWriteGuardEnv(mode: string, allowlist = ''): void {
  process.env.WRITE_GUARD_MODE = mode;
  process.env.CLOUD_WRITE_ALLOWLIST = allowlist;
  process.env.NEXT_PUBLIC_WRITE_GUARD_MODE = mode;
  process.env.NEXT_PUBLIC_CLOUD_WRITE_ALLOWLIST = allowlist;
}

function createMemoryStorage(seed: Record<string, string> = {}) {
  const store = new Map(Object.entries(seed));
  const storage: DeviceKeysStorage & { store: Map<string, string> } = {
    store,
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => {
      store.set(key, value);
    },
    removeItem: (key: string) => {
      store.delete(key);
    },
  };
  return storage;
}

function createFakeAuthRepo(
  overrides: Partial<AuthContextRepository> = {}
): AuthContextRepository {
  return {
    signInWithCredentials: vi.fn(async () => ({
      status: 'invalid_credentials' as const,
      message: 'Hatalı giriş',
    })),
    signInWithGoogle: vi.fn(async () => ({
      status: 'error' as const,
      message: 'İptal edildi',
    })),
    registerAthleteApplication: vi.fn(async () => ({
      ok: true,
      status: 'pending' as const,
    })),
    requestPasswordReset: vi.fn(async () => ({ ok: true })),
    upgradeCurrentPassword: vi.fn(async () => ({ ok: true })),
    getUserRoleCached: vi.fn(async () => ({
      role: 'athlete' as const,
      appUid: 'usr_ayse',
    })),
    getUserProfileDoc: vi.fn(async () => ({
      id: 'usr_ayse',
      authUid: 'auth_ayse',
      username: 'ayse',
      name: 'Ayşe Yılmaz',
      email: 'ayse@example.com',
      role: 'athlete',
      status: 'approved',
      level: 'Orta Seviye',
      gender: 'Kadın',
      avatar: 'AY',
      mustChangePassword: false,
    })),
    updateOwnProfile: vi.fn(async () => ({ ok: true })),
    signOutCurrentUser: vi.fn(async () => {}),
    clearRoleCache: vi.fn(),
    ...overrides,
  };
}

function createFakeWorkoutRepos(options: {
  initialDraft?: ActiveWorkoutDraftState | null;
  lastGeneratedWorkout?: Record<string, unknown> | null;
  lastWeightsMap?: Record<string, number>;
  historyLogs?: WorkoutLogRecord[];
  shadowBlockedOnComplete?: boolean;
  pushResult?: PushWorkoutToWatchResult;
  pullResult?: PullWatchActivitiesResult;
} = {}) {
  let savedDraft: ActiveWorkoutDraftState | null = options.initialDraft ?? null;
  let lastGeneratedWorkout: Record<string, unknown> | null =
    options.lastGeneratedWorkout ?? null;
  const lastWeightsMap = { ...(options.lastWeightsMap ?? {}) };
  const historyLogs = [...(options.historyLogs ?? [])];
  const weeklySchedule: WeeklyScheduleMap = {};
  const dateSchedule: DateScheduleMap = {};
  const cloudWriteSpy = vi.fn();

  const catalogRepo = {
    loadHydratedCatalog: vi.fn(async () => ({
      exercises: applyExerciseOverrides(getBaseExercises(), null),
      overrides: {},
      version: 1,
      source: 'base' as const,
    })),
  };

  const excludedRepo = {
    readExcludedIds: vi.fn(() => [] as string[]),
    hydrateExcludedIdsFromCloud: vi.fn(async () => [] as string[]),
  };

  const historyRepo = {
    listWorkoutLogs: vi.fn(async () => historyLogs),
  };

  const metricsRepo = {
    listScaleLogs: vi.fn(async () => []),
  };

  const scheduleRepo = {
    readLocalScheduleState: vi.fn(
      (): ScheduleStateSnapshot => ({
        weeklySchedule,
        nextWeeklySchedule: {},
        dateSchedule,
        lastGeneratedWorkout,
      })
    ),
    loadScheduleState: vi.fn(
      async (): Promise<ScheduleStateSnapshot> => ({
        weeklySchedule,
        nextWeeklySchedule: {},
        dateSchedule,
        lastGeneratedWorkout,
      })
    ),
    clearLastGeneratedWorkoutLocal: vi.fn(() => {
      lastGeneratedWorkout = null;
    }),
  };

  const workoutRepo = {
    readActiveWorkoutDraft: vi.fn(() => savedDraft),
    saveActiveWorkoutDraft: vi.fn(
      (_uid: string, draft: ActiveWorkoutDraftState) => {
        savedDraft = draft;
        return draft;
      }
    ),
    clearActiveWorkoutDraft: vi.fn(() => {
      savedDraft = null;
    }),
    readLastExerciseWeights: vi.fn(() => lastWeightsMap),
    completeWorkoutSession: vi.fn(
      async (
        _uid: string,
        draft: ActiveWorkoutDraftState,
        meta: FinalizeWorkoutMeta & Record<string, unknown> = {}
      ): Promise<CompleteWorkoutSessionResult> => {
        const shadowBlocked = options.shadowBlockedOnComplete ?? false;
        if (!shadowBlocked) {
          cloudWriteSpy(draft, meta);
        }
        savedDraft = null;
        const log: WorkoutLogRecord = {
          id: `log_${FROZEN_NOW_MS}`,
          date: '2026-11-18',
          program: meta.programName || draft.session.title,
          title: meta.programName || draft.session.title,
          duration: meta.durationMin || 35,
          totalVolumeKg: 480,
          totalSetsCompleted: 2,
          totalRepsCompleted: 20,
          muscleGroups: ['Göğüs'],
          exercises: [],
          timestamp: FROZEN_NOW_MS,
        };
        return {
          log,
          logs: [log, ...historyLogs],
          cloudSynced: !shadowBlocked,
          shadowBlocked,
          ...(shadowBlocked
            ? {
                warning:
                  'Salt-Okunur Doğrulama Modu: "workout-complete" yazma işlemi bu kullanıcı için engellendi.',
              }
            : {}),
        };
      }
    ),
    pushWorkoutToWatch: vi.fn(
      async (): Promise<PushWorkoutToWatchResult> =>
        options.pushResult ?? {
          ok: true,
          provider: 'tredict_live_calendar',
          count: 1,
          status: 200,
        }
    ),
    pullWatchActivities: vi.fn(
      async (): Promise<PullWatchActivitiesResult> =>
        options.pullResult ?? {
          ok: true,
          provider: 'tredict',
          status: 200,
          activities: [
            {
              id: 'watch_act_1',
              date: '2026-11-18T13:30:00Z',
              title: 'Güç Antrenmanı',
              summary: {
                duration: 2400,
                calories: 320,
                averageHR: 134,
                maxHR: 162,
              },
            },
          ],
        }
    ),
  };

  return {
    catalogRepo,
    excludedRepo,
    historyRepo,
    metricsRepo,
    scheduleRepo,
    workoutRepo,
    cloudWriteSpy,
    getSavedDraft: () => savedDraft,
  };
}

function renderWorkoutWithSession(
  ui: React.ReactElement,
  options: {
    authUser?: AuthUserIdentity | null;
    storage?: DeviceKeysStorage;
    authRepo?: AuthContextRepository;
  } = {}
) {
  const storage = options.storage ?? createMemoryStorage();
  const authRepo = options.authRepo ?? createFakeAuthRepo();
  const currentUser =
    options.authUser === undefined
      ? { uid: 'auth_ayse', email: 'ayse@example.com', displayName: 'Ayşe Yılmaz' }
      : options.authUser;

  return render(
    <AuthProvider
      repository={authRepo}
      storage={storage}
      subscribeAuthState={(cb) => {
        cb(currentUser);
        return () => {};
      }}
      getCurrentAuthUser={() => currentUser}
    >
      <AppShell activeTab="workout">{ui}</AppShell>
    </AuthProvider>
  );
}

describe('WorkoutView and WatchSyncModal (Phase 5 Task 5.2)', () => {
  beforeEach(() => {
    setWriteGuardEnv('allowlist', '');
    window.scrollTo = vi.fn();
    HTMLElement.prototype.scrollIntoView = vi.fn();
  });

  afterEach(() => {
    cleanup();
    vi.useRealTimers();
    vi.restoreAllMocks();
    process.env.NEXT_PUBLIC_WRITE_GUARD_MODE = originalWriteGuardMode;
    process.env.NEXT_PUBLIC_CLOUD_WRITE_ALLOWLIST = originalAllowlist;
    process.env.WRITE_GUARD_MODE = originalServerWriteGuardMode;
    process.env.CLOUD_WRITE_ALLOWLIST = originalServerAllowlist;
  });

  it('allows browsing before login, renders Studio launchpad without yellow/orange guide banners, and starts Kendi Programını Kur directly', async () => {
    const repos = createFakeWorkoutRepos();
    const { container } = renderWorkoutWithSession(
      <WorkoutView
        workoutRepo={repos.workoutRepo}
        scheduleRepo={repos.scheduleRepo}
        catalogRepo={repos.catalogRepo}
        excludedRepo={repos.excludedRepo}
        historyRepo={repos.historyRepo}
        metricsRepo={repos.metricsRepo}
        nowMs={FROZEN_NOW_MS}
      />,
      { authUser: null }
    );

    expect(screen.getByRole('heading', { name: 'Antrenman Stüdyosu' })).toBeInTheDocument();
    expect(container.textContent).not.toContain('Bu Bir Defter Değil');
    expect(container.textContent).not.toContain('Sıradaki Adım');
    expect(PICTOGRAPHIC_RE.test(container.textContent || '')).toBe(false);

    const startStudioBtn = screen.getByRole('button', { name: 'Kendi Programını Kur' });
    fireEvent.click(startStudioBtn);

    await waitFor(() => {
      expect(repos.workoutRepo.saveActiveWorkoutDraft).toHaveBeenCalled();
    });
    expect(screen.getByRole('button', { name: 'Hareket Ekle' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Antrenmanı Bitir' })).toBeInTheDocument();
    expect(PICTOGRAPHIC_RE.test(document.body.textContent || '')).toBe(false);
  });

  it('loads lastGeneratedWorkout when no active draft exists and blocks ghost kg inputs on pure bodyweight exercises', async () => {
    const repos = createFakeWorkoutRepos({
      lastGeneratedWorkout: {
        id: 'gen_1',
        title: 'İtme ve Merkez',
        style: 'straight',
        scheme: { sets: 2, reps: '8-12', rest: 45 },
        exercises: [
          {
            id: 'db_bench_press',
            name: 'Dambıl Bench Press',
            equipment: 'dumbbell',
            primaryMuscles: ['chest'],
            targetSets: 2,
            targetReps: '10',
          },
          {
            id: 'bw_pushup',
            name: 'Şınav',
            equipment: 'bodyweight',
            primaryMuscles: ['chest'],
            targetSets: 2,
            targetReps: '12',
          },
          {
            id: 'bw_plank',
            name: 'Plank',
            equipment: 'bodyweight',
            primaryMuscles: ['core'],
            targetSets: 1,
            targetReps: '40 sn',
          },
        ],
      },
      lastWeightsMap: {
        db_bench_press: 22.5,
        bw_pushup: 45,
        bw_plank: 60,
      },
    });

    const { container } = renderWorkoutWithSession(
      <WorkoutView
        workoutRepo={repos.workoutRepo}
        scheduleRepo={repos.scheduleRepo}
        catalogRepo={repos.catalogRepo}
        excludedRepo={repos.excludedRepo}
        historyRepo={repos.historyRepo}
        metricsRepo={repos.metricsRepo}
        nowMs={FROZEN_NOW_MS}
      />
    );

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'İtme ve Merkez' })).toBeInTheDocument();
    });

    // Switch to Liste mode to inspect all three exercises together
    fireEvent.click(screen.getByRole('tab', { name: 'Liste' }));

    const benchCard = screen.getByTestId('workout-exercise-card-db_bench_press');
    expect(within(benchCard).getByLabelText('Set 1 Ağırlık (kg)')).toHaveValue(22.5);

    const pushupCard = screen.getByTestId('workout-exercise-card-bw_pushup');
    expect(within(pushupCard).queryByLabelText(/Ağırlık \(kg\)/i)).toBeNull();
    expect(within(pushupCard).queryByDisplayValue('45')).toBeNull();
    expect(within(pushupCard).getAllByText('BW').length).toBe(2);

    const plankCard = screen.getByTestId('workout-exercise-card-bw_plank');
    expect(within(plankCard).queryByLabelText(/Ağırlık \(kg\)/i)).toBeNull();
    expect(within(plankCard).queryByDisplayValue('60')).toBeNull();
    expect(within(plankCard).getByLabelText('Set 1 Süre (sn)')).toBeInTheDocument();

    expect(PICTOGRAPHIC_RE.test(container.textContent || '')).toBe(false);
  });

  it('supports one-handed set logging, triggers Dinlenme rest timer, and auto-advances focus cleanly', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const draft = initializeActiveWorkoutSession(
      {
        id: 'sess_focus',
        title: 'Odak Akışı',
        scheme: { sets: 1, reps: '10', rest: 45 },
        exercises: [
          {
            id: 'db_bench_press',
            name: 'Dambıl Bench Press',
            equipment: 'dumbbell',
            primaryMuscles: ['chest'],
            targetSets: 1,
            targetReps: '10',
          },
          {
            id: 'cond_walking',
            name: 'Tempolu Yürüyüş',
            equipment: 'cardio',
            primaryMuscles: ['cardio'],
            targetSets: 1,
            targetReps: '20 dk',
          },
        ],
      },
      { nowMs: FROZEN_NOW_MS }
    );

    const repos = createFakeWorkoutRepos({ initialDraft: draft });

    renderWorkoutWithSession(
      <WorkoutView
        workoutRepo={repos.workoutRepo}
        scheduleRepo={repos.scheduleRepo}
        catalogRepo={repos.catalogRepo}
        excludedRepo={repos.excludedRepo}
        historyRepo={repos.historyRepo}
        metricsRepo={repos.metricsRepo}
        nowMs={FROZEN_NOW_MS}
      />
    );

    // Exercise 1 is focused initially
    expect(
      await screen.findByTestId('workout-exercise-card-db_bench_press')
    ).toBeInTheDocument();

    const weightInput = screen.getByLabelText('Set 1 Ağırlık (kg)');
    const repsInput = screen.getByLabelText('Set 1 Tekrar');
    fireEvent.change(weightInput, { target: { value: '24' } });
    fireEvent.change(repsInput, { target: { value: '12' } });

    const completeBtn = screen.getByRole('button', { name: 'Set 1 Tamamla' });
    fireEvent.click(completeBtn);

    // Rest timer ("Dinlenme") starts AND focus advances cleanly to exercise 2 (all sets of ex 1 completed)
    expect(screen.getByText('Dinlenme')).toBeInTheDocument();
    expect(screen.getByText('00:45')).toBeInTheDocument();
    expect(screen.getByTestId('workout-exercise-card-cond_walking')).toBeInTheDocument();
    expect(screen.getByLabelText('Set 1 Dakika (dk)')).toBeInTheDocument();

    act(() => {
      vi.advanceTimersByTime(2000);
    });
    expect(screen.getByText('00:43')).toBeInTheDocument();

    // Dismiss rest timer cleanly
    fireEvent.click(screen.getByRole('button', { name: 'Atla' }));
    expect(screen.queryByText('Dinlenme')).not.toBeInTheDocument();
  });

  it('quick-adds and swaps exercises via ExercisePickerModal with zero scroll-jump', async () => {
    const draft = initializeActiveWorkoutSession(
      {
        id: 'sess_swap',
        title: 'Değişim Testi',
        scheme: { sets: 2, reps: '10', rest: 45 },
        exercises: [
          {
            id: 'db_bench_press',
            name: 'Dambıl Bench Press',
            equipment: 'dumbbell',
            primaryMuscles: ['chest'],
            targetSets: 2,
            targetReps: '10',
          },
        ],
      },
      { nowMs: FROZEN_NOW_MS }
    );

    const repos = createFakeWorkoutRepos({ initialDraft: draft });

    renderWorkoutWithSession(
      <WorkoutView
        workoutRepo={repos.workoutRepo}
        scheduleRepo={repos.scheduleRepo}
        catalogRepo={repos.catalogRepo}
        excludedRepo={repos.excludedRepo}
        historyRepo={repos.historyRepo}
        metricsRepo={repos.metricsRepo}
        nowMs={FROZEN_NOW_MS}
      />
    );

    // Swap exercise via ExercisePickerModal
    await screen.findByTestId('workout-exercise-card-db_bench_press');
    fireEvent.click(screen.getByRole('button', { name: 'Değiştir' }));
    const dialog = screen.getByRole('dialog');
    const selectButtons = within(dialog).getAllByRole('button', { name: 'Seç' });
    expect(selectButtons.length).toBeGreaterThan(0);
    fireEvent.click(selectButtons[0]!);

    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });

    // Quick-add exercise via ExercisePickerModal
    fireEvent.click(screen.getByRole('button', { name: 'Hareket Ekle' }));
    const addDialog = screen.getByRole('dialog');
    const addButtons = within(addDialog).getAllByRole('button', { name: 'Ekle' });
    expect(addButtons.length).toBeGreaterThan(0);
    fireEvent.click(addButtons[0]!);

    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });

    // Zero scroll-jump verification
    expect(window.scrollTo).not.toHaveBeenCalled();
    expect(HTMLElement.prototype.scrollIntoView).not.toHaveBeenCalled();
    const exTabs = within(
      screen.getByRole('tablist', { name: 'Hareket Seçimi' })
    ).getAllByRole('tab');
    expect(exTabs).toHaveLength(2);
  });

  it('shows offline draft recovery banner, warns on unfinished sets, and blocks cloud write in Shadow Mode while saving locally', async () => {
    setWriteGuardEnv('allowlist', ''); // Shadow Mode active
    const draft = initializeActiveWorkoutSession(
      {
        id: 'sess_shadow',
        title: 'Gölge Testi',
        scheme: { sets: 2, reps: '10', rest: 45 },
        exercises: [
          {
            id: 'db_bench_press',
            name: 'Dambıl Bench Press',
            equipment: 'dumbbell',
            primaryMuscles: ['chest'],
            targetSets: 2,
            targetReps: '10',
          },
        ],
      },
      { nowMs: FROZEN_NOW_MS }
    );

    const repos = createFakeWorkoutRepos({
      initialDraft: draft,
      shadowBlockedOnComplete: true,
    });

    renderWorkoutWithSession(
      <WorkoutView
        workoutRepo={repos.workoutRepo}
        scheduleRepo={repos.scheduleRepo}
        catalogRepo={repos.catalogRepo}
        excludedRepo={repos.excludedRepo}
        historyRepo={repos.historyRepo}
        metricsRepo={repos.metricsRepo}
        nowMs={FROZEN_NOW_MS}
      />
    );

    // Offline draft recovery banner visible
    expect(await screen.findByText('Çevrimdışı taslak kurtarıldı')).toBeInTheDocument();

    // Complete 1 of 2 sets so 1 unfinished set remains
    await screen.findByText('Gölge Testi');
    fireEvent.click(screen.getByRole('button', { name: 'Set 1 Tamamla' }));

    // Open Finish dialog
    fireEvent.click(screen.getByRole('button', { name: 'Antrenmanı Bitir' }));
    const finishDialog = screen.getByRole('dialog', { name: 'Antrenmanı Tamamla' });
    expect(within(finishDialog).getByText(/1 tamamlanmamış set var/i)).toBeInTheDocument();

    fireEvent.click(within(finishDialog).getByRole('button', { name: 'Kaydet ve Bitir' }));

    await waitFor(() => {
      expect(repos.workoutRepo.completeWorkoutSession).toHaveBeenCalledTimes(1);
    });
    expect(repos.cloudWriteSpy).not.toHaveBeenCalled();
    expect(
      screen.getByText(/Salt-Okunur Doğrulama Modu.*bulut yazımı engellendi/i)
    ).toBeInTheDocument();
  });

  it('saves workout to cloud cleanly when write-allowed', async () => {
    setWriteGuardEnv('allowlist', 'usr_ayse');
    const draft = initializeActiveWorkoutSession(
      {
        id: 'sess_cloud',
        title: 'Bulut Kayıt',
        scheme: { sets: 1, reps: '10', rest: 45 },
        exercises: [
          {
            id: 'db_bench_press',
            name: 'Dambıl Bench Press',
            equipment: 'dumbbell',
            primaryMuscles: ['chest'],
            targetSets: 1,
            targetReps: '10',
          },
        ],
      },
      { nowMs: FROZEN_NOW_MS }
    );

    const repos = createFakeWorkoutRepos({
      initialDraft: draft,
      shadowBlockedOnComplete: false,
    });

    renderWorkoutWithSession(
      <WorkoutView
        workoutRepo={repos.workoutRepo}
        scheduleRepo={repos.scheduleRepo}
        catalogRepo={repos.catalogRepo}
        excludedRepo={repos.excludedRepo}
        historyRepo={repos.historyRepo}
        metricsRepo={repos.metricsRepo}
        nowMs={FROZEN_NOW_MS}
      />
    );

    await screen.findByText('Bulut Kayıt');
    fireEvent.click(screen.getByRole('button', { name: 'Set 1 Tamamla' }));
    fireEvent.click(screen.getByRole('button', { name: 'Antrenmanı Bitir' }));
    const finishDialog = screen.getByRole('dialog', { name: 'Antrenmanı Tamamla' });
    fireEvent.click(within(finishDialog).getByRole('button', { name: 'Kaydet ve Bitir' }));

    await waitFor(() => {
      expect(repos.cloudWriteSpy).toHaveBeenCalledTimes(1);
    });
    expect(screen.getByText('Bulut ve yerelde kaydedildi.')).toBeInTheDocument();
  });

  it('opens WatchSyncModal cleanly, closes with Escape/✕, disables sync in Shadow Mode or without token, and never leaks tokens', async () => {
    const SECRET_TREDICT_TOKEN = 'super_secret_tredict_token_9988';
    const draft = initializeActiveWorkoutSession(
      {
        id: 'sess_watch',
        title: 'Saat Testi',
        scheme: { sets: 2, reps: '10', rest: 45 },
        exercises: [
          {
            id: 'db_bench_press',
            name: 'Dambıl Bench Press',
            equipment: 'dumbbell',
            primaryMuscles: ['chest'],
            targetSets: 2,
            targetReps: '10',
          },
        ],
      },
      { nowMs: FROZEN_NOW_MS }
    );

    // 1. Shadow mode + missing token
    setWriteGuardEnv('allowlist', '');
    const repos = createFakeWorkoutRepos({ initialDraft: draft });
    renderWorkoutWithSession(
      <WorkoutView
        workoutRepo={repos.workoutRepo}
        scheduleRepo={repos.scheduleRepo}
        catalogRepo={repos.catalogRepo}
        excludedRepo={repos.excludedRepo}
        historyRepo={repos.historyRepo}
        metricsRepo={repos.metricsRepo}
        nowMs={FROZEN_NOW_MS}
      />
    );

    await screen.findByText('Saat Testi');
    fireEvent.click(screen.getByRole('button', { name: 'Saat Senkronu' }));
    let watchDialog = screen.getByRole('dialog', { name: 'Saat Senkronu' });
    expect(within(watchDialog).getByRole('button', { name: 'Saate Gönder' })).toBeDisabled();
    expect(within(watchDialog).getByRole('button', { name: 'Saatten Çek' })).toBeDisabled();

    // Closes with Escape
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.queryByRole('dialog', { name: 'Saat Senkronu' })).not.toBeInTheDocument();

    // Re-open and close with ✕
    fireEvent.click(screen.getByRole('button', { name: 'Saat Senkronu' }));
    watchDialog = screen.getByRole('dialog', { name: 'Saat Senkronu' });
    fireEvent.click(within(watchDialog).getByRole('button', { name: 'Kapat' }));
    expect(screen.queryByRole('dialog', { name: 'Saat Senkronu' })).not.toBeInTheDocument();

    cleanup();

    // 2. Write-allowed WITHOUT token -> still disabled
    setWriteGuardEnv('allowlist', 'usr_ayse');
    renderWorkoutWithSession(
      <WorkoutView
        workoutRepo={repos.workoutRepo}
        scheduleRepo={repos.scheduleRepo}
        catalogRepo={repos.catalogRepo}
        excludedRepo={repos.excludedRepo}
        historyRepo={repos.historyRepo}
        metricsRepo={repos.metricsRepo}
        nowMs={FROZEN_NOW_MS}
      />
    );

    await screen.findByText('Saat Testi');
    fireEvent.click(screen.getByRole('button', { name: 'Saat Senkronu' }));
    watchDialog = screen.getByRole('dialog', { name: 'Saat Senkronu' });
    expect(within(watchDialog).getByRole('button', { name: 'Saate Gönder' })).toBeDisabled();
    expect(within(watchDialog).getByRole('button', { name: 'Saatten Çek' })).toBeDisabled();

    cleanup();

    // 3. Write-allowed WITH device token -> enabled, works, never leaks token in DOM
    const storageWithToken = createMemoryStorage({
      'v2:tredict_token:usr_ayse': SECRET_TREDICT_TOKEN,
    });
    renderWorkoutWithSession(
      <WorkoutView
        workoutRepo={repos.workoutRepo}
        scheduleRepo={repos.scheduleRepo}
        catalogRepo={repos.catalogRepo}
        excludedRepo={repos.excludedRepo}
        historyRepo={repos.historyRepo}
        metricsRepo={repos.metricsRepo}
        getIdToken={async () => 'fake_id_token'}
        nowMs={FROZEN_NOW_MS}
      />,
      { storage: storageWithToken }
    );

    await screen.findByText('Saat Testi');
    fireEvent.click(screen.getByRole('button', { name: 'Saat Senkronu' }));
    watchDialog = screen.getByRole('dialog', { name: 'Saat Senkronu' });

    const pushBtn = within(watchDialog).getByRole('button', { name: 'Saate Gönder' });
    const pullBtn = within(watchDialog).getByRole('button', { name: 'Saatten Çek' });
    expect(pushBtn).toBeEnabled();
    expect(pullBtn).toBeEnabled();

    // Ensure token is never rendered anywhere in DOM
    expect(document.body.innerHTML).not.toContain(SECRET_TREDICT_TOKEN);

    fireEvent.click(pushBtn);
    await waitFor(() => {
      expect(repos.workoutRepo.pushWorkoutToWatch).toHaveBeenCalledTimes(1);
    });
    expect(within(watchDialog).getByText('Antrenman saate gönderildi.')).toBeInTheDocument();

    fireEvent.click(pullBtn);
    await waitFor(() => {
      expect(repos.workoutRepo.pullWatchActivities).toHaveBeenCalledTimes(1);
    });
    expect(within(watchDialog).getByText('Güç Antrenmanı')).toBeInTheDocument();
    expect(document.body.innerHTML).not.toContain(SECRET_TREDICT_TOKEN);
    expect(PICTOGRAPHIC_RE.test(document.body.textContent || '')).toBe(false);

    // Topmost dialog guard: Escape does not close WatchSyncModal when another dialog is above it
    const nestedDialog = document.createElement('div');
    nestedDialog.setAttribute('role', 'dialog');
    document.body.appendChild(nestedDialog);
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.getByRole('dialog', { name: 'Saat Senkronu' })).toBeInTheDocument();
    document.body.removeChild(nestedDialog);

    // Seansa İşle applies non-date telemetry text cleanly
    fireEvent.click(within(watchDialog).getByRole('button', { name: 'Seansa İşle' }));
    expect(screen.queryByRole('dialog', { name: 'Saat Senkronu' })).not.toBeInTheDocument();
    expect(screen.getByText(/Saat Verisi: 40:00 • Ort 134 bpm • Zirve 162 bpm/)).toBeInTheDocument();
  });

  it('clears lastGeneratedWorkout on finish so remounting WorkoutView opens Studio Launchpad instead of re-opening finished workout', async () => {
    setWriteGuardEnv('allowlist', 'usr_ayse');

    // Verify repository-level clearLastGeneratedWorkoutLocal preserves celik_* legacy keys
    const memStorage = createMemoryStorage({
      celik_kodu_last_generated_workout: JSON.stringify({ id: 'v1_gen', title: 'V1' }),
      [`${V2_LAST_GENERATED_WORKOUT_PREFIX}usr_ayse`]: JSON.stringify({
        id: 'gen_once',
        title: 'Tek Seferlik',
      }),
    });
    const realScheduleRepo = createScheduleRepository({
      storage: memStorage,
      now: () => FROZEN_NOW_MS,
      getUserStateDoc: async () => null,
      setUserStateDoc: async () => {},
    });
    realScheduleRepo.clearLastGeneratedWorkoutLocal('usr_ayse');
    expect(memStorage.getItem(`${V2_LAST_GENERATED_WORKOUT_PREFIX}usr_ayse`)).toBeNull();
    expect(memStorage.getItem('celik_kodu_last_generated_workout')).not.toBeNull();
    expect(realScheduleRepo.readLocalScheduleState('usr_ayse').lastGeneratedWorkout).toBeNull();

    // Verify WorkoutView finish flow clears lastGeneratedWorkout and remount renders Launchpad
    const repos = createFakeWorkoutRepos({
      lastGeneratedWorkout: {
        id: 'gen_finish_once',
        title: 'Tek Seferlik Seans',
        style: 'straight',
        scheme: { sets: 1, reps: '10', rest: 45 },
        exercises: [
          {
            id: 'db_bench_press',
            name: 'Dambıl Bench Press',
            equipment: 'dumbbell',
            primaryMuscles: ['chest'],
            targetSets: 1,
            targetReps: '10',
          },
        ],
      },
      shadowBlockedOnComplete: false,
    });

    const { unmount } = renderWorkoutWithSession(
      <WorkoutView
        workoutRepo={repos.workoutRepo}
        scheduleRepo={repos.scheduleRepo}
        catalogRepo={repos.catalogRepo}
        excludedRepo={repos.excludedRepo}
        historyRepo={repos.historyRepo}
        metricsRepo={repos.metricsRepo}
        nowMs={FROZEN_NOW_MS}
      />
    );

    await screen.findByRole('heading', { name: 'Tek Seferlik Seans' });
    fireEvent.click(screen.getByRole('button', { name: 'Set 1 Tamamla' }));

    const finishTrigger = screen.getByRole('button', { name: 'Antrenmanı Bitir' });
    finishTrigger.focus();
    fireEvent.click(finishTrigger);
    const finishDialog = screen.getByRole('dialog', { name: 'Antrenmanı Tamamla' });

    // Closing FinishWorkoutModal with Escape restores focus to trigger
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.queryByRole('dialog', { name: 'Antrenmanı Tamamla' })).not.toBeInTheDocument();
    expect(document.activeElement).toBe(finishTrigger);

    // Re-open and confirm finish
    fireEvent.click(finishTrigger);
    const reopenedDialog = screen.getByRole('dialog', { name: 'Antrenmanı Tamamla' });
    fireEvent.click(within(reopenedDialog).getByRole('button', { name: 'Kaydet ve Bitir' }));

    await waitFor(() => {
      expect(repos.scheduleRepo.clearLastGeneratedWorkoutLocal).toHaveBeenCalledWith('usr_ayse');
      expect(screen.getByText('Antrenman Tamamlandı')).toBeInTheDocument();
    });

    unmount();

    // Remounting /workout now opens Studio Launchpad instead of re-opening finished workout
    renderWorkoutWithSession(
      <WorkoutView
        workoutRepo={repos.workoutRepo}
        scheduleRepo={repos.scheduleRepo}
        catalogRepo={repos.catalogRepo}
        excludedRepo={repos.excludedRepo}
        historyRepo={repos.historyRepo}
        metricsRepo={repos.metricsRepo}
        nowMs={FROZEN_NOW_MS}
      />
    );

    expect(await screen.findByRole('heading', { name: 'Antrenman Stüdyosu' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Kendi Programını Kur' })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Tek Seferlik Seans' })).not.toBeInTheDocument();
  });

  it('renders real OpenGym video/media previews (never seq_*.svg) for active workout exercises', async () => {
    const draft = initializeActiveWorkoutSession(
      {
        id: 'sess_media_1',
        title: 'Medya Testi',
        scheme: { sets: 3, reps: '12', rest: 60 },
        exercises: [
          {
            id: 'mach_leg_curl',
            name: 'Leg Curl',
            equipment: 'machine',
            primaryMuscles: ['hamstrings'],
            targetSets: 3,
            targetReps: '12',
          },
        ],
      },
      { nowMs: FROZEN_NOW_MS }
    );
    const repos = createFakeWorkoutRepos({ initialDraft: draft });

    const { container } = renderWorkoutWithSession(
      <WorkoutView
        workoutRepo={repos.workoutRepo}
        scheduleRepo={repos.scheduleRepo}
        catalogRepo={repos.catalogRepo}
        excludedRepo={repos.excludedRepo}
        historyRepo={repos.historyRepo}
        metricsRepo={repos.metricsRepo}
        nowMs={FROZEN_NOW_MS}
      />
    );

    const card = await screen.findByTestId('workout-exercise-card-mach_leg_curl');
    const video = card.querySelector('video');
    expect(video).not.toBeNull();
    expect(video?.getAttribute('src')).toBe(
      'https://feritkantarci.github.io/celik-kodu-media/assets/opengym/clips/3195.mp4'
    );
    expect(container.innerHTML).not.toContain('diagrams/seq_');
  });
});
