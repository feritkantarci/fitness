// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import React from 'react';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppShell } from '@/components/shell/AppShell';
import type { AuthUserIdentity } from '@/data/firebase/auth-repository';
import type { DeviceKeysStorage } from '@/data/local/device-keys';
import {
  AuthProvider,
  type AuthContextRepository,
} from '@/features/auth/AuthContext';
import { AuthGate } from '@/features/auth/AuthGate';
import { ProfileView } from '@/features/profile/ProfileView';
import type { AdminPortalModalProps } from '@/features/admin/AdminPortalModal';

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

function createFakeRepository(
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
    getUserRoleCached: vi.fn(async () => ({ role: 'athlete' as const, appUid: 'usr_ayse' })),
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

function renderProfile(
  options: {
    repository?: AuthContextRepository;
    initialUser?: AuthUserIdentity | null;
    storage?: DeviceKeysStorage | null;
    AdminModalComponent?: React.ComponentType<AdminPortalModalProps>;
    wrapWithShell?: boolean;
  } = {}
) {
  const repository = options.repository ?? createFakeRepository();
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

  const inner = options.wrapWithShell ? (
    <AppShell activeTab="profile">
      <AuthGate title="Profil">
        <ProfileView AdminModalComponent={options.AdminModalComponent} />
      </AuthGate>
    </AppShell>
  ) : (
    <ProfileView AdminModalComponent={options.AdminModalComponent} />
  );

  const result = render(
    <AuthProvider
      repository={repository}
      subscribeAuthState={subscribeAuthState}
      getCurrentAuthUser={() => initialUser}
      storage={storage}
    >
      {inner}
    </AuthProvider>
  );

  return { ...result, repository, storage };
}

beforeEach(() => {
  setWriteGuardEnv('open', '');
});

afterEach(() => {
  cleanup();
  if (originalWriteGuardMode === undefined) delete process.env.NEXT_PUBLIC_WRITE_GUARD_MODE;
  else process.env.NEXT_PUBLIC_WRITE_GUARD_MODE = originalWriteGuardMode;
  if (originalAllowlist === undefined) delete process.env.NEXT_PUBLIC_CLOUD_WRITE_ALLOWLIST;
  else process.env.NEXT_PUBLIC_CLOUD_WRITE_ALLOWLIST = originalAllowlist;
  if (originalServerWriteGuardMode === undefined) delete process.env.WRITE_GUARD_MODE;
  else process.env.WRITE_GUARD_MODE = originalServerWriteGuardMode;
  if (originalServerAllowlist === undefined) delete process.env.CLOUD_WRITE_ALLOWLIST;
  else process.env.CLOUD_WRITE_ALLOWLIST = originalServerAllowlist;
});

describe('ProfileView (Room 6)', () => {
  it('renders athlete summary cleanly without emojis and hides Admin Portal button', async () => {
    const { container } = renderProfile();

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'Ayşe Yılmaz' })).toBeInTheDocument();
    });

    expect(screen.getByText('AT')).toBeInTheDocument();
    expect(screen.getByText('@ayse')).toBeInTheDocument();
    expect(screen.getByText('ayse@example.com')).toBeInTheDocument();
    expect(screen.getByText('Orta Seviye')).toBeInTheDocument();
    expect(screen.getByText('Kadın')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Çıkış Yap' })).toBeInTheDocument();

    // Hidden for non-admin athletes.
    expect(screen.queryByRole('button', { name: 'Yönetici Portalı' })).not.toBeInTheDocument();

    // Drawers closed by default.
    expect(screen.getByRole('button', { name: /Profil Ayarları/i })).toHaveAttribute(
      'aria-expanded',
      'false'
    );
    expect(screen.getByRole('button', { name: /Şifre Değiştir/i })).toHaveAttribute(
      'aria-expanded',
      'false'
    );
    expect(screen.queryByLabelText('Ad Soyad')).not.toBeInTheDocument();

    expect(container.textContent ?? '').not.toMatch(PICTOGRAPHIC_RE);
  });

  it('opens collapsible profile editor and saves updated display fields', async () => {
    const repository = createFakeRepository();
    renderProfile({ repository });

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'Ayşe Yılmaz' })).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: /Profil Ayarları/i }));
    expect(screen.getByLabelText('Ad Soyad')).toHaveValue('Ayşe Yılmaz');

    fireEvent.change(screen.getByLabelText('Ad Soyad'), {
      target: { value: 'Ayşe Kaya' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'GZ' }));
    fireEvent.change(screen.getByLabelText('Seviye'), {
      target: { value: 'İleri Seviye' },
    });
    fireEvent.change(screen.getByLabelText('Cinsiyet'), {
      target: { value: 'Kadın' },
    });

    fireEvent.click(screen.getByRole('button', { name: 'Profili Kaydet' }));

    await waitFor(() => {
      expect(repository.updateOwnProfile).toHaveBeenCalledWith('auth_ayse', 'usr_ayse', {
        name: 'Ayşe Kaya',
        avatar: 'GZ',
        level: 'İleri Seviye',
        gender: 'Kadın',
      });
    });

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'Ayşe Kaya' })).toBeInTheDocument();
    });
  });

  it('validates password policy inside collapsible password drawer before updating', async () => {
    const repository = createFakeRepository();
    renderProfile({ repository });

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'Ayşe Yılmaz' })).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: /Şifre Değiştir/i }));
    fireEvent.change(screen.getByLabelText('Yeni Şifre'), {
      target: { value: '12345678' },
    });
    fireEvent.change(screen.getByLabelText('Yeni Şifre Tekrar'), {
      target: { value: '12345678' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Şifreyi Güncelle' }));

    expect(repository.upgradeCurrentPassword).not.toHaveBeenCalled();
    expect(screen.getByRole('alert')).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText('Yeni Şifre'), {
      target: { value: 'Kuvvetli94!' },
    });
    fireEvent.change(screen.getByLabelText('Yeni Şifre Tekrar'), {
      target: { value: 'Kuvvetli94!' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Şifreyi Güncelle' }));

    await waitFor(() => {
      expect(repository.upgradeCurrentPassword).toHaveBeenCalledWith('Kuvvetli94!', {
        username: 'ayse',
        name: 'Ayşe Yılmaz',
        email: 'ayse@example.com',
      });
    });
  });

  it('saves and clears device-only Gemini & Watch keys locally without touching Firestore, even in Shadow Mode', async () => {
    setWriteGuardEnv('allowlist', 'usr_someone_else');
    const repository = createFakeRepository();
    const storage = createMemoryStorage();
    renderProfile({ repository, storage });

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'Ayşe Yılmaz' })).toBeInTheDocument();
    });

    // Privacy info modal trigger works cleanly.
    fireEvent.click(screen.getByRole('button', { name: 'Cihaz içi anahtar gizliliği' }));
    const dialog = screen.getByRole('dialog');
    expect(within(dialog).getByText(/bu cihazda saklanır/i)).toBeInTheDocument();
    expect(within(dialog).getByText(/bulut/i)).toBeInTheDocument();
    fireEvent.click(within(dialog).getByRole('button', { name: 'Kapat' }));

    fireEvent.change(screen.getByLabelText('Gemini API Anahtarı'), {
      target: { value: 'gem-local-123' },
    });
    fireEvent.change(screen.getByLabelText('Tredict Anahtarı'), {
      target: { value: 'trd-local-456' },
    });
    fireEvent.change(screen.getByLabelText('Intervals.icu Anahtarı'), {
      target: { value: 'itv-local-789' },
    });

    fireEvent.click(screen.getByRole('button', { name: 'Anahtarları Kaydet' }));

    expect(storage.store.get('v2:gemini_api_key:usr_ayse')).toBe('gem-local-123');
    expect(storage.store.get('v2:tredict_token:usr_ayse')).toBe('trd-local-456');
    expect(storage.store.get('v2:intervals_token:usr_ayse')).toBe('itv-local-789');
    expect(repository.updateOwnProfile).not.toHaveBeenCalled();
    expect(screen.getByRole('status')).toHaveTextContent(/cihaza kaydedildi/i);

    fireEvent.click(screen.getByRole('button', { name: 'Temizle' }));

    expect(storage.store.has('v2:gemini_api_key:usr_ayse')).toBe(false);
    expect(storage.store.has('v2:tredict_token:usr_ayse')).toBe(false);
    expect(storage.store.has('v2:intervals_token:usr_ayse')).toBe(false);
    expect(screen.getByLabelText('Gemini API Anahtarı')).toHaveValue('');
    expect(repository.updateOwnProfile).not.toHaveBeenCalled();
  });

  it('disables cloud profile and password writes in Shadow Mode with clear Turkish note', async () => {
    setWriteGuardEnv('allowlist', 'usr_someone_else');
    const repository = createFakeRepository();
    renderProfile({ repository });

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'Ayşe Yılmaz' })).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: /Profil Ayarları/i }));
    expect(
      screen.getByText('Salt-Okunur Doğrulama Modu aktif — bulut değişikliği kapalı.')
    ).toBeInTheDocument();
    const saveProfileBtn = screen.getByRole('button', { name: 'Profili Kaydet' });
    expect(saveProfileBtn).toBeDisabled();
    fireEvent.click(saveProfileBtn);
    expect(repository.updateOwnProfile).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: /Şifre Değiştir/i }));
    expect(screen.getByRole('button', { name: 'Şifreyi Güncelle' })).toBeDisabled();
    expect(repository.upgradeCurrentPassword).not.toHaveBeenCalled();
  });

  it('shows Yönetici Portalı strictly for verified admin and mounts modal only when opened', async () => {
    const adminRepo = createFakeRepository({
      getUserRoleCached: vi.fn(async () => ({ role: 'admin' as const, appUid: 'usr_admin' })),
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

    const mountSpy = vi.fn();
    function MockAdminModal({ open, onClose }: AdminPortalModalProps) {
      mountSpy(open);
      if (!open) return null;
      return (
        <div role="dialog" aria-label="Mock Admin">
          <button type="button" onClick={onClose}>
            Kapat
          </button>
        </div>
      );
    }

    const { container } = renderProfile({
      repository: adminRepo,
      initialUser: { uid: 'auth_admin', email: 'admin@example.com', displayName: 'Murat Yönetici' },
      AdminModalComponent: MockAdminModal,
    });

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'Murat Yönetici' })).toBeInTheDocument();
    });

    expect(mountSpy).not.toHaveBeenCalled();
    const portalBtn = screen.getByRole('button', { name: 'Yönetici Portalı' });
    expect(portalBtn).toBeInTheDocument();
    expect(container.textContent ?? '').not.toMatch(PICTOGRAPHIC_RE);

    fireEvent.click(portalBtn);
    expect(mountSpy).toHaveBeenCalledWith(true);
    expect(screen.getByRole('dialog', { name: 'Mock Admin' })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Kapat' }));
    expect(screen.queryByRole('dialog', { name: 'Mock Admin' })).not.toBeInTheDocument();
  });

  it('shows clean Giriş Yap card, hollow info modal, and ShadowModeBanner when signed out', async () => {
    setWriteGuardEnv('allowlist', '');
    const { container } = renderProfile({
      initialUser: null,
      wrapWithShell: true,
    });

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'Profil' })).toBeInTheDocument();
    });

    expect(screen.getByText('Salt-Okunur Doğrulama Modu')).toBeInTheDocument();
    expect(screen.getAllByRole('link', { name: 'Giriş Yap' }).length).toBeGreaterThanOrEqual(1);
    expect(screen.getByRole('button', { name: 'Uygulama bilgisi' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Yönetici Portalı' })).not.toBeInTheDocument();
    expect(container.textContent ?? '').not.toMatch(PICTOGRAPHIC_RE);
  });

  it('preserves Belirtilmedi gender default for Google sign-ups and unrecognized legacy values in selects', async () => {
    const googleRepo = createFakeRepository({
      getUserProfileDoc: vi.fn(async () => ({
        id: 'usr_google',
        authUid: 'auth_google',
        username: 'deniz.google',
        name: 'Deniz Ak',
        email: 'deniz@gmail.com',
        role: 'athlete',
        status: 'approved',
        level: 'Uzman',
        gender: 'Belirtilmedi',
        avatar: 'SP',
        mustChangePassword: false,
      })),
      getUserRoleCached: vi.fn(async () => ({ role: 'athlete' as const, appUid: 'usr_google' })),
    });

    renderProfile({
      repository: googleRepo,
      initialUser: { uid: 'auth_google', email: 'deniz@gmail.com', displayName: 'Deniz Ak' },
    });

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'Deniz Ak' })).toBeInTheDocument();
    });

    expect(screen.getByText('Belirtilmedi')).toBeInTheDocument();
    expect(screen.getByText('Uzman')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Profil Ayarları/i }));

    const genderSelect = screen.getByLabelText('Cinsiyet') as HTMLSelectElement;
    const levelSelect = screen.getByLabelText('Seviye') as HTMLSelectElement;
    expect(genderSelect.value).toBe('Belirtilmedi');
    expect(levelSelect.value).toBe('Uzman');

    fireEvent.change(genderSelect, { target: { value: 'Erkek' } });
    fireEvent.click(screen.getByRole('button', { name: 'Profili Kaydet' }));

    await waitFor(() => {
      expect(googleRepo.updateOwnProfile).toHaveBeenCalledWith('auth_google', 'usr_google', {
        name: 'Deniz Ak',
        avatar: 'SP',
        level: 'Uzman',
        gender: 'Erkek',
      });
    });
  });

  it('resets password and key reveal toggles when switching active user appUid and enforces name maxLength', async () => {
    let emitUser!: (user: AuthUserIdentity | null) => void;
    const profilesByUid = new Map<string, Record<string, unknown>>([
      [
        'auth_user_a',
        {
          id: 'usr_user_a',
          authUid: 'auth_user_a',
          username: 'usera',
          name: 'Kullanıcı A',
          email: 'a@example.com',
          role: 'athlete',
          status: 'approved',
          level: 'Orta Seviye',
          gender: 'Kadın',
          avatar: 'KA',
          mustChangePassword: false,
        },
      ],
      [
        'auth_user_b',
        {
          id: 'usr_user_b',
          authUid: 'auth_user_b',
          username: 'userb',
          name: 'Kullanıcı B',
          email: 'b@example.com',
          role: 'athlete',
          status: 'approved',
          level: 'İleri Seviye',
          gender: 'Erkek',
          avatar: 'KB',
          mustChangePassword: false,
        },
      ],
    ]);

    const repository = createFakeRepository({
      getUserRoleCached: vi.fn(async (uid) => ({
        role: 'athlete' as const,
        appUid: uid === 'auth_user_a' ? 'usr_user_a' : 'usr_user_b',
      })),
      getUserProfileDoc: vi.fn(async (uid) => profilesByUid.get(uid) ?? null),
    });
    const storage = createMemoryStorage({
      'v2:gemini_api_key:usr_user_a': 'key-a',
      'v2:gemini_api_key:usr_user_b': 'key-b',
      'v2:tredict_token:usr_user_b': 'trd-b',
      'v2:intervals_token:usr_user_b': 'itv-b',
    });

    const userA: AuthUserIdentity = { uid: 'auth_user_a', email: 'a@example.com', displayName: 'Kullanıcı A' };
    const userB: AuthUserIdentity = { uid: 'auth_user_b', email: 'b@example.com', displayName: 'Kullanıcı B' };

    render(
      <AuthProvider
        repository={repository}
        subscribeAuthState={(onUser) => {
          emitUser = onUser;
          queueMicrotask(() => onUser(userA));
          return () => {};
        }}
        getCurrentAuthUser={() => userA}
        storage={storage}
      >
        <ProfileView />
      </AuthProvider>
    );

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'Kullanıcı A' })).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: /Profil Ayarları/i }));
    expect(screen.getByLabelText('Ad Soyad')).toHaveAttribute('maxlength', '120');

    // Reveal password and all three device keys for User A.
    fireEvent.click(screen.getByRole('button', { name: /Şifre Değiştir/i }));
    fireEvent.click(screen.getByRole('button', { name: 'Şifreyi göster' }));
    fireEvent.click(screen.getByRole('button', { name: 'Gemini anahtarını göster' }));
    fireEvent.click(screen.getByRole('button', { name: 'Tredict anahtarını göster' }));
    fireEvent.click(screen.getByRole('button', { name: 'Intervals.icu anahtarını göster' }));

    expect(screen.getByLabelText('Yeni Şifre')).toHaveAttribute('type', 'text');
    expect(screen.getByLabelText('Gemini API Anahtarı')).toHaveAttribute('type', 'text');
    expect(screen.getByLabelText('Tredict Anahtarı')).toHaveAttribute('type', 'text');
    expect(screen.getByLabelText('Intervals.icu Anahtarı')).toHaveAttribute('type', 'text');

    // Switch browser session to User B.
    act(() => {
      emitUser(userB);
    });

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'Kullanıcı B' })).toBeInTheDocument();
    });

    expect(screen.getByLabelText('Gemini API Anahtarı')).toHaveAttribute('type', 'password');
    expect(screen.getByLabelText('Tredict Anahtarı')).toHaveAttribute('type', 'password');
    expect(screen.getByLabelText('Intervals.icu Anahtarı')).toHaveAttribute('type', 'password');

    fireEvent.click(screen.getByRole('button', { name: /Şifre Değiştir/i }));
    expect(screen.getByLabelText('Yeni Şifre')).toHaveAttribute('type', 'password');
  });

  it('ignores legacy pictographic emoji avatars and falls back to safe initials or SP', async () => {
    const emojiRepo = createFakeRepository({
      getUserProfileDoc: vi.fn(async () => ({
        id: 'usr_emoji',
        authUid: 'auth_emoji',
        username: 'emoji_user',
        name: 'Deniz Kaya',
        email: 'emoji@example.com',
        role: 'athlete',
        status: 'approved',
        level: 'Orta Seviye',
        gender: 'Belirtilmedi',
        avatar: '🔥💪',
        mustChangePassword: false,
      })),
      getUserRoleCached: vi.fn(async () => ({ role: 'athlete' as const, appUid: 'usr_emoji' })),
    });

    const firstRender = renderProfile({
      repository: emojiRepo,
      initialUser: { uid: 'auth_emoji', email: 'emoji@example.com', displayName: 'Deniz Kaya' },
    });

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'Deniz Kaya' })).toBeInTheDocument();
    });

    expect(screen.getByText('DK')).toBeInTheDocument();
    expect(firstRender.container.textContent ?? '').not.toMatch(PICTOGRAPHIC_RE);
    firstRender.unmount();

    const emptyNameEmojiRepo = createFakeRepository({
      getUserProfileDoc: vi.fn(async () => ({
        id: 'usr_emoji2',
        authUid: 'auth_emoji2',
        username: 'emoji_user2',
        name: '🔥💪',
        email: 'emoji2@example.com',
        role: 'athlete',
        status: 'approved',
        level: 'Orta Seviye',
        gender: 'Belirtilmedi',
        avatar: '🔥💪',
        mustChangePassword: false,
      })),
      getUserRoleCached: vi.fn(async () => ({ role: 'athlete' as const, appUid: 'usr_emoji2' })),
    });

    const secondRender = renderProfile({
      repository: emptyNameEmojiRepo,
      initialUser: { uid: 'auth_emoji2', email: 'emoji2@example.com', displayName: '🔥💪' },
    });

    await waitFor(() => {
      expect(screen.getByText('SP')).toBeInTheDocument();
    });
    expect(screen.getByText('SP')).toBeInTheDocument();
  });
});
