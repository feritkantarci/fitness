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
import {
  getBaseExercises,
  applyExerciseOverrides,
  type ExerciseOverride,
} from '@/domain/catalog/catalog';
import type { CustomProgram } from '@/domain/catalog/classic-programs';
import {
  AuthProvider,
  type AuthContextRepository,
} from '@/features/auth/AuthContext';
import { LibraryView } from '@/features/library/LibraryView';
import type { AdminExerciseEditModalProps } from '@/features/library/AdminExerciseEditModal';

vi.mock('next/navigation', () => ({
  useRouter: () => ({
    push: vi.fn(),
    replace: vi.fn(),
  }),
}));

const PICTOGRAPHIC_RE = /\p{Extended_Pictographic}/u;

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
      avatar: 'AT',
      mustChangePassword: false,
    })),
    updateOwnProfile: vi.fn(async () => ({ ok: true })),
    signOutCurrentUser: vi.fn(async () => {}),
    clearRoleCache: vi.fn(),
    ...overrides,
  };
}

function createSampleCustomProgram(overrides: Partial<CustomProgram> = {}): CustomProgram {
  return {
    id: 'prog_custom_1',
    title: 'Özel Güç Bloğu',
    split: 'upper_push',
    style: 'superset',
    duration: 40,
    scheme: { sets: 4, reps: '8-10', rest: 45 },
    exercises: [
      {
        id: 'db_bench_press',
        name: 'Dambıl Bench Press',
        targetSets: 4,
        targetReps: '8-10',
        sets: 4,
        metricMode: 'reps',
        isCardioMinutes: false,
        isTimeBased: false,
        isBodyweight: false,
        equipment: 'dumbbell',
        primaryMuscles: ['chest'],
        secondaryMuscles: ['shoulders', 'triceps'],
      },
      {
        id: 'bw_hollow_body',
        name: 'Hollow Body',
        targetSets: 3,
        targetReps: '30 sn',
        sets: 3,
        metricMode: 'time_sec',
        isCardioMinutes: false,
        isTimeBased: true,
        isBodyweight: true,
        equipment: 'bodyweight',
        primaryMuscles: ['core'],
        secondaryMuscles: ['quads'],
      },
    ],
    updatedAt: 1700000000000,
    isCustom: true,
    ...overrides,
  };
}

function createFakeLibraryRepos(options: {
  initialExcludedIds?: string[];
  initialCustomPrograms?: CustomProgram[];
  overrides?: Record<string, ExerciseOverride>;
} = {}) {
  let excludedIds = [...(options.initialExcludedIds ?? [])];
  let customPrograms = [...(options.initialCustomPrograms ?? [])];
  let catalogOverrides: Record<string, ExerciseOverride> = { ...(options.overrides ?? {}) };

  const masterCatalogRepo = {
    loadHydratedCatalog: vi.fn(async () => ({
      exercises: applyExerciseOverrides(getBaseExercises(), catalogOverrides),
      overrides: catalogOverrides,
      version: 1,
      source: 'base' as const,
    })),
    publishExerciseOverride: vi.fn(
      async (_adminAppUid: string, exerciseId: string, override: ExerciseOverride) => {
        catalogOverrides = {
          ...catalogOverrides,
          [exerciseId]: { ...override, adminEditedAt: Date.now() },
        };
      }
    ),
  };

  const excludedRepo = {
    readExcludedIds: vi.fn(() => [...excludedIds]),
    hydrateExcludedIdsFromCloud: vi.fn(async () => [...excludedIds]),
    toggleExcludedExercise: vi.fn(async (_appUid: string, exerciseId: string) => {
      if (excludedIds.includes(exerciseId)) {
        excludedIds = excludedIds.filter((id) => id !== exerciseId);
      } else {
        excludedIds = [...excludedIds, exerciseId];
      }
      return [...excludedIds];
    }),
  };

  const programsRepo = {
    listCustomPrograms: vi.fn(async () => [...customPrograms]),
    saveCustomProgram: vi.fn(
      async (
        _appUid: string,
        program: CustomProgram,
        mode: 'overwrite' | 'save_as'
      ) => {
        const nextProg: CustomProgram = {
          ...program,
          id: mode === 'save_as' ? `prog_saved_${customPrograms.length + 1}` : program.id,
          isCustom: true,
          updatedAt: Date.now(),
        };
        customPrograms = [
          nextProg,
          ...customPrograms.filter((p) => p.id !== nextProg.id),
        ];
        return [...customPrograms];
      }
    ),
    deleteCustomProgram: vi.fn(async (_appUid: string, programId: string) => {
      customPrograms = customPrograms.filter((p) => p.id !== programId);
      return [...customPrograms];
    }),
  };

  return { masterCatalogRepo, excludedRepo, programsRepo };
}

function renderLibrary(
  options: {
    authRepo?: AuthContextRepository;
    initialUser?: AuthUserIdentity | null;
    storage?: DeviceKeysStorage | null;
    initialExcludedIds?: string[];
    initialCustomPrograms?: CustomProgram[];
    overrides?: Record<string, ExerciseOverride>;
    AdminEditModalComponent?: React.ComponentType<AdminExerciseEditModalProps>;
    wrapWithShell?: boolean;
  } = {}
) {
  const authRepo = options.authRepo ?? createFakeAuthRepo();
  const initialUser =
    options.initialUser === undefined
      ? { uid: 'auth_ayse', email: 'ayse@example.com', displayName: 'Ayşe Yılmaz' }
      : options.initialUser;
  const storage = options.storage ?? createMemoryStorage();
  const repos = createFakeLibraryRepos({
    initialExcludedIds: options.initialExcludedIds,
    initialCustomPrograms: options.initialCustomPrograms,
    overrides: options.overrides,
  });

  const subscribeAuthState = (onUser: (user: AuthUserIdentity | null) => void) => {
    queueMicrotask(() => {
      onUser(initialUser);
    });
    return () => {};
  };

  const viewNode = (
    <LibraryView
      masterCatalogRepo={repos.masterCatalogRepo}
      excludedRepo={repos.excludedRepo}
      programsRepo={repos.programsRepo}
      AdminEditModalComponent={options.AdminEditModalComponent}
    />
  );

  const inner = options.wrapWithShell ? (
    <AppShell activeTab="library">{viewNode}</AppShell>
  ) : (
    viewNode
  );

  const result = render(
    <AuthProvider
      repository={authRepo}
      subscribeAuthState={subscribeAuthState}
      getCurrentAuthUser={() => initialUser}
      storage={storage}
    >
      {inner}
    </AuthProvider>
  );

  return { ...result, authRepo, storage, ...repos };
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

describe('LibraryView (Room 3)', () => {
  it('renders 6 cards per page (T80) with working pagination, switches cleanly across Fitness/Fonksiyonel/Kardiyo/Programlar, and filters by Turkish search & mini_band equipment', async () => {
    const { container } = renderLibrary({ initialUser: null, wrapWithShell: true });

    // Browsable even when signed out, with 6 cards on page 1
    await waitFor(() => {
      const cards = container.querySelectorAll('[data-lib-ex-id]');
      expect(cards).toHaveLength(6);
    });

    const firstPageIds = Array.from(container.querySelectorAll('[data-lib-ex-id]')).map((el) =>
      el.getAttribute('data-lib-ex-id')
    );

    // Pagination Sonraki / Önceki
    const nextBtn = screen.getByRole('button', { name: 'Sonraki' });
    const prevBtn = screen.getByRole('button', { name: 'Önceki' });
    expect(prevBtn).toBeDisabled();
    expect(nextBtn).toBeEnabled();

    fireEvent.click(nextBtn);
    await waitFor(() => {
      const page2Ids = Array.from(container.querySelectorAll('[data-lib-ex-id]')).map((el) =>
        el.getAttribute('data-lib-ex-id')
      );
      expect(page2Ids).toHaveLength(6);
      expect(page2Ids).not.toEqual(firstPageIds);
    });

    fireEvent.click(screen.getByRole('button', { name: 'Önceki' }));
    await waitFor(() => {
      const backToPage1 = Array.from(container.querySelectorAll('[data-lib-ex-id]')).map((el) =>
        el.getAttribute('data-lib-ex-id')
      );
      expect(backToPage1).toEqual(firstPageIds);
    });

    // Switch to Fonksiyonel
    fireEvent.click(screen.getByRole('tab', { name: 'Fonksiyonel' }));
    await waitFor(() => {
      expect(screen.getByRole('tab', { name: 'Fonksiyonel' })).toHaveAttribute(
        'aria-selected',
        'true'
      );
    });

    // Equipment filter mini_band includes bw_lateral_shuffle
    fireEvent.click(screen.getByRole('button', { name: /Kısa Bant/i }));
    await waitFor(() => {
      expect(
        container.querySelector('[data-lib-ex-id="bw_lateral_shuffle"]')
      ).toBeInTheDocument();
    });

    // Reset equipment filter to Tümü and switch to Kardiyo
    fireEvent.click(screen.getByRole('button', { name: 'Tümü' }));
    fireEvent.click(screen.getByRole('tab', { name: 'Kardiyo' }));
    await waitFor(() => {
      expect(
        container.querySelector('[data-lib-ex-id="cond_indoor_row"]')
      ).toBeInTheDocument();
    });
    expect(screen.getAllByText('Dakika').length).toBeGreaterThanOrEqual(1);

    // Switch back to Fitness and filter by Turkish search (normSearchText: 'göğüs' -> bb_bench_press, 'dambıl bench' -> db_bench_press)
    fireEvent.click(screen.getByRole('tab', { name: 'Fitness' }));
    const searchInput = screen.getByLabelText('Egzersiz ara');
    fireEvent.change(searchInput, { target: { value: 'göğüs' } });
    await waitFor(() => {
      expect(
        container.querySelector('[data-lib-ex-id="bb_bench_press"]')
      ).toBeInTheDocument();
    });

    fireEvent.change(searchInput, { target: { value: 'dambıl bench' } });
    await waitFor(() => {
      expect(
        container.querySelector('[data-lib-ex-id="db_bench_press"]')
      ).toBeInTheDocument();
    });

    // Zero phone emojis in entire rendered DOM
    expect(document.body.textContent ?? '').not.toMatch(PICTOGRAPHIC_RE);
  });

  it('toggles personal hide/unhide (T36) into Gizlenenler and restores without deleting from SSOT', async () => {
    const baseCountBefore = getBaseExercises().length;
    const { container, excludedRepo } = renderLibrary();

    await waitFor(() => {
      expect(container.querySelector('[data-lib-ex-id]')).toBeInTheDocument();
    });

    const firstCard = container.querySelector('[data-lib-ex-id]')!;
    const targetId = firstCard.getAttribute('data-lib-ex-id')!;

    fireEvent.click(within(firstCard as HTMLElement).getByRole('button', { name: /Gizle/i }));

    await waitFor(() => {
      expect(excludedRepo.toggleExcludedExercise).toHaveBeenCalledWith(
        'usr_ayse',
        targetId,
        expect.objectContaining({ syncCloud: true })
      );
      expect(
        container.querySelector(`[data-lib-ex-id="${targetId}"]`)
      ).not.toBeInTheDocument();
    });

    // SSOT remains immutable
    expect(getBaseExercises()).toHaveLength(baseCountBefore);

    // Open Gizlenenler filter to view and restore
    fireEvent.click(screen.getByRole('button', { name: /Gizlenenler/i }));
    await waitFor(() => {
      expect(
        container.querySelector(`[data-lib-ex-id="${targetId}"]`)
      ).toBeInTheDocument();
    });

    const hiddenCard = container.querySelector(`[data-lib-ex-id="${targetId}"]`)!;
    fireEvent.click(within(hiddenCard as HTMLElement).getByRole('button', { name: /Geri Al/i }));

    await waitFor(() => {
      expect(
        container.querySelector(`[data-lib-ex-id="${targetId}"]`)
      ).not.toBeInTheDocument();
    });

    // Return to normal list and verify restored
    fireEvent.click(screen.getByRole('button', { name: /Gizlenenler/i }));
    await waitFor(() => {
      expect(
        container.querySelector(`[data-lib-ex-id="${targetId}"]`)
      ).toBeInTheDocument();
    });
  });

  it('opens ExerciseDetailModal via portal with resolveAssetUrl, monochrome SVG fallback on image error, and closes on ✕ / Escape', async () => {
    const { container } = renderLibrary();

    await waitFor(() => {
      expect(container.querySelector('[data-lib-ex-id]')).toBeInTheDocument();
    });

    const firstCard = container.querySelector('[data-lib-ex-id]')!;
    const detailBtn = within(firstCard as HTMLElement).getByRole('button', {
      name: /detayı/i,
    });
    fireEvent.click(detailBtn);

    const dialog = await screen.findByRole('dialog');
    expect(dialog.parentElement?.parentElement).toBe(document.body);
    expect(document.body.style.overflow).toBe('hidden');

    const video = dialog.querySelector('video');
    if (video) {
      expect(video.getAttribute('src')).toMatch(
        /^https:\/\/feritkantarci\.github\.io\/celik-kodu-media\/assets\//
      );
      fireEvent.error(video);
    }

    await waitFor(() => {
      const img = dialog.querySelector('img');
      if (img) {
        expect(img.getAttribute('src')).toMatch(
          /^https:\/\/feritkantarci\.github\.io\/celik-kodu-media\/assets\//
        );
        fireEvent.error(img);
      }
    });

    await waitFor(() => {
      expect(dialog.querySelector('video')).not.toBeInTheDocument();
      expect(dialog.querySelector('img')).not.toBeInTheDocument();
    });

    fireEvent.keyDown(window, { key: 'Escape' });
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });
    expect(document.body.style.overflow).toBe('');

    // Re-open and close with ✕
    fireEvent.click(detailBtn);
    const reopened = await screen.findByRole('dialog');
    fireEvent.click(within(reopened).getByRole('button', { name: 'Kapat' }));
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });
  });

  it('renders Programlar flush drawer: classic template (celik_kodu_day1) shows ONLY Farklı Kaydet, custom program exposes Üstüne Yaz + Farklı Kaydet, and Shadow Mode disables cloud saves', async () => {
    const customProg = createSampleCustomProgram();
    const { programsRepo } = renderLibrary({
      initialCustomPrograms: [customProg],
    });

    await waitFor(() => {
      expect(screen.getByRole('tab', { name: 'Programlar' })).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('tab', { name: 'Programlar' }));

    // Classic template flush drawer (celik_kodu_day1)
    const classicCard = await screen.findByTestId('lib-prog-card-celik_kodu_day1');
    fireEvent.click(within(classicCard).getByRole('button', { name: /Göster/i }));

    const classicDrawer = within(classicCard).getByTestId('lib-prog-drawer-celik_kodu_day1');
    expect(classicDrawer).toBeInTheDocument();
    // Zero nested boxed cards inside drawer (uses hairline dividers)
    expect(classicDrawer.querySelector('.rounded-xl')).toBeNull();
    expect(within(classicDrawer).queryByRole('button', { name: 'Üstüne Yaz' })).not.toBeInTheDocument();
    expect(within(classicDrawer).getByRole('button', { name: 'Farklı Kaydet' })).toBeEnabled();

    // Custom program flush drawer
    const customCard = await screen.findByTestId('lib-prog-card-prog_custom_1');
    fireEvent.click(within(customCard).getByRole('button', { name: /Göster/i }));

    const customDrawer = within(customCard).getByTestId('lib-prog-drawer-prog_custom_1');
    expect(within(customDrawer).getByRole('button', { name: 'Üstüne Yaz' })).toBeEnabled();
    expect(within(customDrawer).getByRole('button', { name: 'Farklı Kaydet' })).toBeEnabled();

    // Exercise set edit + overwrite save
    const titleInput = within(customDrawer).getByLabelText('Program Adı');
    fireEvent.change(titleInput, { target: { value: 'Güncel Güç Bloğu' } });
    fireEvent.click(within(customDrawer).getByRole('button', { name: 'Üstüne Yaz' }));

    await waitFor(() => {
      expect(programsRepo.saveCustomProgram).toHaveBeenCalledWith(
        'usr_ayse',
        expect.objectContaining({
          id: 'prog_custom_1',
          title: 'Güncel Güç Bloğu',
        }),
        'overwrite'
      );
    });

    // Save As on classic template
    fireEvent.click(within(classicDrawer).getByRole('button', { name: 'Farklı Kaydet' }));
    await waitFor(() => {
      expect(programsRepo.saveCustomProgram).toHaveBeenCalledWith(
        'usr_ayse',
        expect.objectContaining({
          title: expect.stringContaining('Çelik Kodu Gün 1'),
        }),
        'save_as'
      );
    });

    expect(document.body.textContent ?? '').not.toMatch(PICTOGRAPHIC_RE);
  });

  it('disables Programlar cloud save buttons in Shadow Mode with clear Turkish notice', async () => {
    setWriteGuardEnv('allowlist', 'usr_other');
    const customProg = createSampleCustomProgram();
    const { programsRepo } = renderLibrary({
      initialCustomPrograms: [customProg],
    });

    fireEvent.click(screen.getByRole('tab', { name: 'Programlar' }));

    const customCard = await screen.findByTestId('lib-prog-card-prog_custom_1');
    fireEvent.click(within(customCard).getByRole('button', { name: /Göster/i }));

    const customDrawer = within(customCard).getByTestId('lib-prog-drawer-prog_custom_1');
    expect(
      within(customDrawer).getByText(
        'Salt-Okunur Doğrulama Modu aktif — bulut kaydı kapalı.'
      )
    ).toBeInTheDocument();
    expect(within(customDrawer).getByRole('button', { name: 'Üstüne Yaz' })).toBeDisabled();
    expect(within(customDrawer).getByRole('button', { name: 'Farklı Kaydet' })).toBeDisabled();
    expect(programsRepo.saveCustomProgram).not.toHaveBeenCalled();
  });

  it('hides admin pencil icon & edit modal for athletes/signed-out users and renders/mounts them ONLY for isAdmin === true', async () => {
    const mockAdminEditSpy = vi.fn();
    function MockAdminEditModal(props: AdminExerciseEditModalProps) {
      mockAdminEditSpy(props.exercise.id);
      return (
        <div role="dialog" aria-label="Mock Admin Exercise Editor">
          <span>{props.exercise.name}</span>
          <button type="button" onClick={props.onClose}>
            Kapat
          </button>
        </div>
      );
    }

    // 1. Signed-out visitor: zero pencil buttons, zero edit modal mount
    const signedOutRender = renderLibrary({
      initialUser: null,
      AdminEditModalComponent: MockAdminEditModal,
    });
    await waitFor(() => {
      expect(
        signedOutRender.container.querySelector('[data-lib-ex-id]')
      ).toBeInTheDocument();
    });
    expect(
      signedOutRender.container.querySelectorAll('[data-lib-edit-btn]')
    ).toHaveLength(0);
    expect(mockAdminEditSpy).not.toHaveBeenCalled();
    signedOutRender.unmount();

    // 2. Athlete user: zero pencil buttons, zero edit modal mount
    const athleteRender = renderLibrary({
      AdminEditModalComponent: MockAdminEditModal,
    });
    await waitFor(() => {
      expect(
        athleteRender.container.querySelector('[data-lib-ex-id]')
      ).toBeInTheDocument();
    });
    expect(
      athleteRender.container.querySelectorAll('[data-lib-edit-btn]')
    ).toHaveLength(0);
    expect(mockAdminEditSpy).not.toHaveBeenCalled();
    athleteRender.unmount();

    // 3. Verified Admin: pencil buttons visible, modal mounts ONLY after click
    const adminRepo = createFakeAuthRepo({
      getUserRoleCached: vi.fn(async () => ({
        role: 'admin' as const,
        appUid: 'usr_admin',
      })),
      getUserProfileDoc: vi.fn(async () => ({
        id: 'usr_admin',
        authUid: 'auth_admin',
        username: 'admin',
        name: 'Murat Yönetici',
        email: 'admin@example.com',
        role: 'admin',
        status: 'approved',
        level: 'İleri Seviye',
        gender: 'Erkek',
        avatar: 'KL',
        mustChangePassword: false,
      })),
    });

    const adminRender = renderLibrary({
      authRepo: adminRepo,
      initialUser: {
        uid: 'auth_admin',
        email: 'admin@example.com',
        displayName: 'Murat Yönetici',
      },
      AdminEditModalComponent: MockAdminEditModal,
    });

    await waitFor(() => {
      expect(
        adminRender.container.querySelectorAll('[data-lib-edit-btn]').length
      ).toBe(6);
    });
    expect(mockAdminEditSpy).not.toHaveBeenCalled();

    const firstEditBtn = adminRender.container.querySelector('[data-lib-edit-btn]')!;
    const editedId = firstEditBtn.getAttribute('data-lib-edit-btn')!;
    fireEvent.click(firstEditBtn);

    expect(mockAdminEditSpy).toHaveBeenCalledWith(editedId);
    expect(
      screen.getByRole('dialog', { name: 'Mock Admin Exercise Editor' })
    ).toBeInTheDocument();
    expect(document.body.textContent ?? '').not.toMatch(PICTOGRAPHIC_RE);
  });

  it('allows verified admin to edit group/equipment/muscles in real AdminExerciseEditModal and disables save in Shadow Mode', async () => {
    const adminRepo = createFakeAuthRepo({
      getUserRoleCached: vi.fn(async () => ({
        role: 'admin' as const,
        appUid: 'usr_admin',
      })),
      getUserProfileDoc: vi.fn(async () => ({
        id: 'usr_admin',
        authUid: 'auth_admin',
        username: 'admin',
        name: 'Murat Yönetici',
        email: 'admin@example.com',
        role: 'admin',
        status: 'approved',
        level: 'İleri Seviye',
        gender: 'Erkek',
        avatar: 'KL',
        mustChangePassword: false,
      })),
    });

    const { AdminExerciseEditModal } = await import(
      '@/features/library/AdminExerciseEditModal'
    );

    const { container, masterCatalogRepo } = renderLibrary({
      authRepo: adminRepo,
      initialUser: {
        uid: 'auth_admin',
        email: 'admin@example.com',
        displayName: 'Murat Yönetici',
      },
      AdminEditModalComponent: AdminExerciseEditModal,
    });

    await waitFor(() => {
      expect(
        container.querySelectorAll('[data-lib-edit-btn]').length
      ).toBe(6);
    });

    const firstEditBtn = container.querySelector('[data-lib-edit-btn]')!;
    const targetId = firstEditBtn.getAttribute('data-lib-edit-btn')!;
    fireEvent.click(firstEditBtn);

    const dialog = await screen.findByRole('dialog');
    fireEvent.click(within(dialog).getByRole('button', { name: 'Fonksiyonel' }));
    fireEvent.click(within(dialog).getByRole('button', { name: 'Kaydet' }));

    await waitFor(() => {
      expect(masterCatalogRepo.publishExerciseOverride).toHaveBeenCalledWith(
        'usr_admin',
        targetId,
        expect.objectContaining({
          libraryGroup: 'functional',
        })
      );
    });

    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });

    // Verify Shadow Mode disables Kaydet
    setWriteGuardEnv('allowlist', 'usr_someone_else');
    const shadowRender = render(
      <AdminExerciseEditModal
        exercise={getBaseExercises()[0]!}
        isShadowMode={true}
        onClose={vi.fn()}
        onSave={vi.fn(async () => {})}
      />
    );
    expect(
      within(screen.getByRole('dialog')).getByRole('button', { name: 'Kaydet' })
    ).toBeDisabled();
    shadowRender.unmount();
  });
});
