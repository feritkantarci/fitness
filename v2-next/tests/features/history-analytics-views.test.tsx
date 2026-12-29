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
  MeasurementLogEntry,
  ScaleLogEntry,
} from '@/domain/analytics/analytics-engine';
import type { WorkoutLogRecord } from '@/domain/history/history-engine';
import {
  AuthProvider,
  type AuthContextRepository,
} from '@/features/auth/AuthContext';
import { AuthGate } from '@/features/auth/AuthGate';
import { AnalyticsView } from '@/features/analytics/AnalyticsView';
import { HistoryView } from '@/features/history/HistoryView';

vi.mock('next/navigation', () => ({
  useRouter: () => ({
    push: vi.fn(),
    replace: vi.fn(),
  }),
}));

const PICTOGRAPHIC_RE = /\p{Extended_Pictographic}/u;
const RAW_TAG_RE = /<(?:strong|span|div|br|p|script|img)\b/i;

const FROZEN_NOW_MS = Date.parse('2026-11-19T12:00:00.000Z');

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

function createSampleLogs(): WorkoutLogRecord[] {
  return [
    {
      id: 'log_home_upper',
      date: '2026-11-19',
      dateFormatted: '19 Kasım 2026 • 20:24',
      timestamp: Date.parse('2026-11-19T10:24:00.000Z'),
      duration: 45,
      program: 'Üst Vücut Güç (Full Body) 🔥',
      title: 'Üst Vücut Güç (Full Body) 🔥',
      locationType: 'ev',
      locationName: 'Ev',
      notes: 'Harika form 💪',
      totalVolumeKg: 1200,
      totalSetsCompleted: 3,
      totalRepsCompleted: 30,
      exercises: [
        {
          id: 'db_bench_press',
          name: 'Dambıl Bench Press',
          muscle: 'Göğüs',
          equipment: 'dumbbell',
          metricMode: 'reps',
          completedSetsCount: 3,
          exerciseVolume: 1200,
          sets: [
            { setNo: 1, weight: 40, reps: 10, completed: true, volume: 400 },
            { setNo: 2, weight: 40, reps: 10, completed: true, volume: 400 },
            { setNo: 3, weight: 40, reps: 10, completed: true, volume: 400 },
          ],
        },
      ],
    },
    {
      id: 'log_home_ev_upper',
      date: '2026-11-17',
      dateFormatted: '17 Kas 2026 18:15',
      timestamp: Date.parse('2026-11-17T09:15:00.000Z'),
      duration: 30,
      program: 'Kardiyo ve Çekiş',
      title: 'Kardiyo ve Çekiş',
      locationType: 'ev',
      locationName: 'EV',
      totalVolumeKg: 0,
      totalSetsCompleted: 1,
      totalRepsCompleted: 0,
      isCardioActivity: true,
      exercises: [
        {
          id: 'cond_indoor_row',
          name: 'Kürek Ergometresi',
          category: 'conditioning',
          metricMode: 'cardio_min',
          isCardioMinutes: true,
          completedSetsCount: 1,
          exerciseVolume: 0,
          sets: [{ setNo: 1, weight: 0, reps: 20, durationMin: 20, completed: true, volume: 0 }],
        },
      ],
    },
    {
      id: 'log_gym_legs',
      date: '2026-11-16',
      dateFormatted: '16 Kas 2026 19:00',
      timestamp: Date.parse('2026-11-16T19:00:00.000Z'),
      duration: 50,
      program: 'Alt Vücut Güç',
      title: 'Alt Vücut Güç',
      locationType: 'salon',
      locationName: 'Spor Salonu',
      totalVolumeKg: 2880,
      totalSetsCompleted: 6,
      totalRepsCompleted: 60,
      exercises: [
        {
          id: 'db_goblet_squat',
          name: 'Dambıl Goblet Squat',
          muscle: 'Ön Bacak',
          equipment: 'dumbbell',
          metricMode: 'reps',
          completedSetsCount: 3,
          exerciseVolume: 1080,
          sets: [
            { setNo: 1, weight: 30, reps: 12, completed: true, volume: 360 },
            { setNo: 2, weight: 30, reps: 12, completed: true, volume: 360 },
            { setNo: 3, weight: 30, reps: 12, completed: true, volume: 360 },
          ],
        },
        {
          id: 'bb_rdl',
          name: 'Barbell RDL',
          muscle: 'Arka Bacak',
          equipment: 'barbell',
          metricMode: 'reps',
          completedSetsCount: 3,
          exerciseVolume: 1800,
          sets: [
            { setNo: 1, weight: 60, reps: 10, completed: true, volume: 600 },
            { setNo: 2, weight: 60, reps: 10, completed: true, volume: 600 },
            { setNo: 3, weight: 60, reps: 10, completed: true, volume: 600 },
          ],
        },
      ],
    },
    {
      id: 'log_prev_bench',
      date: '2026-11-10',
      dateFormatted: '10 Kas 2026',
      timestamp: Date.parse('2026-11-10T10:00:00.000Z'),
      duration: 40,
      program: 'Önceki Üst Vücut',
      title: 'Önceki Üst Vücut',
      locationType: 'ev',
      locationName: 'Ev',
      totalVolumeKg: 900,
      totalSetsCompleted: 3,
      totalRepsCompleted: 30,
      exercises: [
        {
          id: 'db_bench_press',
          name: 'Dambıl Bench Press',
          muscle: 'Göğüs',
          equipment: 'dumbbell',
          metricMode: 'reps',
          completedSetsCount: 3,
          exerciseVolume: 900,
          sets: [
            { setNo: 1, weight: 30, reps: 10, completed: true, volume: 300 },
            { setNo: 2, weight: 30, reps: 10, completed: true, volume: 300 },
            { setNo: 3, weight: 30, reps: 10, completed: true, volume: 300 },
          ],
        },
      ],
    },
  ];
}

function createSampleScaleLogs(): ScaleLogEntry[] {
  return [
    { id: 'scale_1', date: '2026-11-18', weight: 78.4, bodyFat: 17.5, muscleMass: 36.2 },
    { id: 'scale_0', date: '2026-11-01', weight: 79.6, bodyFat: 18.2, muscleMass: 35.8 },
  ];
}

function createSampleMeasurementLogs(): MeasurementLogEntry[] {
  return [
    { id: 'meas_1', date: '2026-11-18', waist: 82.0, chest: 101.0, arms: 35.5 },
    { id: 'meas_0', date: '2026-11-01', waist: 83.5, chest: 100.5, arms: 35.0 },
  ];
}

function createFakeRepos(options: {
  logs?: WorkoutLogRecord[];
  scaleLogs?: ScaleLogEntry[];
  measurementLogs?: MeasurementLogEntry[];
} = {}) {
  let logs = [...(options.logs ?? createSampleLogs())];
  let scaleLogs = [...(options.scaleLogs ?? createSampleScaleLogs())];
  let measurementLogs = [...(options.measurementLogs ?? createSampleMeasurementLogs())];

  const historyRepo = {
    listWorkoutLogs: vi.fn(async () => [...logs]),
    editWorkoutLog: vi.fn(
      async (
        _appUid: string,
        logId: string,
        updater: Partial<WorkoutLogRecord> | ((prev: WorkoutLogRecord) => WorkoutLogRecord)
      ) => {
        logs = logs.map((item) => {
          if (item.id !== logId) return item;
          return typeof updater === 'function' ? updater(item) : { ...item, ...updater };
        });
        return [...logs];
      }
    ),
    deleteWorkoutLog: vi.fn(async (_appUid: string, logId: string) => {
      logs = logs.filter((item) => item.id !== logId);
      return [...logs];
    }),
  };

  const metricsRepo = {
    listScaleLogs: vi.fn(async () => [...scaleLogs]),
    addScaleLog: vi.fn(async (_appUid: string, rawEntry: Record<string, unknown>) => {
      const next: ScaleLogEntry = {
        id: `scale_${scaleLogs.length + 1}`,
        date: String(rawEntry.date || '2026-11-19'),
        weight: Number(rawEntry.weight || 0),
        bodyFat: rawEntry.bodyFat !== undefined && rawEntry.bodyFat !== null ? Number(rawEntry.bodyFat) : null,
        muscleMass:
          rawEntry.muscleMass !== undefined && rawEntry.muscleMass !== null
            ? Number(rawEntry.muscleMass)
            : null,
        notes: typeof rawEntry.notes === 'string' ? rawEntry.notes : '',
      };
      scaleLogs = [next, ...scaleLogs.filter((s) => s.date !== next.date)];
      return [...scaleLogs];
    }),
    deleteScaleLog: vi.fn(async (_appUid: string, idOrDate: string) => {
      scaleLogs = scaleLogs.filter((s) => s.id !== idOrDate && s.date !== idOrDate);
      return [...scaleLogs];
    }),
    listMeasurementLogs: vi.fn(async () => [...measurementLogs]),
    addMeasurementLog: vi.fn(async (_appUid: string, rawEntry: Record<string, unknown>) => {
      const next: MeasurementLogEntry = {
        id: `meas_${measurementLogs.length + 1}`,
        date: String(rawEntry.date || '2026-11-19'),
        waist: rawEntry.waist !== undefined && rawEntry.waist !== null ? Number(rawEntry.waist) : null,
        chest: rawEntry.chest !== undefined && rawEntry.chest !== null ? Number(rawEntry.chest) : null,
        shoulder:
          rawEntry.shoulder !== undefined && rawEntry.shoulder !== null
            ? Number(rawEntry.shoulder)
            : null,
        arms: rawEntry.arms !== undefined && rawEntry.arms !== null ? Number(rawEntry.arms) : null,
        notes: typeof rawEntry.notes === 'string' ? rawEntry.notes : '',
      };
      measurementLogs = [next, ...measurementLogs.filter((m) => m.date !== next.date)];
      return [...measurementLogs];
    }),
    deleteMeasurementLog: vi.fn(async (_appUid: string, idOrDate: string) => {
      measurementLogs = measurementLogs.filter((m) => m.id !== idOrDate && m.date !== idOrDate);
      return [...measurementLogs];
    }),
  };

  return { historyRepo, metricsRepo };
}

function renderWithAuth(
  node: React.ReactElement,
  options: {
    authRepo?: AuthContextRepository;
    initialUser?: AuthUserIdentity | null;
    storage?: DeviceKeysStorage | null;
    activeTab?: 'history' | 'analytics';
    roomName?: string;
  } = {}
) {
  const authRepo = options.authRepo ?? createFakeAuthRepo();
  const initialUser =
    options.initialUser === undefined
      ? { uid: 'auth_ayse', email: 'ayse@example.com', displayName: 'Ayşe Yılmaz' }
      : options.initialUser;
  const storage = options.storage ?? createMemoryStorage();

  const subscribeAuthState = (onUser: (user: AuthUserIdentity | null) => void) => {
    queueMicrotask(() => {
      onUser(initialUser);
    });
    return () => {};
  };

  const wrapped = options.activeTab ? (
    <AppShell activeTab={options.activeTab}>
      <AuthGate title={options.roomName ?? 'Oda'}>{node}</AuthGate>
    </AppShell>
  ) : (
    node
  );

  return render(
    <AuthProvider
      repository={authRepo}
      subscribeAuthState={subscribeAuthState}
      getCurrentAuthUser={() => initialUser}
      storage={storage}
    >
      {wrapped}
    </AuthProvider>
  );
}

beforeEach(() => {
  setWriteGuardEnv('open', '');
});

afterEach(() => {
  cleanup();
  document.body.style.overflow = '';
  if (originalWriteGuardMode === undefined) delete process.env.NEXT_PUBLIC_WRITE_GUARD_MODE;
  else process.env.NEXT_PUBLIC_WRITE_GUARD_MODE = originalWriteGuardMode;
  if (originalAllowlist === undefined) delete process.env.NEXT_PUBLIC_CLOUD_WRITE_ALLOWLIST;
  else process.env.NEXT_PUBLIC_CLOUD_WRITE_ALLOWLIST = originalAllowlist;
  if (originalServerWriteGuardMode === undefined) delete process.env.WRITE_GUARD_MODE;
  else process.env.WRITE_GUARD_MODE = originalServerWriteGuardMode;
  if (originalServerAllowlist === undefined) delete process.env.CLOUD_WRITE_ALLOWLIST;
  else process.env.CLOUD_WRITE_ALLOWLIST = originalServerAllowlist;
});

describe('HistoryView (Room 4)', () => {
  it('renders date-only headers without clock times, dot-separated single-line stats, unified Ev/EV location filter, and cardio_min dk + 0 kg tonnage', async () => {
    const { historyRepo, metricsRepo } = createFakeRepos();
    const { container } = renderWithAuth(
      <HistoryView
        historyRepo={historyRepo}
        metricsRepo={metricsRepo}
        nowMs={FROZEN_NOW_MS}
      />,
      { activeTab: 'history', roomName: 'Geçmiş' }
    );

    const firstCard = await screen.findByTestId('history-card-log_home_upper');
    expect(within(firstCard).getByText('19 Kas 2026')).toBeInTheDocument();
    expect(firstCard.textContent).not.toMatch(/\b\d{1,2}:\d{2}\b/);
    expect(within(firstCard).getByText(/1\.200 kg · 3 Set \(30 Tk\) · 45 dk/)).toBeInTheDocument();

    // Cardio session shows dk and 0 kg tonnage (both on card and in drawer)
    const cardioCard = screen.getByTestId('history-card-log_home_ev_upper');
    expect(cardioCard.textContent).toMatch(/30 dk/);
    expect(cardioCard.textContent).toMatch(/0 kg/);
    fireEvent.click(within(cardioCard).getByRole('button', { name: 'Göster' }));
    expect(within(cardioCard).getByText('20 dk · 0 kg')).toBeInTheDocument();

    // Case-insensitive location filter unifies 'Ev' and 'EV' into one 'Ev' filter pill
    const evFilterButtons = screen.getAllByRole('button', { name: /^Ev$/i });
    expect(evFilterButtons).toHaveLength(1);
    fireEvent.click(evFilterButtons[0]!);

    await waitFor(() => {
      expect(screen.getByTestId('history-card-log_home_upper')).toBeInTheDocument();
      expect(screen.getByTestId('history-card-log_home_ev_upper')).toBeInTheDocument();
      expect(screen.queryByTestId('history-card-log_gym_legs')).not.toBeInTheDocument();
    });

    // Reset filter to Tümü
    fireEvent.click(screen.getByRole('button', { name: 'Tümü' }));
    await waitFor(() => {
      expect(screen.getByTestId('history-card-log_gym_legs')).toBeInTheDocument();
    });

    // Zero phone emojis & zero raw HTML tags
    expect(container.textContent ?? '').not.toMatch(PICTOGRAPHIC_RE);
    expect(container.textContent ?? '').not.toMatch(RAW_TAG_RE);
  });

  it('opens flush inline detail/edit drawer, recalculates canonical tonnage on Kaydet, and disables cloud edits in Shadow Mode', async () => {
    const { historyRepo, metricsRepo } = createFakeRepos();
    renderWithAuth(
      <HistoryView
        historyRepo={historyRepo}
        metricsRepo={metricsRepo}
        nowMs={FROZEN_NOW_MS}
      />
    );

    const card = await screen.findByTestId('history-card-log_home_upper');
    fireEvent.click(within(card).getByRole('button', { name: 'Göster' }));

    const drawer = within(card).getByTestId('history-drawer-log_home_upper');
    expect(drawer).toBeInTheDocument();
    // Flush drawer: zero nested .rounded-xl cards
    expect(drawer.querySelector('.rounded-xl')).toBeNull();

    fireEvent.click(within(drawer).getByRole('button', { name: 'Düzenle' }));

    // Edit first set weight from 40 to 50 and reps from 10 to 12 => 50*12 + 40*10 + 40*10 = 1400 kg
    const weightInput = within(drawer).getByLabelText('Dambıl Bench Press 1. Set Kilo');
    const repsInput = within(drawer).getByLabelText('Dambıl Bench Press 1. Set Tekrar');
    fireEvent.change(weightInput, { target: { value: '50' } });
    fireEvent.change(repsInput, { target: { value: '12' } });

    fireEvent.click(within(drawer).getByRole('button', { name: 'Kaydet' }));

    await waitFor(() => {
      expect(historyRepo.editWorkoutLog).toHaveBeenCalledWith(
        'usr_ayse',
        'log_home_upper',
        expect.objectContaining({
          totalVolumeKg: 1400,
          totalSetsCompleted: 3,
          totalRepsCompleted: 32,
        })
      );
    });

    await waitFor(() => {
      expect(within(card).getByText(/1\.400 kg · 3 Set \(32 Tk\)/)).toBeInTheDocument();
    });

    // Shadow Mode disables edit save & delete
    cleanup();
    setWriteGuardEnv('allowlist', 'usr_someone_else');
    const shadowRepos = createFakeRepos();
    renderWithAuth(
      <HistoryView
        historyRepo={shadowRepos.historyRepo}
        metricsRepo={shadowRepos.metricsRepo}
        nowMs={FROZEN_NOW_MS}
      />
    );

    const shadowCard = await screen.findByTestId('history-card-log_home_upper');
    fireEvent.click(within(shadowCard).getByRole('button', { name: 'Göster' }));
    const shadowDrawer = within(shadowCard).getByTestId('history-drawer-log_home_upper');
    fireEvent.click(within(shadowDrawer).getByRole('button', { name: 'Düzenle' }));

    expect(
      within(shadowDrawer).getByText('Salt-Okunur Doğrulama Modu aktif — bulut kaydı kapalı.')
    ).toBeInTheDocument();
    expect(within(shadowDrawer).getByRole('button', { name: 'Kaydet' })).toBeDisabled();
    expect(shadowRepos.historyRepo.editWorkoutLog).not.toHaveBeenCalled();
  });
});

describe('AnalyticsView (Room 5)', () => {
  it('renders 10/31 SVG anatomy map, status filter counters, flat hairline sub-muscle rows, %90-scaled #8B5CF6 region bars, default-collapsed secondary blocks, and safe rich text without raw tags or emojis', async () => {
    const { historyRepo, metricsRepo } = createFakeRepos();
    const { container } = renderWithAuth(
      <AnalyticsView
        historyRepo={historyRepo}
        metricsRepo={metricsRepo}
        nowMs={FROZEN_NOW_MS}
      />,
      { activeTab: 'analytics', roomName: 'Analiz' }
    );

    // Wait for analytics data hydration
    const mapSvg = await screen.findByTestId('anatomy-map-svg');
    expect(mapSvg.querySelectorAll('[data-muscle]')).toHaveLength(10);
    expect(mapSvg.querySelectorAll('[data-subregion]').length).toBe(31);

    // Status filter counters exist and filter muscles cleanly
    const optimalFilter = screen.getByRole('button', { name: /İyi Çalışan/i });
    const partialFilter = screen.getByRole('button', { name: /Az \/ Planda/i });
    const unworkedFilter = screen.getByRole('button', { name: /Çalışmayan/i });
    expect(optimalFilter).toBeInTheDocument();
    expect(partialFilter).toBeInTheDocument();
    expect(unworkedFilter).toBeInTheDocument();

    fireEvent.click(unworkedFilter);
    await waitFor(() => {
      expect(screen.queryByTestId('muscle-card-chest')).not.toBeInTheDocument();
    });
    fireEvent.click(screen.getByRole('button', { name: /Tüm Kaslar/i }));

    // Flat hairline sub-muscle rows inside muscle card, no nested .rounded-xl cards or thick left borders
    const chestCard = await screen.findByTestId('muscle-card-chest');
    expect(chestCard.querySelector('.rounded-xl')).toBeNull();
    expect(chestCard.innerHTML).not.toMatch(/border-l-[24]/);
    const chestSubRows = chestCard.querySelectorAll('[data-submuscle-row]');
    expect(chestSubRows).toHaveLength(3);

    // Secondary blocks (lineage + Kardiyak Efor) are collapsed by default and toggle with Göster / Gizle
    const lineageBtn = within(chestCard).getByRole('button', {
      name: /Hangi Seans & Hareketten Geldi\?/i,
    });
    expect(lineageBtn).toHaveAttribute('aria-expanded', 'false');
    expect(within(chestCard).queryByTestId('lineage-list-chest')).not.toBeInTheDocument();
    fireEvent.click(lineageBtn);
    expect(lineageBtn).toHaveAttribute('aria-expanded', 'true');
    expect(within(chestCard).getByTestId('lineage-list-chest')).toBeInTheDocument();

    const cardiacBtn = screen.getByRole('button', { name: /Kardiyak Efor/i });
    expect(cardiacBtn).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByTestId('cardiac-effort-details')).not.toBeInTheDocument();
    fireEvent.click(cardiacBtn);
    expect(cardiacBtn).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByTestId('cardiac-effort-details')).toBeInTheDocument();

    // Region distribution bars use single accent #8B5CF6 and max width <= 90%
    const regionSection = screen.getByTestId('region-distribution-section');
    const bars = Array.from(regionSection.querySelectorAll<HTMLElement>('[data-pillar-bar]'));
    expect(bars).toHaveLength(5);
    const widths = bars.map((b) => Number.parseFloat(b.style.width || '0'));
    expect(Math.max(...widths)).toBe(90);
    for (const bar of bars) {
      expect(bar.style.backgroundColor.toLowerCase()).toMatch(/(#8b5cf6|rgb\(139,\s*92,\s*246\))/);
    }

    // Safe rendering of fatigue & progression text (zero raw < tags, zero emojis)
    expect(screen.getByTestId('fatigue-section')).toBeInTheDocument();
    expect(screen.getByTestId('progression-section')).toBeInTheDocument();
    expect(container.textContent ?? '').not.toMatch(RAW_TAG_RE);
    expect(container.textContent ?? '').not.toMatch(/</);
    expect(container.textContent ?? '').not.toMatch(PICTOGRAPHIC_RE);
  });

  it('displays Scale & Measurement KPIs, adds new records via modal, and blocks writes in Shadow Mode', async () => {
    const { historyRepo, metricsRepo } = createFakeRepos();
    renderWithAuth(
      <AnalyticsView
        historyRepo={historyRepo}
        metricsRepo={metricsRepo}
        nowMs={FROZEN_NOW_MS}
      />
    );

    const kpiSection = await screen.findByTestId('body-metrics-section');
    expect(within(kpiSection).getByText('78.4 kg')).toBeInTheDocument();
    expect(within(kpiSection).getByText('82 cm')).toBeInTheDocument();

    fireEvent.click(within(kpiSection).getByRole('button', { name: /\+ Kayıt Ekle/i }));
    const modal = await screen.findByRole('dialog');

    fireEvent.change(within(modal).getByLabelText('Kilo (kg)'), {
      target: { value: '77.8' },
    });
    fireEvent.change(within(modal).getByLabelText('Bel (cm)'), {
      target: { value: '81.0' },
    });

    fireEvent.click(within(modal).getByRole('button', { name: 'Kaydet' }));

    await waitFor(() => {
      expect(metricsRepo.addScaleLog).toHaveBeenCalledWith(
        'usr_ayse',
        expect.objectContaining({ weight: 77.8 })
      );
      expect(metricsRepo.addMeasurementLog).toHaveBeenCalledWith(
        'usr_ayse',
        expect.objectContaining({ waist: 81 })
      );
    });

    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
      expect(within(kpiSection).getByText('77.8 kg')).toBeInTheDocument();
      expect(within(kpiSection).getByText('81 cm')).toBeInTheDocument();
    });

    // Verify Shadow Mode disables + Kayıt Ekle & modal save
    cleanup();
    setWriteGuardEnv('allowlist', 'usr_someone_else');
    const shadowRepos = createFakeRepos();
    renderWithAuth(
      <AnalyticsView
        historyRepo={shadowRepos.historyRepo}
        metricsRepo={shadowRepos.metricsRepo}
        nowMs={FROZEN_NOW_MS}
      />
    );

    const shadowMetrics = await screen.findByTestId('body-metrics-section');
    expect(
      within(shadowMetrics).getByText('Salt-Okunur Doğrulama Modu aktif — bulut kaydı kapalı.')
    ).toBeInTheDocument();
    expect(within(shadowMetrics).getByRole('button', { name: /\+ Kayıt Ekle/i })).toBeDisabled();
    expect(shadowRepos.metricsRepo.addScaleLog).not.toHaveBeenCalled();
  });
});
