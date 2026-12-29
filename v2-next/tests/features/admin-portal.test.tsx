// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import React from 'react';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { AdminUserRecord } from '@/domain/auth/user-list-rules';
import {
  AuthProvider,
  useAuth,
  type AuthContextRepository,
} from '@/features/auth/AuthContext';
import { AuthGate } from '@/features/auth/AuthGate';
import type { AuthSessionUser } from '@/features/auth/AuthContext';
import {
  AdminPortalModal,
  type AdminPortalRepository,
} from '@/features/admin/AdminPortalModal';

vi.mock('next/navigation', () => ({
  useRouter: () => ({
    push: vi.fn(),
    replace: vi.fn(),
  }),
}));

const PICTOGRAPHIC_RE = /\p{Extended_Pictographic}/u;

const ADMIN_SESSION: AuthSessionUser = {
  authUid: 'auth_admin',
  appUid: 'usr_admin',
  email: 'murat@example.com',
  username: 'admin',
  name: 'Murat Kantarci',
  role: 'admin',
  status: 'approved',
  level: 'İleri Seviye',
  gender: 'Erkek',
  avatar: 'KL',
  mustChangePassword: false,
};

function createFixtureUsers(): AdminUserRecord[] {
  return [
    {
      id: 'usr_zeynep',
      authUid: 'auth_zeynep',
      username: 'zeynep',
      name: 'Zeynep Arslan',
      email: 'zeynep@example.com',
      role: 'athlete',
      status: 'approved',
    },
    {
      id: 'usr_google_pending',
      authUid: 'auth_google_pending',
      username: 'ahmet.demir',
      name: 'Ahmet Demir',
      email: 'ahmet.demir@gmail.com',
      role: 'athlete',
      status: 'pending',
    },
    {
      id: 'usr_admin',
      authUid: 'auth_admin',
      username: 'admin',
      name: 'Murat Kantarci',
      email: 'murat@example.com',
      role: 'admin',
      status: 'approved',
    },
    {
      id: 'usr_baran',
      authUid: 'auth_baran',
      username: 'baran',
      name: 'Baran Kaya',
      email: 'baran@example.com',
      role: 'athlete',
      status: 'approved',
    },
  ];
}

function createMockAdminRepo(
  seedUsers: AdminUserRecord[] = createFixtureUsers(),
  overrides: Partial<AdminPortalRepository> = {}
): AdminPortalRepository {
  return {
    listAllUsersForAdmin: vi.fn(async () => seedUsers),
    setUserApprovalStatus: vi.fn(async () => {}),
    updateAthleteIdentity: vi.fn(async () => {}),
    setUserRole: vi.fn(async () => {}),
    ...overrides,
  };
}

afterEach(() => {
  cleanup();
  document.body.style.overflow = '';
});

describe('AdminPortalModal (Rule 17 Compliant)', () => {
  it('renders signed-in admin at index 0 with exact SİZ badge and identical order across Durumlar and Hesaplar', async () => {
    const adminRepo = createMockAdminRepo();
    render(
      <AdminPortalModal
        open={true}
        onClose={vi.fn()}
        currentUser={ADMIN_SESSION}
        isShadowMode={false}
        adminRepo={adminRepo}
      />
    );

    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByRole('heading', { name: 'Yönetici Portalı' })).toBeInTheDocument();
    expect(dialog.textContent ?? '').not.toContain('(Admin)');
    expect(dialog.textContent ?? '').not.toMatch(PICTOGRAPHIC_RE);

    // Exactly two tabs: Durumlar & Hesaplar (no EmailJS / Telemetry tabs).
    const tabs = within(dialog).getAllByRole('tab');
    expect(tabs.map((t) => t.textContent?.trim())).toEqual(['Durumlar', 'Hesaplar']);

    await waitFor(() => {
      expect(within(dialog).getAllByTestId('admin-user-row')).toHaveLength(4);
    });

    const durumRows = within(dialog).getAllByTestId('admin-user-row');
    const durumIds = durumRows.map((row) => row.getAttribute('data-user-id'));
    expect(durumIds[0]).toBe('usr_admin');
    expect(durumIds[1]).toBe('usr_google_pending');
    expect(within(durumRows[0]!).getByText('SİZ')).toBeInTheDocument();

    fireEvent.click(within(dialog).getByRole('tab', { name: 'Hesaplar' }));

    const hesapRows = within(dialog).getAllByTestId('admin-user-row');
    const hesapIds = hesapRows.map((row) => row.getAttribute('data-user-id'));
    expect(hesapIds).toEqual(durumIds);
    expect(hesapIds[0]).toBe('usr_admin');
    expect(within(hesapRows[0]!).getByText('SİZ')).toBeInTheDocument();
    expect(document.body.style.overflow).toBe('hidden');
  });

  it('enforces single-target inline editing with full name heading and autoComplete="off"', async () => {
    const adminRepo = createMockAdminRepo();
    render(
      <AdminPortalModal
        open={true}
        onClose={vi.fn()}
        currentUser={ADMIN_SESSION}
        isShadowMode={false}
        adminRepo={adminRepo}
      />
    );

    const dialog = await screen.findByRole('dialog');
    await waitFor(() => {
      expect(within(dialog).getAllByTestId('admin-user-row')).toHaveLength(4);
    });

    fireEvent.click(within(dialog).getByRole('tab', { name: 'Hesaplar' }));

    // All inline edit forms closed by default.
    expect(within(dialog).queryByText(/Düzenlenen Kişi:/)).not.toBeInTheDocument();

    const baranRow = dialog.querySelector('[data-user-id="usr_baran"]') as HTMLElement;
    const zeynepRow = dialog.querySelector('[data-user-id="usr_zeynep"]') as HTMLElement;
    expect(baranRow).toBeTruthy();
    expect(zeynepRow).toBeTruthy();

    fireEvent.click(within(baranRow).getByRole('button', { name: 'Düzenle' }));

    expect(within(dialog).getByText('Düzenlenen Kişi: Baran Kaya')).toBeInTheDocument();
    expect(within(dialog).queryByText('Düzenlenen Kişi: Zeynep Arslan')).not.toBeInTheDocument();

    const nameInput = within(baranRow).getByLabelText('Ad Soyad');
    const usernameInput = within(baranRow).getByLabelText('Kullanıcı Adı');
    const emailInput = within(baranRow).getByLabelText('E-posta');
    expect(nameInput).toHaveAttribute('autocomplete', 'off');
    expect(usernameInput).toHaveAttribute('autocomplete', 'off');
    expect(emailInput).toHaveAttribute('autocomplete', 'off');
    expect(emailInput.getAttribute('name')).toContain('usr_baran');

    // Switching to User C immediately closes User B's form.
    fireEvent.click(within(zeynepRow).getByRole('button', { name: 'Düzenle' }));
    expect(within(dialog).getByText('Düzenlenen Kişi: Zeynep Arslan')).toBeInTheDocument();
    expect(within(dialog).queryByText('Düzenlenen Kişi: Baran Kaya')).not.toBeInTheDocument();
  });

  it('blocks duplicate email and semantic username/name collisions without calling updateAthleteIdentity', async () => {
    const adminRepo = createMockAdminRepo();
    render(
      <AdminPortalModal
        open={true}
        onClose={vi.fn()}
        currentUser={ADMIN_SESSION}
        isShadowMode={false}
        adminRepo={adminRepo}
      />
    );

    const dialog = await screen.findByRole('dialog');
    await waitFor(() => {
      expect(within(dialog).getAllByTestId('admin-user-row')).toHaveLength(4);
    });

    fireEvent.click(within(dialog).getByRole('tab', { name: 'Hesaplar' }));
    const baranRow = dialog.querySelector('[data-user-id="usr_baran"]') as HTMLElement;
    fireEvent.click(within(baranRow).getByRole('button', { name: 'Düzenle' }));

    // 1. Exact duplicate of Zeynep's email.
    fireEvent.change(within(baranRow).getByLabelText('E-posta'), {
      target: { value: 'zeynep@example.com' },
    });
    fireEvent.click(within(baranRow).getByRole('button', { name: 'Kaydet' }));

    expect(adminRepo.updateAthleteIdentity).not.toHaveBeenCalled();
    expect(within(baranRow).getByRole('alert')).toHaveTextContent(/Zeynep Arslan/);

    // 2. Semantic collision with another user's username/name.
    fireEvent.change(within(baranRow).getByLabelText('E-posta'), {
      target: { value: 'zeynep.arslan@kurum.tr' },
    });
    fireEvent.click(within(baranRow).getByRole('button', { name: 'Kaydet' }));

    expect(adminRepo.updateAthleteIdentity).not.toHaveBeenCalled();
    expect(within(baranRow).getByRole('alert')).toHaveTextContent(/çakışıyor/i);

    // 3. Valid distinct update succeeds.
    fireEvent.change(within(baranRow).getByLabelText('E-posta'), {
      target: { value: 'baran.yeni@example.com' },
    });
    fireEvent.click(within(baranRow).getByRole('button', { name: 'Kaydet' }));

    await waitFor(() => {
      expect(adminRepo.updateAthleteIdentity).toHaveBeenCalledTimes(1);
    });
    expect(within(dialog).queryByText('Düzenlenen Kişi: Baran Kaya')).not.toBeInTheDocument();
  });

  it('approves and rejects pending Google applicant while protecting self/primary admin from demotion or rejection', async () => {
    const adminRepo = createMockAdminRepo();
    render(
      <AdminPortalModal
        open={true}
        onClose={vi.fn()}
        currentUser={ADMIN_SESSION}
        isShadowMode={false}
        adminRepo={adminRepo}
      />
    );

    const dialog = await screen.findByRole('dialog');
    await waitFor(() => {
      expect(within(dialog).getAllByTestId('admin-user-row')).toHaveLength(4);
    });

    // Pending banner visible at the top.
    expect(within(dialog).getByTestId('pending-approval-banner')).toHaveTextContent(
      'Onay Bekleyen: 1 başvuru'
    );

    // Admin row has NO reject or demote buttons.
    const adminRow = dialog.querySelector('[data-user-id="usr_admin"]') as HTMLElement;
    expect(within(adminRow).queryByRole('button', { name: 'Reddet' })).not.toBeInTheDocument();
    expect(within(adminRow).queryByRole('button', { name: 'Yetkiyi Al' })).not.toBeInTheDocument();

    const pendingRow = dialog.querySelector('[data-user-id="usr_google_pending"]') as HTMLElement;
    fireEvent.click(within(pendingRow).getByRole('button', { name: 'Onayla' }));

    await waitFor(() => {
      expect(adminRepo.setUserApprovalStatus).toHaveBeenCalledWith(
        'usr_admin',
        'auth_google_pending',
        'approved'
      );
    });
    expect(within(dialog).queryByTestId('pending-approval-banner')).not.toBeInTheDocument();

    // Reject approved non-admin athlete.
    const baranRow = dialog.querySelector('[data-user-id="usr_baran"]') as HTMLElement;
    fireEvent.click(within(baranRow).getByRole('button', { name: 'Reddet' }));

    await waitFor(() => {
      expect(adminRepo.setUserApprovalStatus).toHaveBeenCalledWith(
        'usr_admin',
        'auth_baran',
        'rejected'
      );
    });
  });

  it('disables all mutating controls in Shadow Mode and handles Escape close with body scroll unlock', async () => {
    const adminRepo = createMockAdminRepo();
    const onClose = vi.fn();
    render(
      <AdminPortalModal
        open={true}
        onClose={onClose}
        currentUser={ADMIN_SESSION}
        isShadowMode={true}
        adminRepo={adminRepo}
      />
    );

    const dialog = await screen.findByRole('dialog');
    await waitFor(() => {
      expect(within(dialog).getAllByTestId('admin-user-row')).toHaveLength(4);
    });

    expect(
      within(dialog).getByText('Salt-Okunur Doğrulama Modu — yönetici değişiklikleri kapalı.')
    ).toBeInTheDocument();

    const pendingRow = dialog.querySelector('[data-user-id="usr_google_pending"]') as HTMLElement;
    expect(within(pendingRow).getByRole('button', { name: 'Onayla' })).toBeDisabled();
    expect(within(pendingRow).getByRole('button', { name: 'Reddet' })).toBeDisabled();
    fireEvent.click(within(pendingRow).getByRole('button', { name: 'Onayla' }));
    expect(adminRepo.setUserApprovalStatus).not.toHaveBeenCalled();

    fireEvent.click(within(dialog).getByRole('tab', { name: 'Hesaplar' }));
    const baranRow = dialog.querySelector('[data-user-id="usr_baran"]') as HTMLElement;
    fireEvent.click(within(baranRow).getByRole('button', { name: 'Düzenle' }));
    expect(within(baranRow).getByRole('button', { name: 'Kaydet' })).toBeDisabled();

    fireEvent.keyDown(window, { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('traps Tab focus inside the dialog and unlocks body scroll on close', async () => {
    const adminRepo = createMockAdminRepo();
    const { rerender } = render(
      <AdminPortalModal
        open={true}
        onClose={vi.fn()}
        currentUser={ADMIN_SESSION}
        isShadowMode={false}
        adminRepo={adminRepo}
      />
    );

    const dialog = await screen.findByRole('dialog');
    await waitFor(() => {
      expect(within(dialog).getAllByTestId('admin-user-row')).toHaveLength(4);
    });
    expect(document.body.style.overflow).toBe('hidden');

    const closeBtn = within(dialog).getByRole('button', { name: 'Kapat' });
    closeBtn.focus();
    fireEvent.keyDown(window, { key: 'Tab', shiftKey: true });
    expect(dialog.contains(document.activeElement)).toBe(true);

    rerender(
      <AdminPortalModal
        open={false}
        onClose={vi.fn()}
        currentUser={ADMIN_SESSION}
        isShadowMode={false}
        adminRepo={adminRepo}
      />
    );
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(document.body.style.overflow).toBe('');
  });

  it('keeps focus inside input and preserves return-focus when parent re-renders with a fresh onClose callback', async () => {
    const adminRepo = createMockAdminRepo();
    const opener = document.createElement('button');
    opener.textContent = 'Portal Açıcı';
    document.body.appendChild(opener);
    opener.focus();

    try {
      const firstOnClose = vi.fn();
      const { rerender } = render(
        <AdminPortalModal
          open={true}
          onClose={firstOnClose}
          currentUser={ADMIN_SESSION}
          isShadowMode={false}
          adminRepo={adminRepo}
        />
      );

      const dialog = await screen.findByRole('dialog');
      await waitFor(() => {
        expect(within(dialog).getAllByTestId('admin-user-row')).toHaveLength(4);
      });

      fireEvent.click(within(dialog).getByRole('tab', { name: 'Hesaplar' }));
      const baranRow = dialog.querySelector('[data-user-id="usr_baran"]') as HTMLElement;
      fireEvent.click(within(baranRow).getByRole('button', { name: 'Düzenle' }));

      const emailInput = within(baranRow).getByLabelText('E-posta');
      emailInput.focus();
      expect(document.activeElement).toBe(emailInput);

      // Re-render parent with a new inline onClose reference while open.
      const secondOnClose = vi.fn();
      rerender(
        <AdminPortalModal
          open={true}
          onClose={secondOnClose}
          currentUser={ADMIN_SESSION}
          isShadowMode={false}
          adminRepo={adminRepo}
        />
      );

      // Focus MUST stay on the email input (not stolen back to close button).
      expect(document.activeElement).toBe(emailInput);

      // Pressing Escape MUST call the latest onClose reference.
      fireEvent.keyDown(window, { key: 'Escape' });
      expect(firstOnClose).not.toHaveBeenCalled();
      expect(secondOnClose).toHaveBeenCalledTimes(1);

      // Closing restores focus back to the original opener outside the modal.
      rerender(
        <AdminPortalModal
          open={false}
          onClose={secondOnClose}
          currentUser={ADMIN_SESSION}
          isShadowMode={false}
          adminRepo={adminRepo}
        />
      );
      expect(document.activeElement).toBe(opener);
    } finally {
      opener.remove();
    }
  });

  it('disables other rows Düzenle buttons while an identity save is in flight and guards completion state', async () => {
    let resolveSave!: () => void;
    const pendingSave = new Promise<void>((resolve) => {
      resolveSave = resolve;
    });
    const adminRepo = createMockAdminRepo(createFixtureUsers(), {
      updateAthleteIdentity: vi.fn(() => pendingSave),
    });

    render(
      <AdminPortalModal
        open={true}
        onClose={vi.fn()}
        currentUser={ADMIN_SESSION}
        isShadowMode={false}
        adminRepo={adminRepo}
      />
    );

    const dialog = await screen.findByRole('dialog');
    await waitFor(() => {
      expect(within(dialog).getAllByTestId('admin-user-row')).toHaveLength(4);
    });

    fireEvent.click(within(dialog).getByRole('tab', { name: 'Hesaplar' }));
    const baranRow = dialog.querySelector('[data-user-id="usr_baran"]') as HTMLElement;
    const zeynepRow = dialog.querySelector('[data-user-id="usr_zeynep"]') as HTMLElement;

    fireEvent.click(within(baranRow).getByRole('button', { name: 'Düzenle' }));
    fireEvent.change(within(baranRow).getByLabelText('E-posta'), {
      target: { value: 'baran.guncel@example.com' },
    });
    fireEvent.click(within(baranRow).getByRole('button', { name: 'Kaydet' }));

    // While updateAthleteIdentity is in flight, other rows' Düzenle buttons MUST be disabled.
    const zeynepEditBtn = within(zeynepRow).getByRole('button', { name: 'Düzenle' });
    expect(zeynepEditBtn).toBeDisabled();
    expect(within(baranRow).getByRole('button', { name: 'Kaydet' })).toBeDisabled();
    expect(within(baranRow).getByRole('button', { name: 'Vazgeç' })).toBeDisabled();

    resolveSave();

    await waitFor(() => {
      expect(within(dialog).queryByText('Düzenlenen Kişi: Baran Kaya')).not.toBeInTheDocument();
    });
    expect(within(zeynepRow).getByRole('button', { name: 'Düzenle' })).toBeEnabled();
  });

  it('updates AuthContext user in-place inside AuthGate when editing SİZ without unmounting or closing the modal', async () => {
    const adminRepo = createMockAdminRepo();
    const getUserProfileDoc = vi.fn(async () => ({
      id: 'usr_admin',
      authUid: 'auth_admin',
      username: 'admin',
      name: 'Murat Kantarci',
      email: 'murat@example.com',
      role: 'admin',
      status: 'approved',
      level: 'İleri Seviye',
      gender: 'Erkek',
      avatar: 'KL',
      mustChangePassword: false,
    }));
    const authRepo: AuthContextRepository = {
      signInWithCredentials: vi.fn(),
      signInWithGoogle: vi.fn(),
      registerAthleteApplication: vi.fn(),
      requestPasswordReset: vi.fn(),
      upgradeCurrentPassword: vi.fn(),
      getUserRoleCached: vi.fn(async () => ({ role: 'admin' as const, appUid: 'usr_admin' })),
      getUserProfileDoc,
      updateOwnProfile: vi.fn(async () => ({ ok: true })),
      signOutCurrentUser: vi.fn(async () => {}),
      clearRoleCache: vi.fn(),
    };
    const fbAdmin = { uid: 'auth_admin', email: 'murat@example.com', displayName: 'Murat Kantarci' };

    function GatedHost(): React.ReactElement | null {
      const { user } = useAuth();
      if (!user) return null;
      return (
        <div>
          <span data-testid="ctx-name">{user.name}</span>
          <span data-testid="ctx-username">{user.username}</span>
          <span data-testid="ctx-email">{user.email}</span>
          <AdminPortalModal
            open={true}
            onClose={vi.fn()}
            currentUser={user}
            isShadowMode={false}
            adminRepo={adminRepo}
          />
        </div>
      );
    }

    render(
      <AuthProvider
        repository={authRepo}
        subscribeAuthState={(onUser) => {
          queueMicrotask(() => onUser(fbAdmin));
          return () => {};
        }}
        getCurrentAuthUser={() => fbAdmin}
      >
        <AuthGate>
          <GatedHost />
        </AuthGate>
      </AuthProvider>
    );

    const dialog = await screen.findByRole('dialog');
    await waitFor(() => {
      expect(within(dialog).getAllByTestId('admin-user-row')).toHaveLength(4);
    });
    expect(getUserProfileDoc).toHaveBeenCalledTimes(1);

    fireEvent.click(within(dialog).getByRole('tab', { name: 'Hesaplar' }));

    // 1. Editing another athlete MUST NOT mutate AuthContext user or re-hydrate.
    const baranRow = dialog.querySelector('[data-user-id="usr_baran"]') as HTMLElement;
    fireEvent.click(within(baranRow).getByRole('button', { name: 'Düzenle' }));
    fireEvent.change(within(baranRow).getByLabelText('E-posta'), {
      target: { value: 'baran.other@example.com' },
    });
    fireEvent.click(within(baranRow).getByRole('button', { name: 'Kaydet' }));

    await waitFor(() => {
      expect(adminRepo.updateAthleteIdentity).toHaveBeenCalledTimes(1);
    });
    expect(screen.getByTestId('ctx-name')).toHaveTextContent('Murat Kantarci');
    expect(screen.getByTestId('ctx-username')).toHaveTextContent('admin');
    expect(getUserProfileDoc).toHaveBeenCalledTimes(1);

    // 2. Make subsequent profile reads fail to prove self-edit does NOT call refreshSession or sign out.
    getUserProfileDoc.mockRejectedValue(new Error('transient-firestore-error'));

    const selfRow = dialog.querySelector('[data-user-id="usr_admin"]') as HTMLElement;
    fireEvent.click(within(selfRow).getByRole('button', { name: 'Düzenle' }));
    fireEvent.change(within(selfRow).getByLabelText('Ad Soyad'), {
      target: { value: 'Murat Güncel' },
    });
    fireEvent.change(within(selfRow).getByLabelText('Kullanıcı Adı'), {
      target: { value: 'murat.guncel' },
    });
    fireEvent.change(within(selfRow).getByLabelText('E-posta'), {
      target: { value: 'murat.guncel@example.com' },
    });
    fireEvent.click(within(selfRow).getByRole('button', { name: 'Kaydet' }));

    await waitFor(() => {
      expect(adminRepo.updateAthleteIdentity).toHaveBeenCalledTimes(2);
      expect(screen.getByTestId('ctx-name')).toHaveTextContent('Murat Güncel');
    });

    // Context updated in place, modal stayed mounted/open (exact same DOM node), notice visible, no re-read/sign-out.
    expect(screen.getByTestId('ctx-username')).toHaveTextContent('murat.guncel');
    expect(screen.getByTestId('ctx-email')).toHaveTextContent('murat.guncel@example.com');
    const dialogAfter = screen.getByRole('dialog');
    expect(dialogAfter).toBe(dialog);
    expect(within(dialogAfter).getByText('Murat Güncel güncellendi.')).toBeInTheDocument();
    expect(getUserProfileDoc).toHaveBeenCalledTimes(1);
    expect(authRepo.signOutCurrentUser).not.toHaveBeenCalled();
  });
});
