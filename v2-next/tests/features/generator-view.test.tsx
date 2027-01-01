// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import React from 'react';
import {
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
import type {
  AiGenerateRequest,
  AiGenerateResponse,
  AiStatusResponse,
  DateScheduleMap,
  ScheduleSlot,
  ScheduleStateSnapshot,
  WeeklyScheduleMap,
} from '@/data/generator/schedule-repository';
import {
  applyExerciseOverrides,
  getBaseExercises,
} from '@/domain/catalog/catalog';
import type { WorkoutLogRecord } from '@/domain/history/history-engine';
import {
  AuthProvider,
  type AuthContextRepository,
} from '@/features/auth/AuthContext';
import { GeneratorView } from '@/features/generator/GeneratorView';

const mockPush = vi.fn();

vi.mock('next/navigation', () => ({
  useRouter: () => ({
    push: mockPush,
    replace: vi.fn(),
  }),
}));

const PICTOGRAPHIC_RE = /\p{Extended_Pictographic}/u;
const FROZEN_NOW_MS = Date.parse('2026-11-18T12:00:00.000Z'); // Wednesday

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

function createFakeGeneratorRepos(options: {
  excludedIds?: string[];
  history?: WorkoutLogRecord[];
  aiStatus?: AiStatusResponse;
  aiGenerateImpl?: (params: AiGenerateRequest) => Promise<AiGenerateResponse>;
} = {}) {
  const excludedIds = [...(options.excludedIds ?? [])];
  const history = [...(options.history ?? [])];
  let weeklySchedule: WeeklyScheduleMap = {};
  let nextWeeklySchedule: WeeklyScheduleMap = {};
  let dateSchedule: DateScheduleMap = {};
  let lastSavedDraft: Record<string, unknown> | null = null;

  const catalogRepo = {
    loadHydratedCatalog: vi.fn(async () => ({
      exercises: applyExerciseOverrides(getBaseExercises(), null),
      overrides: {},
      version: 1,
      source: 'base' as const,
    })),
  };

  const excludedRepo = {
    readExcludedIds: vi.fn(() => excludedIds),
    hydrateExcludedIdsFromCloud: vi.fn(async () => excludedIds),
  };

  const historyRepo = {
    listWorkoutLogs: vi.fn(async () => history),
  };

  const scheduleRepo = {
    readLocalScheduleState: vi.fn(
      (): ScheduleStateSnapshot => ({
        weeklySchedule,
        nextWeeklySchedule,
        dateSchedule,
        lastGeneratedWorkout: lastSavedDraft,
      })
    ),
    loadScheduleState: vi.fn(
      async (): Promise<ScheduleStateSnapshot> => ({
        weeklySchedule,
        nextWeeklySchedule,
        dateSchedule,
        lastGeneratedWorkout: lastSavedDraft,
      })
    ),
    saveWeeklySchedule: vi.fn(async (_uid: string, next: WeeklyScheduleMap) => {
      weeklySchedule = next;
      return next;
    }),
    saveNextWeeklySchedule: vi.fn(async (_uid: string, next: WeeklyScheduleMap) => {
      nextWeeklySchedule = next;
      return next;
    }),
    saveDateScheduleEntry: vi.fn(
      async (_uid: string, dateYmd: string, entry: ScheduleSlot) => {
        dateSchedule = { ...dateSchedule, [dateYmd]: entry };
        return dateSchedule;
      }
    ),
    saveLastGeneratedWorkoutLocal: vi.fn(
      (_uid: string, workout: Record<string, unknown>) => {
        lastSavedDraft = workout;
        return workout;
      }
    ),
    fetchAiStatus: vi.fn(
      async (): Promise<AiStatusResponse> =>
        options.aiStatus ?? { ok: true, configured: false, status: 200 }
    ),
    requestAiGenerate: vi.fn(
      async (params: AiGenerateRequest): Promise<AiGenerateResponse> => {
        if (options.aiGenerateImpl) {
          return options.aiGenerateImpl(params);
        }
        return {
          ok: false,
          status: 503,
          layer: 'gemini-bridge',
          error: 'Yapay zekâ bağlantısı kapalı.',
        };
      }
    ),
  };

  return {
    catalogRepo,
    excludedRepo,
    historyRepo,
    scheduleRepo,
    getLastSavedDraft: () => lastSavedDraft,
  };
}

function renderWithSession(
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
      <AppShell activeTab="generator">{ui}</AppShell>
    </AuthProvider>
  );
}

describe('GeneratorView and ExercisePickerModal (Phase 4.2)', () => {
  beforeEach(() => {
    setWriteGuardEnv('allowlist', '');
    mockPush.mockReset();
    window.scrollTo = vi.fn();
    HTMLElement.prototype.scrollIntoView = vi.fn();
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    process.env.NEXT_PUBLIC_WRITE_GUARD_MODE = originalWriteGuardMode;
    process.env.NEXT_PUBLIC_CLOUD_WRITE_ALLOWLIST = originalAllowlist;
    process.env.WRITE_GUARD_MODE = originalServerWriteGuardMode;
    process.env.CLOUD_WRITE_ALLOWLIST = originalServerAllowlist;
  });

  it('renders two segmented modes, T82 simplified target muscles, equipment chips, and duration/style defaults with zero emojis', async () => {
    const repos = createFakeGeneratorRepos();
    const { container } = renderWithSession(
      <GeneratorView
        catalogRepo={repos.catalogRepo}
        excludedRepo={repos.excludedRepo}
        historyRepo={repos.historyRepo}
        scheduleRepo={repos.scheduleRepo}
        nowMs={FROZEN_NOW_MS}
        random={() => 0.25}
      />
    );

    // Two segmented modes
    const modeTablist = screen.getByRole('tablist', { name: 'Üretici Modu' });
    expect(within(modeTablist).getByRole('tab', { name: 'Klasik Seçim' })).toHaveAttribute(
      'aria-selected',
      'true'
    );
    expect(within(modeTablist).getByRole('tab', { name: 'Yapay Zekâ Koçu' })).toHaveAttribute(
      'aria-selected',
      'false'
    );

    // Simplified T82 target muscles
    for (const label of ['Tüm Vücut', 'Göğüs', 'Sırt', 'Omuz', 'Kol', 'Bacak', 'Karın']) {
      expect(screen.getByRole('button', { name: label })).toBeInTheDocument();
    }
    expect(screen.getByRole('button', { name: 'Tüm Vücut' })).toHaveAttribute(
      'aria-pressed',
      'true'
    );

    // Pre-selected duration & equipment defaults
    expect(screen.getByRole('button', { name: '45 dk' })).toHaveAttribute(
      'aria-pressed',
      'true'
    );
    for (const defaultEq of ['Dambıl', 'Sehpa', 'Kettlebell', 'Vücut Ağırlığı']) {
      expect(screen.getByRole('button', { name: defaultEq })).toHaveAttribute(
        'aria-pressed',
        'true'
      );
    }
    for (const offEq of ['Bar', 'Plaka']) {
      expect(screen.getByRole('button', { name: offEq })).toHaveAttribute(
        'aria-pressed',
        'false'
      );
    }

    // Style & goal selects with defaults
    const styleSelect = screen.getByLabelText('Set Düzeni') as HTMLSelectElement;
    const goalSelect = screen.getByLabelText('Hedef') as HTMLSelectElement;
    expect(styleSelect.value).toBe('superset');
    expect(goalSelect.value).toBe('hypertrophy');

    // Zero phone emojis anywhere in DOM
    expect(container.textContent).not.toMatch(PICTOGRAPHIC_RE);
  });

  it('generates a daily workout respecting excludedExercises and swaps an exercise inline via ExercisePickerModal without scroll jump or closing the drawer', async () => {
    const repos = createFakeGeneratorRepos({
      excludedIds: ['db_bench_press', 'db_goblet_squat'],
    });

    renderWithSession(
      <GeneratorView
        catalogRepo={repos.catalogRepo}
        excludedRepo={repos.excludedRepo}
        historyRepo={repos.historyRepo}
        scheduleRepo={repos.scheduleRepo}
        nowMs={FROZEN_NOW_MS}
        random={() => 0.15}
      />
    );

    await waitFor(() => {
      expect(repos.excludedRepo.hydrateExcludedIdsFromCloud).toHaveBeenCalled();
    });

    fireEvent.click(screen.getByRole('button', { name: 'Program Oluştur' }));

    const outputSection = await screen.findByTestId('generated-workout-output');
    const exerciseRows = within(outputSection).getAllByTestId('generated-exercise-row');
    expect(exerciseRows.length).toBeGreaterThanOrEqual(4);

    // Excluded exercises must never appear in generated output
    const renderedIds = exerciseRows.map((row) => row.getAttribute('data-exercise-id'));
    expect(renderedIds).not.toContain('db_bench_press');
    expect(renderedIds).not.toContain('db_goblet_squat');

    // Expand first exercise drawer and keep it open across inline swap
    const firstRow = exerciseRows[0]!;
    const firstOriginalId = firstRow.getAttribute('data-exercise-id');
    const detailBtn = within(firstRow).getByRole('button', { name: 'Detay' });
    fireEvent.click(detailBtn);
    expect(within(firstRow).getByTestId('exercise-inline-drawer')).toBeInTheDocument();

    // Open ExercisePickerModal via Değiştir
    fireEvent.click(within(firstRow).getByRole('button', { name: 'Değiştir' }));
    const dialog = await screen.findByRole('dialog');

    // Defaults to Aynı Bölge tab and shows horizontal equipment chips + clean picker names
    expect(within(dialog).getByRole('tab', { name: 'Aynı Bölge' })).toHaveAttribute(
      'aria-selected',
      'true'
    );
    expect(within(dialog).getByRole('tab', { name: 'Tümü' })).toBeInTheDocument();
    expect(within(dialog).getByRole('button', { name: 'Dambıl' })).toBeInTheDocument();

    // Switch to Tümü and verify clean picker names (e.g. parentheticals stripped / short name used)
    fireEvent.click(within(dialog).getByRole('tab', { name: 'Tümü' }));
    expect(within(dialog).getByPlaceholderText('Hareket ara...')).toBeInTheDocument();
    expect(within(dialog).queryByText('Dambıl Bench Press')).not.toBeInTheDocument(); // excluded

    // Switch back to Aynı Bölge and select the first replacement
    fireEvent.click(within(dialog).getByRole('tab', { name: 'Aynı Bölge' }));
    const selectButtons = within(dialog).getAllByRole('button', { name: 'Seç' });
    expect(selectButtons.length).toBeGreaterThan(0);
    fireEvent.click(selectButtons[0]!);

    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });

    // Swapped first row has new exercise ID AND its inline drawer stayed open!
    const updatedRows = within(
      screen.getByTestId('generated-workout-output')
    ).getAllByTestId('generated-exercise-row');
    expect(updatedRows[0]!.getAttribute('data-exercise-id')).not.toBe(firstOriginalId);
    expect(within(updatedRows[0]!).getByTestId('exercise-inline-drawer')).toBeInTheDocument();

    // Zero scroll-jump
    expect(window.scrollTo).not.toHaveBeenCalled();
    expect(HTMLElement.prototype.scrollIntoView).not.toHaveBeenCalled();
    expect(document.body.textContent).not.toMatch(PICTOGRAPHIC_RE);
  });

  it('generates a 7-day weekly plan with Takvime Ata disabled in Shadow Mode and Antrenmanı Başlat saving draft + navigating to /workout', async () => {
    const repos = createFakeGeneratorRepos();

    renderWithSession(
      <GeneratorView
        catalogRepo={repos.catalogRepo}
        excludedRepo={repos.excludedRepo}
        historyRepo={repos.historyRepo}
        scheduleRepo={repos.scheduleRepo}
        nowMs={FROZEN_NOW_MS}
        random={() => 0.35}
      />
    );

    fireEvent.click(screen.getByRole('button', { name: 'Haftalık Plan' }));
    fireEvent.click(screen.getByRole('button', { name: 'Haftalık Plan Oluştur' }));

    const weeklyCard = await screen.findByTestId('generated-weekly-plan');
    const dayRows = within(weeklyCard).getAllByTestId('weekly-day-row');
    expect(dayRows).toHaveLength(7);

    // Takvime Ata disabled in Shadow Mode
    const assignBtn = within(weeklyCard).getByRole('button', { name: 'Takvime Ata' });
    expect(assignBtn).toBeDisabled();
    expect(repos.scheduleRepo.saveWeeklySchedule).not.toHaveBeenCalled();

    // Antrenmanı Başlat saves local draft and navigates to /workout
    const startBtn = within(weeklyCard).getByRole('button', {
      name: 'Antrenmanı Başlat',
    });
    fireEvent.click(startBtn);

    expect(repos.scheduleRepo.saveLastGeneratedWorkoutLocal).toHaveBeenCalledTimes(1);
    expect(repos.getLastSavedDraft()).not.toBeNull();
    expect(mockPush).toHaveBeenCalledWith('/workout');
    expect(document.body.textContent).not.toMatch(PICTOGRAPHIC_RE);
  });

  it('enables Takvime Ata for an allowlisted authenticated user and saves weekly schedule to repository', async () => {
    setWriteGuardEnv('allowlist', 'usr_ayse');
    const repos = createFakeGeneratorRepos();

    renderWithSession(
      <GeneratorView
        catalogRepo={repos.catalogRepo}
        excludedRepo={repos.excludedRepo}
        historyRepo={repos.historyRepo}
        scheduleRepo={repos.scheduleRepo}
        nowMs={FROZEN_NOW_MS}
        random={() => 0.35}
      />
    );

    fireEvent.click(screen.getByRole('button', { name: 'Haftalık Plan' }));
    fireEvent.click(screen.getByRole('button', { name: 'Haftalık Plan Oluştur' }));

    const weeklyCard = await screen.findByTestId('generated-weekly-plan');
    const assignBtn = within(weeklyCard).getByRole('button', { name: 'Takvime Ata' });
    expect(assignBtn).toBeEnabled();
    fireEvent.click(assignBtn);

    await waitFor(() => {
      expect(
        repos.scheduleRepo.saveWeeklySchedule.mock.calls.length +
          repos.scheduleRepo.saveNextWeeklySchedule.mock.calls.length
      ).toBe(1);
    });
  });

  it('handles missing AI connection honestly (Bağlantı Kapalı), supports requestAiGenerate + Vazgeç cancel, and never leaks secrets', async () => {
    const secretGeminiKey = 'AIzaSySecretTestKey123456';
    const secretIdToken = 'eyJhbGciOiJSUzI1NiJ9.supersecret.signature';

    // 1) Disconnected state -> Bağlantı Kapalı
    const offlineRepos = createFakeGeneratorRepos({
      aiStatus: { ok: true, configured: false, status: 200 },
    });

    const { unmount } = renderWithSession(
      <GeneratorView
        catalogRepo={offlineRepos.catalogRepo}
        excludedRepo={offlineRepos.excludedRepo}
        historyRepo={offlineRepos.historyRepo}
        scheduleRepo={offlineRepos.scheduleRepo}
        nowMs={FROZEN_NOW_MS}
      />
    );

    fireEvent.click(screen.getByRole('tab', { name: 'Yapay Zekâ Koçu' }));
    await waitFor(() => {
      expect(screen.getByText('Bağlantı Kapalı')).toBeInTheDocument();
    });
    expect(document.body.textContent).not.toMatch(PICTOGRAPHIC_RE);
    unmount();

    // 2) Connected with local BYOK + slow response -> test Vazgeç cancel + valid generation without secret leaks
    let rejectPending: ((reason?: unknown) => void) | null = null;
    let callCount = 0;
    const storage = createMemoryStorage({
      'v2:gemini_api_key:usr_ayse': secretGeminiKey,
    });

    const onlineRepos = createFakeGeneratorRepos({
      aiStatus: { ok: true, configured: true, status: 200 },
      aiGenerateImpl: async ({ signal }) => {
        callCount += 1;
        if (callCount === 1) {
          return await new Promise<AiGenerateResponse>((_resolve, reject) => {
            rejectPending = reject;
            signal?.addEventListener('abort', () => {
              reject(new DOMException('Aborted', 'AbortError'));
            });
          });
        }
        return {
          ok: true,
          model: 'gemini-3.5-flash-lite',
          source: 'user_byok',
          text: JSON.stringify({
            action: 'generate',
            title: 'Eklem Dostu Dambıl Akışı',
            coachNote: 'Bel dostu temel hareketlerle kuruldu.',
            exercises: [
              { id: 'db_incline_press', targetSets: 3, targetReps: '10', restSec: 60 },
              { id: 'db_chest_supported_row', targetSets: 3, targetReps: '10', restSec: 60 },
              { id: 'db_goblet_squat', targetSets: 3, targetReps: '10', restSec: 60 },
              { id: 'bw_dead_bug', targetSets: 3, targetReps: '12', restSec: 45 },
            ],
          }),
        };
      },
    });

    const { container } = renderWithSession(
      <GeneratorView
        catalogRepo={onlineRepos.catalogRepo}
        excludedRepo={onlineRepos.excludedRepo}
        historyRepo={onlineRepos.historyRepo}
        scheduleRepo={onlineRepos.scheduleRepo}
        getAiIdToken={async () => secretIdToken}
        nowMs={FROZEN_NOW_MS}
      />,
      { storage }
    );

    fireEvent.click(screen.getByRole('tab', { name: 'Yapay Zekâ Koçu' }));
    await waitFor(() => {
      expect(screen.getByText('Yapay Zekâ Aktif')).toBeInTheDocument();
    });

    const promptInput = screen.getByLabelText('Koça mesajın');
    fireEvent.change(promptInput, { target: { value: 'Bel dostu 45 dk program kur' } });
    fireEvent.click(screen.getByRole('button', { name: 'Koçla Program Oluştur' }));

    // Cancel while request is pending
    const cancelBtn = await screen.findByRole('button', { name: 'Vazgeç' });
    fireEvent.click(cancelBtn);

    await waitFor(() => {
      expect(screen.queryByRole('button', { name: 'Vazgeç' })).not.toBeInTheDocument();
    });
    expect(screen.queryByTestId('generated-workout-output')).not.toBeInTheDocument();
    void rejectPending;

    // Submit again -> generates workout cleanly
    fireEvent.change(promptInput, { target: { value: 'Bel dostu 45 dk program kur' } });
    fireEvent.click(screen.getByRole('button', { name: 'Koçla Program Oluştur' }));

    const output = await screen.findByTestId('generated-workout-output');
    expect(within(output).getByText('Eklem Dostu Dambıl Akışı')).toBeInTheDocument();
    expect(onlineRepos.scheduleRepo.requestAiGenerate).toHaveBeenLastCalledWith(
      expect.objectContaining({
        idToken: secretIdToken,
        geminiApiKey: secretGeminiKey,
      })
    );

    // Never leak secrets anywhere in DOM
    expect(container.innerHTML).not.toContain(secretGeminiKey);
    expect(container.innerHTML).not.toContain(secretIdToken);
    expect(container.textContent).not.toMatch(PICTOGRAPHIC_RE);
  });

  it('renders real OpenGym thumbnails and video previews (never seq_*.svg) for generated exercises', async () => {
    const repos = createFakeGeneratorRepos({});
    const { container } = renderWithSession(
      <GeneratorView
        scheduleRepo={repos.scheduleRepo}
        catalogRepo={repos.catalogRepo}
        excludedRepo={repos.excludedRepo}
        historyRepo={repos.historyRepo}
        nowMs={FROZEN_NOW_MS}
      />
    );
    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Program Oluştur' })).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: 'Program Oluştur' }));
    const output = await screen.findByTestId('generated-workout-output');

    const rows = within(output).getAllByTestId('generated-exercise-row');
    expect(rows.length).toBeGreaterThan(0);

    const firstRow = rows[0]!;
    const thumbImg = firstRow.querySelector('img');
    expect(thumbImg?.getAttribute('src')).toMatch(
      /^https:\/\/feritkantarci\.github\.io\/celik-kodu-media\/assets\//
    );
    expect(container.innerHTML).not.toContain('diagrams/seq_');

    fireEvent.click(within(firstRow).getByRole('button', { name: 'Detay' }));
    const drawer = await within(firstRow).findByTestId('exercise-inline-drawer');
    const previewVideo = drawer.querySelector('video');
    if (previewVideo) {
      expect(previewVideo.getAttribute('src')).toMatch(
        /^https:\/\/feritkantarci\.github\.io\/celik-kodu-media\/assets\/opengym\/clips\/.*\.mp4$/
      );
    }
    expect(drawer.innerHTML).not.toContain('diagrams/seq_');
  });

  it('filters previous session exercises and adjacent-day 31 sub-muscles out of AI Coach prompt catalog', async () => {
    const yesterdayMs = FROZEN_NOW_MS - 24 * 60 * 60 * 1000;
    const yesterdayIso = new Date(yesterdayMs).toISOString().slice(0, 10);
    let capturedPrompt = '';

    const repos = createFakeGeneratorRepos({
      aiStatus: { ok: true, configured: true, status: 200 },
      history: [
        {
          id: 'log_prev_1',
          date: yesterdayIso,
          timestamp: yesterdayMs,
          title: 'Dünkü Göğüs Bacak Seansı',
          exercises: [
            {
              id: 'db_bench_press',
              name: 'Dumbbell Bench Press',
              sets: [{ weight: 20, reps: 10 }],
            },
            {
              id: 'db_goblet_squat',
              name: 'Dumbbell Goblet Squat',
              sets: [{ weight: 24, reps: 12 }],
            },
          ],
        },
      ],
      aiGenerateImpl: async ({ prompt }) => {
        capturedPrompt = prompt;
        return {
          ok: true,
          model: 'gemini-3.5-flash-lite',
          source: 'central_ai_bridge',
          text: JSON.stringify({
            action: 'generate',
            title: 'Taze Sırt ve Karın',
            coachNote: 'Dün çalışmayan bölgeler seçildi.',
            exercises: [
              { id: 'db_chest_supported_row', targetSets: 3, targetReps: '10', restSec: 60 },
              { id: 'bw_dead_bug', targetSets: 3, targetReps: '12', restSec: 45 },
              { id: 'db_saw_row', targetSets: 3, targetReps: '10', restSec: 60 },
              { id: 'bw_plank', targetSets: 3, targetReps: '30', restSec: 45 },
            ],
          }),
        };
      },
    });

    renderWithSession(
      <GeneratorView
        catalogRepo={repos.catalogRepo}
        excludedRepo={repos.excludedRepo}
        historyRepo={repos.historyRepo}
        scheduleRepo={repos.scheduleRepo}
        nowMs={FROZEN_NOW_MS}
      />
    );

    fireEvent.click(screen.getByRole('tab', { name: 'Yapay Zekâ Koçu' }));
    await waitFor(() => {
      expect(screen.getByText('Yapay Zekâ Aktif')).toBeInTheDocument();
    });

    const promptInput = screen.getByLabelText('Koça mesajın');
    fireEvent.change(promptInput, { target: { value: 'Bugün eksik kaslarıma göre program kur' } });
    fireEvent.click(screen.getByRole('button', { name: 'Koçla Program Oluştur' }));

    await screen.findByTestId('generated-workout-output');

    expect(capturedPrompt).toContain('HEDEF BÖLGE:');
    expect(capturedPrompt).toContain('ÖNCEKİ TAMAMLANAN ANTRENMAN');
    expect(capturedPrompt).toContain('Dünkü Göğüs Bacak Seansı');
    expect(capturedPrompt).toContain('YASAKLI HAREKETLER');

    const catalogSection = capturedPrompt.split('KATALOG (id|ad|kas|tür|ekipman):')[1]?.split('KURALLAR:')[0] ?? '';
    expect(catalogSection).not.toContain('\ndb_bench_press|');
    expect(catalogSection).not.toContain('\ndb_goblet_squat|');
    expect(catalogSection).not.toMatch(/^db_bench_press\|/);
    expect(catalogSection).not.toMatch(/^db_goblet_squat\|/);
  });

  it('avoids repeating the exact same exercises across consecutive classic generations via recentGeneratedIds', async () => {
    const repos = createFakeGeneratorRepos();

    renderWithSession(
      <GeneratorView
        catalogRepo={repos.catalogRepo}
        excludedRepo={repos.excludedRepo}
        historyRepo={repos.historyRepo}
        scheduleRepo={repos.scheduleRepo}
        nowMs={FROZEN_NOW_MS}
        random={() => 0}
      />
    );

    const generateBtn = screen.getByRole('button', { name: 'Program Oluştur' });
    fireEvent.click(generateBtn);

    const firstOutput = await screen.findByTestId('generated-workout-output');
    const firstIds = within(firstOutput)
      .getAllByTestId('generated-exercise-row')
      .map((row) => row.getAttribute('data-exercise-id') || '');
    expect(firstIds.length).toBeGreaterThan(0);

    fireEvent.click(generateBtn);
    const secondOutput = await screen.findByTestId('generated-workout-output');
    const secondIds = within(secondOutput)
      .getAllByTestId('generated-exercise-row')
      .map((row) => row.getAttribute('data-exercise-id') || '');
    expect(secondIds.length).toBeGreaterThan(0);

    const freshInSecond = secondIds.filter((id) => id && !firstIds.includes(id));
    expect(freshInSecond.length).toBeGreaterThan(0);
  });

  it('wires doctrine, functional-only toggle, and fatigue precheck controls cleanly with zero emojis', async () => {
    const repos = createFakeGeneratorRepos();

    renderWithSession(
      <GeneratorView
        catalogRepo={repos.catalogRepo}
        excludedRepo={repos.excludedRepo}
        historyRepo={repos.historyRepo}
        scheduleRepo={repos.scheduleRepo}
        nowMs={FROZEN_NOW_MS}
        random={() => 0.25}
      />
    );

    const doctrineSelect = screen.getByLabelText('Yaklaşım') as HTMLSelectElement;
    expect(doctrineSelect.value).toBe('bb_hybrid');
    fireEvent.change(doctrineSelect, { target: { value: 'func_pure' } });
    expect(doctrineSelect.value).toBe('func_pure');

    const fatigueGroup = screen.getByRole('group', { name: 'Yorgunluk Ön Kontrolü' });
    fireEvent.click(within(fatigueGroup).getByRole('button', { name: 'Bacak Yorgun' }));
    expect(
      within(fatigueGroup).getByRole('button', { name: 'Bacak Yorgun' })
    ).toHaveAttribute('aria-pressed', 'true');

    const funcBtn = screen.getByRole('button', { name: '%100 Fonksiyonel' });
    fireEvent.click(funcBtn);
    expect(funcBtn).toHaveAttribute('aria-pressed', 'true');
    expect(doctrineSelect).toBeDisabled();

    fireEvent.click(screen.getByRole('button', { name: 'Program Oluştur' }));
    const output = await screen.findByTestId('generated-workout-output');
    expect(within(output).getAllByTestId('generated-exercise-row').length).toBeGreaterThan(0);
    expect(document.body.textContent).not.toMatch(PICTOGRAPHIC_RE);
  });
});
