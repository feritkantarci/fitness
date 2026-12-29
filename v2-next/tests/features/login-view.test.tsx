// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import React from 'react';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppShell } from '@/components/shell/AppShell';
import type { AuthUserIdentity } from '@/data/firebase/auth-repository';
import {
  AuthProvider,
  type AuthContextRepository,
} from '@/features/auth/AuthContext';
import { AuthGate } from '@/features/auth/AuthGate';
import { LoginView } from '@/features/auth/LoginView';

const routerPushMock = vi.fn();
const routerReplaceMock = vi.fn();

vi.mock('next/navigation', () => ({
  useRouter: () => ({
    push: routerPushMock,
    replace: routerReplaceMock,
  }),
}));

const PICTOGRAPHIC_RE = /\p{Extended_Pictographic}/u;

beforeEach(() => {
  routerPushMock.mockClear();
  routerReplaceMock.mockClear();
});

afterEach(() => {
  cleanup();
});

function createFakeRepository(
  overrides: Partial<AuthContextRepository> = {}
): AuthContextRepository {
  return {
    signInWithCredentials: vi.fn(async () => ({
      status: 'invalid_credentials' as const,
      message: 'Kullanıcı adı veya şifre hatalı.',
    })),
    signInWithGoogle: vi.fn(async () => ({
      status: 'pending_approval' as const,
      authUid: 'g-1',
      appUid: 'usr_g1',
      email: 'sporcu@example.com',
      username: 'sporcu',
      name: 'Ayşe Yılmaz',
      message: 'Başvurunuz alındı. Hesabınız yönetici onayı bekliyor.',
    })),
    registerAthleteApplication: vi.fn(async () => ({
      ok: true,
      status: 'pending' as const,
    })),
    requestPasswordReset: vi.fn(async () => ({ ok: true })),
    upgradeCurrentPassword: vi.fn(async () => ({ ok: true })),
    getUserRoleCached: vi.fn(async () => null),
    getUserProfileDoc: vi.fn(async () => null),
    updateOwnProfile: vi.fn(async () => ({ ok: true })),
    signOutCurrentUser: vi.fn(async () => {}),
    clearRoleCache: vi.fn(),
    ...overrides,
  };
}

function renderWithAuth(
  ui: React.ReactNode,
  options: {
    repository?: AuthContextRepository;
    initialUser?: AuthUserIdentity | null;
  } = {}
) {
  const repository = options.repository ?? createFakeRepository();
  const initialUser = options.initialUser ?? null;

  const subscribeAuthState = (onUser: (user: AuthUserIdentity | null) => void) => {
    queueMicrotask(() => {
      onUser(initialUser);
    });
    return () => {};
  };

  const result = render(
    <AuthProvider
      repository={repository}
      subscribeAuthState={subscribeAuthState}
      getCurrentAuthUser={() => initialUser}
      storage={null}
    >
      {ui}
    </AuthProvider>
  );

  return { ...result, repository };
}

describe('LoginView and AuthGate', () => {
  it('switches between Giriş Yap, Kayıt Ol, and Şifremi Unuttum modes without emojis', async () => {
    const repository = createFakeRepository();
    const { container } = renderWithAuth(<LoginView />, { repository });

    await waitFor(() => {
      expect(screen.getByRole('tab', { name: 'Giriş Yap' })).toHaveAttribute(
        'aria-selected',
        'true'
      );
    });

    expect(screen.getByLabelText('Kullanıcı Adı veya E-posta')).toBeInTheDocument();
    expect(screen.getByLabelText('Şifre')).toBeInTheDocument();
    expect(container.textContent ?? '').not.toMatch(PICTOGRAPHIC_RE);

    fireEvent.click(screen.getByRole('tab', { name: 'Kayıt Ol' }));
    expect(screen.getByRole('tab', { name: 'Kayıt Ol' })).toHaveAttribute(
      'aria-selected',
      'true'
    );
    expect(screen.getByLabelText('Ad Soyad')).toBeInTheDocument();
    expect(screen.getByLabelText('Kullanıcı Adı')).toBeInTheDocument();
    expect(screen.getByLabelText('E-posta')).toBeInTheDocument();
    expect(screen.getByLabelText('Şifre')).toBeInTheDocument();
    expect(screen.getByLabelText('Şifre Tekrar')).toBeInTheDocument();
    expect(container.textContent ?? '').not.toMatch(PICTOGRAPHIC_RE);

    fireEvent.click(screen.getByRole('tab', { name: 'Giriş Yap' }));
    fireEvent.click(screen.getByRole('button', { name: 'Şifremi Unuttum' }));
    expect(screen.getByRole('heading', { name: 'Şifre Sıfırlama' })).toBeInTheDocument();
    expect(container.textContent ?? '').not.toMatch(PICTOGRAPHIC_RE);

    fireEvent.change(screen.getByLabelText('Kullanıcı Adı veya E-posta'), {
      target: { value: 'ayse@example.com' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Bağlantı Gönder' }));

    await waitFor(() => {
      expect(repository.requestPasswordReset).toHaveBeenCalledWith('ayse@example.com');
      expect(screen.getByRole('status')).toHaveTextContent(
        'Şifre sıfırlama bağlantısı e-posta adresinize gönderildi.'
      );
    });
  });

  it('triggers signInWithGoogle when clicking Google ile Giriş Yap', async () => {
    const repository = createFakeRepository();
    const { container } = renderWithAuth(<LoginView />, { repository });

    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Google ile Giriş Yap' })).toBeEnabled();
    });

    fireEvent.click(screen.getByRole('button', { name: 'Google ile Giriş Yap' }));

    await waitFor(() => {
      expect(repository.signInWithGoogle).toHaveBeenCalledTimes(1);
      expect(screen.getByRole('heading', { name: 'Onay Bekleniyor' })).toBeInTheDocument();
    });
    expect(container.textContent ?? '').not.toMatch(PICTOGRAPHIC_RE);
  });

  it('blocks weak passwords, personal tokens, mismatched confirmation, and reserved admin username before calling register', async () => {
    const repository = createFakeRepository();
    renderWithAuth(<LoginView initialMode="register" />, { repository });

    await waitFor(() => {
      expect(screen.getByLabelText('Ad Soyad')).toBeInTheDocument();
    });

    // Reserved username 'admin'
    fireEvent.change(screen.getByLabelText('Ad Soyad'), { target: { value: 'Ahmet Demir' } });
    fireEvent.change(screen.getByLabelText('Kullanıcı Adı'), { target: { value: 'admin' } });
    fireEvent.change(screen.getByLabelText('E-posta'), {
      target: { value: 'ahmet@example.com' },
    });
    fireEvent.change(screen.getByLabelText('Şifre'), { target: { value: 'Kuvvetli!99' } });
    fireEvent.change(screen.getByLabelText('Şifre Tekrar'), {
      target: { value: 'Kuvvetli!99' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Başvuru Gönder' }));

    expect(screen.getByRole('alert')).toHaveTextContent(/kullanıcı adı/i);
    expect(repository.registerAthleteApplication).not.toHaveBeenCalled();

    // Weak common password
    fireEvent.change(screen.getByLabelText('Kullanıcı Adı'), { target: { value: 'ahmet.d' } });
    fireEvent.change(screen.getByLabelText('Şifre'), { target: { value: '12345678' } });
    fireEvent.change(screen.getByLabelText('Şifre Tekrar'), { target: { value: '12345678' } });
    fireEvent.click(screen.getByRole('button', { name: 'Başvuru Gönder' }));

    expect(screen.getByRole('alert')).toHaveTextContent(/harf ve 1 rakam|kolay|yaygın/i);
    expect(repository.registerAthleteApplication).not.toHaveBeenCalled();

    // Contains username / first name
    fireEvent.change(screen.getByLabelText('Şifre'), { target: { value: 'Ahmet2026!' } });
    fireEvent.change(screen.getByLabelText('Şifre Tekrar'), { target: { value: 'Ahmet2026!' } });
    fireEvent.click(screen.getByRole('button', { name: 'Başvuru Gönder' }));

    expect(screen.getByRole('alert')).toHaveTextContent(/kullanıcı adınız, isminiz/i);
    expect(repository.registerAthleteApplication).not.toHaveBeenCalled();

    // Password mismatch
    fireEvent.change(screen.getByLabelText('Şifre'), { target: { value: 'DemirKuvvet!9' } });
    fireEvent.change(screen.getByLabelText('Şifre Tekrar'), {
      target: { value: 'BaskaSifre!9' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Başvuru Gönder' }));

    expect(screen.getByRole('alert')).toHaveTextContent('Girilen şifreler eşleşmiyor.');
    expect(repository.registerAthleteApplication).not.toHaveBeenCalled();

    // Valid strong submission succeeds
    fireEvent.change(screen.getByLabelText('Şifre'), { target: { value: 'Celik!2026x' } });
    fireEvent.change(screen.getByLabelText('Şifre Tekrar'), {
      target: { value: 'Celik!2026x' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Başvuru Gönder' }));

    await waitFor(() => {
      expect(repository.registerAthleteApplication).toHaveBeenCalledWith({
        name: 'Ahmet Demir',
        username: 'ahmet.d',
        email: 'ahmet@example.com',
        password: 'Celik!2026x',
      });
      expect(screen.getByRole('heading', { name: 'Onay Bekleniyor' })).toBeInTheDocument();
    });
  });

  it('blocks app entry on pending_approval and rejected states inside AuthGate', async () => {
    const pendingRepo = createFakeRepository({
      getUserProfileDoc: vi.fn(async () => ({
        id: 'usr_p1',
        email: 'bekleyen@example.com',
        username: 'bekleyen',
        name: 'Mehmet Kaya',
        status: 'pending',
      })),
    });

    const { container, unmount } = renderWithAuth(
      <AuthGate>
        <div>Gizli İçerik</div>
      </AuthGate>,
      {
        repository: pendingRepo,
        initialUser: { uid: 'fb-p1', email: 'bekleyen@example.com' },
      }
    );

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'Onay Bekleniyor' })).toBeInTheDocument();
    });
    expect(screen.queryByText('Gizli İçerik')).not.toBeInTheDocument();
    expect(screen.getByText(/yönetici onayı bekliyor/i)).toBeInTheDocument();
    expect(container.textContent ?? '').not.toMatch(PICTOGRAPHIC_RE);
    unmount();

    const rejectedRepo = createFakeRepository({
      getUserProfileDoc: vi.fn(async () => ({
        id: 'usr_r1',
        email: 'red@example.com',
        username: 'redkullanici',
        name: 'Deniz Ak',
        status: 'rejected',
      })),
    });

    const rejectedRender = renderWithAuth(
      <AuthGate>
        <div>Gizli İçerik</div>
      </AuthGate>,
      {
        repository: rejectedRepo,
        initialUser: { uid: 'fb-r1', email: 'red@example.com' },
      }
    );

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'Başvuru Reddedildi' })).toBeInTheDocument();
    });
    expect(screen.queryByText('Gizli İçerik')).not.toBeInTheDocument();
    expect(rejectedRender.container.textContent ?? '').not.toMatch(PICTOGRAPHIC_RE);
  });

  it('renders mandatory password upgrade form when needs_password_upgrade and unlocks after strong update', async () => {
    const repository = createFakeRepository({
      getUserProfileDoc: vi.fn(async () => ({
        id: 'usr_u1',
        email: 'eski@example.com',
        username: 'eskisporcu',
        name: 'Ali Veli',
        status: 'approved',
        mustChangePassword: true,
      })),
      getUserRoleCached: vi.fn(async () => ({ role: 'athlete' as const, appUid: 'usr_u1' })),
    });

    const { container } = renderWithAuth(
      <AuthGate>
        <div>Korumalı Stüdyo</div>
      </AuthGate>,
      {
        repository,
        initialUser: { uid: 'fb-u1', email: 'eski@example.com' },
      }
    );

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'Şifre Yenileme' })).toBeInTheDocument();
    });
    expect(screen.queryByText('Korumalı Stüdyo')).not.toBeInTheDocument();
    expect(container.textContent ?? '').not.toMatch(PICTOGRAPHIC_RE);

    // Weak password rejected locally
    fireEvent.change(screen.getByLabelText('Yeni Şifre'), { target: { value: '123456' } });
    fireEvent.change(screen.getByLabelText('Yeni Şifre Tekrar'), { target: { value: '123456' } });
    fireEvent.click(screen.getByRole('button', { name: 'Şifreyi Güncelle' }));

    expect(screen.getByRole('alert')).toHaveTextContent(/en az 8 karakter/i);
    expect(repository.upgradeCurrentPassword).not.toHaveBeenCalled();

    // Strong password upgrades and unlocks protected content
    fireEvent.change(screen.getByLabelText('Yeni Şifre'), { target: { value: 'YeniGuc!2026z' } });
    fireEvent.change(screen.getByLabelText('Yeni Şifre Tekrar'), {
      target: { value: 'YeniGuc!2026z' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Şifreyi Güncelle' }));

    await waitFor(() => {
      expect(repository.upgradeCurrentPassword).toHaveBeenCalledWith('YeniGuc!2026z', {
        username: 'eskisporcu',
        name: 'Ali Veli',
        email: 'eski@example.com',
      });
      expect(screen.getByText('Korumalı Stüdyo')).toBeInTheDocument();
    });
  });

  it('renders signed_out prompt with /login link inside AuthGate without emojis', async () => {
    const { container } = renderWithAuth(
      <AuthGate title="Antrenman Stüdyosu">
        <div>Gizli Stüdyo</div>
      </AuthGate>
    );

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'Antrenman Stüdyosu' })).toBeInTheDocument();
    });
    const loginLink = screen.getByRole('link', { name: 'Giriş Yap' });
    expect(loginLink).toHaveAttribute('href', '/login');
    expect(screen.queryByText('Gizli Stüdyo')).not.toBeInTheDocument();
    expect(container.textContent ?? '').not.toMatch(PICTOGRAPHIC_RE);
  });

  it('submits credentials via signIn and displays error feedback on failure', async () => {
    const repository = createFakeRepository({
      signInWithCredentials: vi.fn(async () => ({
        status: 'invalid_credentials' as const,
        message: 'Kullanıcı adı veya şifre hatalı.',
      })),
    });

    renderWithAuth(<LoginView />, { repository });

    await waitFor(() => {
      expect(screen.getByLabelText('Kullanıcı Adı veya E-posta')).toBeInTheDocument();
    });

    fireEvent.change(screen.getByLabelText('Kullanıcı Adı veya E-posta'), {
      target: { value: 'sporcu' },
    });
    fireEvent.change(screen.getByLabelText('Şifre'), {
      target: { value: 'Yanlis!123' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Giriş Yap' }));

    await waitFor(() => {
      expect(repository.signInWithCredentials).toHaveBeenCalledWith('sporcu', 'Yanlis!123');
      expect(screen.getByRole('alert')).toHaveTextContent('Kullanıcı adı veya şifre hatalı.');
    });
  });

  it('signs out and navigates to /login?mode=register when clicking Tekrar Başvur inside AuthGate', async () => {
    const signOutCurrentUser = vi.fn(async () => {});
    const rejectedRepo = createFakeRepository({
      signOutCurrentUser,
      getUserProfileDoc: vi.fn(async () => ({
        id: 'usr_r2',
        email: 'red2@example.com',
        username: 'red2',
        name: 'Deniz Ak',
        status: 'rejected',
      })),
    });

    renderWithAuth(
      <AuthGate>
        <div>Gizli İçerik</div>
      </AuthGate>,
      {
        repository: rejectedRepo,
        initialUser: { uid: 'fb-r2', email: 'red2@example.com' },
      }
    );

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'Başvuru Reddedildi' })).toBeInTheDocument();
    });

    signOutCurrentUser.mockClear();
    fireEvent.click(screen.getByRole('button', { name: 'Tekrar Başvur' }));

    await waitFor(() => {
      expect(signOutCurrentUser).toHaveBeenCalledTimes(1);
      expect(routerPushMock).toHaveBeenCalledWith('/login?mode=register');
    });
  });

  it('signs out and navigates to /login when clicking Giriş Ekranına Dön from pending_approval inside AuthGate', async () => {
    const signOutCurrentUser = vi.fn(async () => {});
    const pendingRepo = createFakeRepository({
      signOutCurrentUser,
      getUserProfileDoc: vi.fn(async () => ({
        id: 'usr_p2',
        email: 'bekleyen2@example.com',
        username: 'bekleyen2',
        name: 'Ece Yılmaz',
        status: 'pending',
      })),
    });

    renderWithAuth(
      <AuthGate>
        <div>Gizli İçerik</div>
      </AuthGate>,
      {
        repository: pendingRepo,
        initialUser: { uid: 'fb-p2', email: 'bekleyen2@example.com' },
      }
    );

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'Onay Bekleniyor' })).toBeInTheDocument();
    });

    signOutCurrentUser.mockClear();
    fireEvent.click(screen.getByRole('button', { name: 'Giriş Ekranına Dön' }));

    await waitFor(() => {
      expect(signOutCurrentUser).toHaveBeenCalledTimes(1);
      expect(routerPushMock).toHaveBeenCalledWith('/login');
    });
  });

  it('truncates AppShell subtitle cleanly and caps authenticated admin header link at mobile width', async () => {
    const adminRepo = createFakeRepository({
      getUserProfileDoc: vi.fn(async () => ({
        id: 'usr_admin_1',
        email: 'admin@example.com',
        username: 'yonetici',
        name: 'Abdurrahman Uzunisimsoyisim',
        status: 'approved',
      })),
      getUserRoleCached: vi.fn(async () => ({ role: 'admin' as const, appUid: 'usr_admin_1' })),
    });

    const { container } = renderWithAuth(
      <AppShell activeTab="library">
        <div>İçerik</div>
      </AppShell>,
      {
        repository: adminRepo,
        initialUser: { uid: 'fb-admin-1', email: 'admin@example.com' },
      }
    );

    await waitFor(() => {
      expect(screen.getByRole('link', { name: /Abdurrahman Uzunisimsoyisim/ })).toBeInTheDocument();
    });

    const header = container.querySelector('header');
    expect(header).not.toBeNull();
    const brand = screen.getByText('ÇELİK KODU');
    const subtitle = screen.getByText('KÜTÜPHANE • v2');
    const accountLink = container.querySelector('header [data-header-action="account"]');

    expect(brand.className).toContain('shrink-0');
    expect(subtitle.className).toContain('min-w-0');
    expect(subtitle.className).toContain('truncate');
    expect(accountLink?.className).toContain('max-w-[96px]');
    expect(screen.getByText('Yönetici')).toHaveClass('sr-only');
    expect(header?.textContent ?? '').not.toMatch(PICTOGRAPHIC_RE);
  });
});
