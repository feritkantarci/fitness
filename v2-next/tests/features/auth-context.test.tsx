// @vitest-environment jsdom
import React from 'react';
import { act, renderHook, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { AuthUserIdentity } from '@/data/firebase/auth-repository';
import type { DeviceKeysStorage } from '@/data/local/device-keys';
import {
  AuthProvider,
  useAuth,
  type AuthContextRepository,
} from '@/features/auth/AuthContext';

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

function createDeferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason?: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

function createFakeRepository(
  overrides: Partial<AuthContextRepository> = {}
): AuthContextRepository {
  return {
    signInWithCredentials: vi.fn(async () => ({
      status: 'invalid_credentials' as const,
      message: 'Kullanıcı adı veya şifre hatalı.',
    })),
    signInWithGoogle: vi.fn(async () => ({
      status: 'error' as const,
      message: 'Google girişi iptal edildi.',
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

function createAuthHarness(options: {
  repository?: AuthContextRepository;
  storage?: DeviceKeysStorage | null;
  initialCurrentUser?: AuthUserIdentity | null;
} = {}) {
  let listener: ((user: AuthUserIdentity | null) => void) | null = null;
  let currentUser: AuthUserIdentity | null = options.initialCurrentUser ?? null;
  const unsubscribe = vi.fn();

  const subscribeAuthState = (
    onUser: (user: AuthUserIdentity | null) => void
  ): (() => void) => {
    listener = onUser;
    return unsubscribe;
  };

  const emitAuth = async (user: AuthUserIdentity | null) => {
    currentUser = user;
    await act(async () => {
      listener?.(user);
    });
  };

  const repository = options.repository ?? createFakeRepository();
  const storage = options.storage === undefined ? createMemoryStorage() : options.storage;

  const wrapper = ({ children }: { children: React.ReactNode }) => (
    <AuthProvider
      repository={repository}
      subscribeAuthState={subscribeAuthState}
      getCurrentAuthUser={() => currentUser}
      storage={storage}
    >
      {children}
    </AuthProvider>
  );

  const hook = renderHook(() => useAuth(), { wrapper });

  return {
    ...hook,
    emitAuth,
    repository,
    storage,
    unsubscribe,
    setCurrentUser: (next: AuthUserIdentity | null) => {
      currentUser = next;
    },
  };
}

describe('AuthContext (T70 cross-user reset & session gating)', () => {
  beforeEach(() => {
    vi.stubEnv('NEXT_PUBLIC_WRITE_GUARD_MODE', 'allowlist');
    vi.stubEnv('NEXT_PUBLIC_CLOUD_WRITE_ALLOWLIST', 'usr_admin_a');
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it('starts in loading, transitions to signed_out on null auth event, and fails closed on isAdmin/isShadowMode', async () => {
    const { result, emitAuth } = createAuthHarness();

    expect(result.current.status).toBe('loading');
    expect(result.current.user).toBeNull();
    expect(result.current.isAdmin).toBe(false);
    expect(result.current.isShadowMode).toBe(true);
    expect(result.current.deviceKeys).toEqual({
      geminiApiKey: '',
      tredictToken: '',
      intervalsToken: '',
      hasLegacyWatchVault: false,
    });

    await emitAuth(null);

    expect(result.current.status).toBe('signed_out');
    expect(result.current.isAdmin).toBe(false);
    expect(result.current.isShadowMode).toBe(true);
  });

  it('wipes User A profile, isAdmin, deviceKeys, and role cache immediately on switch to User B (T70)', async () => {
    const storage = createMemoryStorage({
      celik_kodu_gemini_api_key_usr_admin_a: 'AIzaAdminKey',
      celik_garmin_tredict_token_usr_admin_a: 'tr_admin',
      celik_kodu_gemini_api_key_usr_athlete_b: 'AIzaAthleteKey',
      celik_garmin_intervals_token_usr_athlete_b: 'iv_athlete',
    });

    const userBProfileDeferred = createDeferred<Record<string, unknown> | null>();
    const repo = createFakeRepository({
      getUserRoleCached: vi.fn(async (authUid: string) => {
        if (authUid === 'fb_a') return { role: 'admin' as const, appUid: 'usr_admin_a' };
        if (authUid === 'fb_b') return { role: 'athlete' as const, appUid: 'usr_athlete_b' };
        return null;
      }),
      getUserProfileDoc: vi.fn(async (authUid) => {
        if (authUid === 'fb_a') {
          return {
            id: 'usr_admin_a',
            authUid: 'fb_a',
            email: 'admin@example.com',
            username: 'admin.k',
            name: 'Yönetici A',
            role: 'admin',
            status: 'approved',
            level: 'İleri',
            gender: 'Erkek',
            avatar: 'YA',
            mustChangePassword: false,
          };
        }
        return userBProfileDeferred.promise;
      }),
    });

    const { result, emitAuth } = createAuthHarness({ repository: repo, storage });

    await emitAuth({ uid: 'fb_a', email: 'admin@example.com' });
    await waitFor(() => expect(result.current.status).toBe('authenticated'));

    expect(result.current.user).toEqual({
      authUid: 'fb_a',
      appUid: 'usr_admin_a',
      email: 'admin@example.com',
      username: 'admin.k',
      name: 'Yönetici A',
      role: 'admin',
      status: 'approved',
      level: 'İleri',
      gender: 'Erkek',
      avatar: 'YA',
      mustChangePassword: false,
    });
    expect(result.current.isAdmin).toBe(true);
    expect(result.current.isShadowMode).toBe(false);
    expect(result.current.deviceKeys).toEqual({
      geminiApiKey: 'AIzaAdminKey',
      tredictToken: 'tr_admin',
      intervalsToken: '',
      hasLegacyWatchVault: false,
    });

    // Switch directly to User B while User B's profile read is still pending.
    await emitAuth({ uid: 'fb_b', email: 'sporcu.b@example.com' });

    // ZERO state from User A may remain while User B is loading!
    expect(result.current.status).toBe('loading');
    expect(result.current.user).toBeNull();
    expect(result.current.isAdmin).toBe(false);
    expect(result.current.isShadowMode).toBe(true);
    expect(result.current.authError).toBeNull();
    expect(result.current.deviceKeys).toEqual({
      geminiApiKey: '',
      tredictToken: '',
      intervalsToken: '',
      hasLegacyWatchVault: false,
    });
    expect(repo.clearRoleCache).toHaveBeenCalledWith('fb_a');

    // Now resolve User B (non-allowlisted athlete, claiming role: 'admin' in profileDoc must fail closed!).
    await act(async () => {
      userBProfileDeferred.resolve({
        id: 'usr_athlete_b',
        authUid: 'fb_b',
        email: 'sporcu.b@example.com',
        username: 'sporcu.b',
        name: 'Sporcu B',
        role: 'admin',
        status: 'approved',
        level: 'Orta',
        gender: 'Kadın',
        avatar: 'SB',
        mustChangePassword: false,
      });
    });

    await waitFor(() => expect(result.current.status).toBe('authenticated'));
    expect(result.current.user?.appUid).toBe('usr_athlete_b');
    expect(result.current.user?.role).toBe('athlete');
    expect(result.current.isAdmin).toBe(false);
    expect(result.current.isShadowMode).toBe(true);
    expect(result.current.deviceKeys).toEqual({
      geminiApiKey: 'AIzaAthleteKey',
      tredictToken: '',
      intervalsToken: 'iv_athlete',
      hasLegacyWatchVault: false,
    });

    // Sign out wipes User B immediately.
    await act(async () => {
      await result.current.signOut();
    });
    expect(result.current.status).toBe('signed_out');
    expect(result.current.user).toBeNull();
    expect(result.current.isAdmin).toBe(false);
    expect(result.current.isShadowMode).toBe(true);
    expect(result.current.deviceKeys).toEqual({
      geminiApiKey: '',
      tredictToken: '',
      intervalsToken: '',
      hasLegacyWatchVault: false,
    });
    expect(repo.clearRoleCache).toHaveBeenCalledWith();
    expect(repo.signOutCurrentUser).toHaveBeenCalledTimes(1);
  });

  it('drops stale out-of-order profile hydration when a newer user event arrives', async () => {
    const slowB = createDeferred<Record<string, unknown> | null>();
    const repo = createFakeRepository({
      getUserRoleCached: vi.fn(async (authUid: string) => ({
        role: (authUid === 'fb_c' ? 'admin' : 'athlete') as 'admin' | 'athlete',
        appUid: authUid === 'fb_c' ? 'usr_admin_a' : 'usr_b',
      })),
      getUserProfileDoc: vi.fn(async (authUid) => {
        if (authUid === 'fb_b') return slowB.promise;
        return {
          id: 'usr_admin_a',
          authUid: 'fb_c',
          email: 'c@example.com',
          username: 'user.c',
          name: 'User C',
          status: 'approved',
          mustChangePassword: false,
        };
      }),
    });

    const { result, emitAuth } = createAuthHarness({ repository: repo });

    await emitAuth({ uid: 'fb_b', email: 'b@example.com' });
    await emitAuth({ uid: 'fb_c', email: 'c@example.com' });
    await waitFor(() => expect(result.current.status).toBe('authenticated'));
    expect(result.current.user?.authUid).toBe('fb_c');

    // Late resolution for User B must be ignored.
    await act(async () => {
      slowB.resolve({
        id: 'usr_b',
        authUid: 'fb_b',
        email: 'b@example.com',
        username: 'user.b',
        name: 'User B',
        status: 'approved',
        mustChangePassword: false,
      });
    });

    expect(result.current.user?.authUid).toBe('fb_c');
    expect(result.current.isAdmin).toBe(true);
  });

  it('routes pending_approval and rejected cleanly on signIn even when auth emits trailing null', async () => {
    const storage = createMemoryStorage({
      celik_kodu_gemini_api_key_usr_pending: 'AIzaShouldNotLoad',
    });
    const repo = createFakeRepository({
      signInWithCredentials: vi.fn(async (identifier) => {
        if (identifier === 'bekleyen') {
          return {
            status: 'pending_approval' as const,
            appUid: 'usr_pending',
            authUid: 'fb_p',
            email: 'p@example.com',
            username: 'bekleyen',
            name: 'Bekleyen',
            message: 'Hesabınız yönetici onayı bekliyor.',
          };
        }
        return {
          status: 'rejected' as const,
          appUid: 'usr_rejected',
          authUid: 'fb_r',
          email: 'r@example.com',
          username: 'reddedilen',
          name: 'Reddedilen',
          canReapply: true as const,
          message: 'Başvurunuz onaylanmadı.',
        };
      }),
    });

    const { result, emitAuth } = createAuthHarness({ repository: repo, storage });
    await emitAuth(null);

    await act(async () => {
      await result.current.signIn('bekleyen', 'StrongPass9');
    });
    // Trailing signOut emitted by authRepository must not wipe pending_approval.
    await emitAuth(null);

    expect(result.current.status).toBe('pending_approval');
    expect(result.current.user?.status).toBe('pending');
    expect(result.current.isAdmin).toBe(false);
    expect(result.current.isShadowMode).toBe(true);
    expect(result.current.authError).toBe('Hesabınız yönetici onayı bekliyor.');
    expect(result.current.deviceKeys.geminiApiKey).toBe('');

    await act(async () => {
      await result.current.signIn('reddedilen', 'StrongPass9');
    });
    await emitAuth(null);

    expect(result.current.status).toBe('rejected');
    expect(result.current.user?.status).toBe('rejected');
    expect(result.current.isAdmin).toBe(false);
    expect(result.current.isShadowMode).toBe(true);
    expect(result.current.authError).toBe('Başvurunuz onaylanmadı.');
    expect(result.current.deviceKeys.geminiApiKey).toBe('');
  });

  it('gates admin and deviceKeys during needs_password_upgrade and unlocks after upgradePassword', async () => {
    const storage = createMemoryStorage({
      celik_kodu_gemini_api_key_usr_admin_a: 'AIzaLockedUntilUpgrade',
    });
    const repo = createFakeRepository({
      signInWithCredentials: vi.fn(async () => ({
        status: 'needs_password_upgrade' as const,
        appUid: 'usr_admin_a',
        authUid: 'fb_a',
        email: 'admin@example.com',
        role: 'admin' as const,
        username: 'admin.k',
        name: 'Yönetici A',
        message: 'Devam etmek için geçici şifrenizi yenilemeniz gerekiyor.',
      })),
      getUserProfileDoc: vi.fn(async () => ({
        id: 'usr_admin_a',
        authUid: 'fb_a',
        email: 'admin@example.com',
        username: 'admin.k',
        name: 'Yönetici A',
        status: 'approved',
        level: 'İleri',
        gender: 'Erkek',
        avatar: 'YA',
        mustChangePassword: true,
      })),
      upgradeCurrentPassword: vi.fn(async () => ({ ok: true })),
    });

    const { result, emitAuth } = createAuthHarness({ repository: repo, storage });
    await emitAuth(null);

    await act(async () => {
      await result.current.signIn('admin.k', 'TempPass9');
    });

    expect(result.current.status).toBe('needs_password_upgrade');
    expect(result.current.isAdmin).toBe(false);
    expect(result.current.user?.mustChangePassword).toBe(true);
    expect(result.current.deviceKeys.geminiApiKey).toBe('');
    expect(result.current.isShadowMode).toBe(false);

    await act(async () => {
      const res = await result.current.upgradePassword('NewStrongPass!9');
      expect(res.ok).toBe(true);
    });

    expect(result.current.status).toBe('authenticated');
    expect(result.current.user?.mustChangePassword).toBe(false);
    expect(result.current.isAdmin).toBe(true);
    expect(result.current.deviceKeys.geminiApiKey).toBe('AIzaLockedUntilUpgrade');
  });

  it('supports saveLocalDeviceKeys, clearLocalDeviceKeys, updateProfile, and ignores forbidden profile fields', async () => {
    const storage = createMemoryStorage({
      celik_kodu_gemini_api_key_usr_admin_a: 'AIzaLegacy',
    });
    const repo = createFakeRepository({
      getUserRoleCached: vi.fn(async () => ({ role: 'athlete' as const, appUid: 'usr_admin_a' })),
      getUserProfileDoc: vi.fn(async () => ({
        id: 'usr_admin_a',
        authUid: 'fb_a',
        email: 'u@example.com',
        username: 'sporcu.a',
        name: 'Sporcu A',
        status: 'approved',
        level: 'Başlangıç',
        gender: 'Erkek',
        avatar: 'SA',
        mustChangePassword: false,
      })),
      updateOwnProfile: vi.fn(async () => ({ ok: true })),
    });

    const { result, emitAuth } = createAuthHarness({ repository: repo, storage });

    // No-op when signed out.
    await emitAuth(null);
    act(() => {
      result.current.saveLocalDeviceKeys({ geminiApiKey: 'AIzaShouldIgnore' });
    });
    expect(storage.store.size).toBe(1);

    await emitAuth({ uid: 'fb_a', email: 'u@example.com' });
    await waitFor(() => expect(result.current.status).toBe('authenticated'));

    act(() => {
      result.current.saveLocalDeviceKeys({ geminiApiKey: 'AIzaUpdated', tredictToken: 'tr_u' });
    });
    expect(result.current.deviceKeys.geminiApiKey).toBe('AIzaUpdated');
    expect(result.current.deviceKeys.tredictToken).toBe('tr_u');
    expect(storage.getItem('celik_kodu_gemini_api_key_usr_admin_a')).toBe('AIzaLegacy');

    act(() => {
      result.current.clearLocalDeviceKeys();
    });
    expect(result.current.deviceKeys).toEqual({
      geminiApiKey: '',
      tredictToken: '',
      intervalsToken: '',
      hasLegacyWatchVault: false,
    });
    expect(storage.getItem('celik_kodu_gemini_api_key_usr_admin_a')).toBe('AIzaLegacy');

    await act(async () => {
      const res = await result.current.updateProfile({
        name: 'Sporcu A Yeni',
        level: 'İleri',
        ...({ role: 'admin', status: 'rejected' } as Record<string, unknown>),
      });
      expect(res.ok).toBe(true);
    });
    expect(result.current.user?.name).toBe('Sporcu A Yeni');
    expect(result.current.user?.level).toBe('İleri');
    expect(result.current.user?.role).toBe('athlete');
    expect(result.current.user?.status).toBe('approved');
    expect(result.current.isAdmin).toBe(false);
  });

  it('re-hydrates and wipes privileges on refreshSession if role or status changed remotely', async () => {
    let remoteStatus = 'approved';
    let remoteRole: 'admin' | 'athlete' = 'admin';
    const repo = createFakeRepository({
      getUserRoleCached: vi.fn(async () => ({ role: remoteRole, appUid: 'usr_admin_a' })),
      getUserProfileDoc: vi.fn(async () => ({
        id: 'usr_admin_a',
        authUid: 'fb_a',
        email: 'a@example.com',
        username: 'admin.a',
        name: 'Admin A',
        status: remoteStatus,
        mustChangePassword: false,
      })),
    });

    const { result, emitAuth } = createAuthHarness({ repository: repo });
    await emitAuth({ uid: 'fb_a', email: 'a@example.com' });
    await waitFor(() => expect(result.current.isAdmin).toBe(true));

    remoteRole = 'athlete';
    await act(async () => {
      await result.current.refreshSession();
    });
    expect(result.current.isAdmin).toBe(false);
    expect(repo.clearRoleCache).toHaveBeenCalledWith('fb_a');

    remoteStatus = 'pending';
    await act(async () => {
      await result.current.refreshSession();
    });
    expect(result.current.status).toBe('pending_approval');
    expect(result.current.isAdmin).toBe(false);
    expect(result.current.isShadowMode).toBe(true);
  });

  it('prevents transient authenticated flash during register and rejects upgradePassword while pending/signed_out', async () => {
    const regDeferred = createDeferred<{ ok: boolean; status?: 'pending'; error?: string }>();
    const repo = createFakeRepository({
      registerAthleteApplication: vi.fn(() => regDeferred.promise),
      getUserRoleCached: vi.fn(async () => ({ role: 'admin' as const, appUid: 'usr_admin_a' })),
      getUserProfileDoc: vi.fn(async () => ({
        id: 'usr_admin_a',
        status: 'approved',
        mustChangePassword: false,
      })),
    });

    const { result, emitAuth } = createAuthHarness({ repository: repo });
    await emitAuth(null);

    let registerPromise!: Promise<{ ok: boolean; status?: 'pending'; error?: string }>;
    act(() => {
      registerPromise = result.current.register({
        name: 'Yeni Sporcu',
        username: 'yeni.sporcu',
        email: 'yeni@example.com',
        password: 'StrongPassword!9',
      });
    });

    // Firebase Auth momentarily fires onAuthStateChanged with the newly created user.
    await emitAuth({ uid: 'fb_new', email: 'yeni@example.com' });
    expect(result.current.status).toBe('loading');
    expect(result.current.isAdmin).toBe(false);

    await act(async () => {
      regDeferred.resolve({ ok: true, status: 'pending' });
      await registerPromise;
    });
    expect(result.current.status).toBe('pending_approval');
    expect(result.current.isAdmin).toBe(false);

    await act(async () => {
      const upgradeRes = await result.current.upgradePassword('AnotherPass!9');
      expect(upgradeRes.ok).toBe(false);
    });
    expect(repo.upgradeCurrentPassword).not.toHaveBeenCalled();
  });

  it('exposes requestPasswordReset errors without wiping an active authenticated session', async () => {
    const repo = createFakeRepository({
      getUserRoleCached: vi.fn(async () => ({ role: 'athlete' as const, appUid: 'usr_admin_a' })),
      getUserProfileDoc: vi.fn(async () => ({
        id: 'usr_admin_a',
        authUid: 'fb_a',
        email: 'a@example.com',
        username: 'sporcu.a',
        name: 'Sporcu A',
        status: 'approved',
        mustChangePassword: false,
      })),
      requestPasswordReset: vi.fn(async () => ({
        ok: false,
        error: 'E-posta bulunamadı.',
      })),
    });

    const { result, emitAuth } = createAuthHarness({ repository: repo });
    await emitAuth({ uid: 'fb_a', email: 'a@example.com' });
    await waitFor(() => expect(result.current.status).toBe('authenticated'));

    await act(async () => {
      const res = await result.current.requestPasswordReset('missing');
      expect(res.ok).toBe(false);
    });

    expect(result.current.status).toBe('authenticated');
    expect(result.current.user?.appUid).toBe('usr_admin_a');
    expect(result.current.authError).toBe('E-posta bulunamadı.');

    act(() => {
      result.current.clearAuthError();
    });
    expect(result.current.authError).toBeNull();
  });

  it('resolves cleanly to signed_out when Firebase services are unavailable with default subscription', async () => {
    const clientMod = await import('@/data/firebase/client');
    vi.spyOn(clientMod, 'getFirebaseServices').mockReturnValue(null);

    const wrapper = ({ children }: { children: React.ReactNode }) => (
      <AuthProvider>{children}</AuthProvider>
    );
    const { result } = renderHook(() => useAuth(), { wrapper });

    await waitFor(() => expect(result.current.status).toBe('signed_out'));
    expect(result.current.isAdmin).toBe(false);
    expect(result.current.isShadowMode).toBe(true);
  });

  it('signs out active Firebase session before signIn/signInWithGoogle/register to prevent desync on failure (Round 1 Finding 1)', async () => {
    const callOrder: string[] = [];
    const repo = createFakeRepository({
      getUserRoleCached: vi.fn(async () => ({ role: 'admin' as const, appUid: 'usr_admin_a' })),
      getUserProfileDoc: vi.fn(async () => ({
        id: 'usr_admin_a',
        authUid: 'fb_a',
        email: 'admin@example.com',
        username: 'admin.k',
        name: 'Yönetici A',
        status: 'approved',
        mustChangePassword: false,
      })),
      signOutCurrentUser: vi.fn(async () => {
        callOrder.push('signOut');
      }),
      signInWithCredentials: vi.fn(async () => {
        callOrder.push('signIn');
        return {
          status: 'invalid_credentials' as const,
          message: 'Kullanıcı adı veya şifre hatalı.',
        };
      }),
      signInWithGoogle: vi.fn(async () => {
        callOrder.push('google');
        return {
          status: 'error' as const,
          message: 'Google ile giriş iptal edildi.',
        };
      }),
      registerAthleteApplication: vi.fn(async () => {
        callOrder.push('register');
        return {
          ok: false,
          error: 'Bu e-posta adresi zaten kayıtlı.',
        };
      }),
    });

    const { result, emitAuth } = createAuthHarness({ repository: repo });

    // Start from active User A -> failing signIn must sign out User A first.
    await emitAuth({ uid: 'fb_a', email: 'admin@example.com' });
    await waitFor(() => expect(result.current.isAdmin).toBe(true));
    callOrder.length = 0;

    await act(async () => {
      await result.current.signIn('wrong', 'wrong');
    });
    expect(callOrder).toEqual(['signOut', 'signIn']);
    expect(result.current.status).toBe('signed_out');
    expect(result.current.user).toBeNull();
    expect(result.current.isAdmin).toBe(false);

    // Active User A -> canceled/failing signInWithGoogle must sign out User A first.
    await emitAuth({ uid: 'fb_a', email: 'admin@example.com' });
    await waitFor(() => expect(result.current.isAdmin).toBe(true));
    callOrder.length = 0;

    await act(async () => {
      await result.current.signInWithGoogle();
    });
    expect(callOrder).toEqual(['signOut', 'google']);
    expect(result.current.status).toBe('signed_out');
    expect(result.current.user).toBeNull();
    expect(result.current.isAdmin).toBe(false);

    // Active User A -> failing register must sign out User A first.
    await emitAuth({ uid: 'fb_a', email: 'admin@example.com' });
    await waitFor(() => expect(result.current.isAdmin).toBe(true));
    callOrder.length = 0;

    await act(async () => {
      await result.current.register({
        name: 'Deneme',
        username: 'deneme',
        email: 'd@example.com',
        password: 'StrongPassword!9',
      });
    });
    expect(callOrder).toEqual(['signOut', 'register']);
    expect(result.current.status).toBe('signed_out');
    expect(result.current.user).toBeNull();
    expect(result.current.isAdmin).toBe(false);
  });

  it('rejects blank name, strips unallowed fields, and merges concurrent updateProfile calls safely (Round 1 Finding 2)', async () => {
    const firstWrite = createDeferred<{ ok: boolean; error?: string }>();
    const secondWrite = createDeferred<{ ok: boolean; error?: string }>();
    let callCount = 0;

    const repo = createFakeRepository({
      getUserRoleCached: vi.fn(async () => ({ role: 'athlete' as const, appUid: 'usr_admin_a' })),
      getUserProfileDoc: vi.fn(async () => ({
        id: 'usr_admin_a',
        authUid: 'fb_a',
        email: 'u@example.com',
        username: 'sporcu.a',
        name: 'Sporcu A',
        status: 'approved',
        level: 'Başlangıç',
        gender: 'Erkek',
        avatar: 'SA',
        mustChangePassword: false,
      })),
      updateOwnProfile: vi.fn(async () => {
        callCount += 1;
        if (callCount === 1) return firstWrite.promise;
        if (callCount === 2) return secondWrite.promise;
        return { ok: true };
      }),
    });

    const { result, emitAuth } = createAuthHarness({ repository: repo });
    await emitAuth({ uid: 'fb_a', email: 'u@example.com' });
    await waitFor(() => expect(result.current.status).toBe('authenticated'));

    // Blank/whitespace name rejected locally without calling Firestore.
    await act(async () => {
      const res = await result.current.updateProfile({ name: '   ' });
      expect(res).toEqual({ ok: false, error: 'Ad Soyad boş bırakılamaz.' });
    });
    expect(repo.updateOwnProfile).not.toHaveBeenCalled();
    expect(result.current.user?.name).toBe('Sporcu A');
    expect(result.current.authError).toBe('Ad Soyad boş bırakılamaz.');

    // Unallowed/secret-only patch is dropped before calling Firestore.
    await act(async () => {
      const res = await result.current.updateProfile({
        mustChangePassword: true,
        ...({ role: 'admin', status: 'rejected', geminiApiKey: 'AIzaSecret' } as Record<string, unknown>),
      });
      expect(res).toEqual({ ok: true });
    });
    expect(repo.updateOwnProfile).not.toHaveBeenCalled();

    // Concurrent updates with mixed allowed/disallowed fields: strip disallowed & merge both.
    let p1!: Promise<{ ok: boolean; error?: string }>;
    let p2!: Promise<{ ok: boolean; error?: string }>;
    act(() => {
      p1 = result.current.updateProfile({
        name: '  Yeni   İsim  ',
        mustChangePassword: true,
        ...({ role: 'admin', geminiApiKey: 'AIzaDropMe' } as Record<string, unknown>),
      });
      p2 = result.current.updateProfile({
        level: '  İleri  ',
        avatar: '  Yİ ',
      });
    });

    expect(repo.updateOwnProfile).toHaveBeenNthCalledWith(1, 'fb_a', 'usr_admin_a', {
      name: 'Yeni İsim',
    });
    expect(repo.updateOwnProfile).toHaveBeenNthCalledWith(2, 'fb_a', 'usr_admin_a', {
      level: 'İleri',
      avatar: 'Yİ',
    });

    // Resolve out of order (second resolves before first).
    await act(async () => {
      secondWrite.resolve({ ok: true });
      await p2;
    });
    await act(async () => {
      firstWrite.resolve({ ok: true });
      await p1;
    });

    expect(result.current.user?.name).toBe('Yeni İsim');
    expect(result.current.user?.level).toBe('İleri');
    expect(result.current.user?.avatar).toBe('Yİ');
    expect(result.current.user?.role).toBe('athlete');
    expect(result.current.user?.mustChangePassword).toBe(false);
  });

  it('authenticates verified admin on reload even when user_profiles doc is missing, while non-admin fails closed', async () => {
    const storage = createMemoryStorage({
      celik_kodu_gemini_api_key_usr_admin_a: 'AIzaAdminNoProf',
    });
    const repo = createFakeRepository({
      getUserProfileDoc: vi.fn(async () => null),
      getUserRoleCached: vi.fn(async (authUid: string) =>
        authUid === 'fb_admin_noprof'
          ? { role: 'admin' as const, appUid: 'usr_admin_a' }
          : { role: 'athlete' as const, appUid: 'usr_ath_noprof' }
      ),
    });

    const { result, emitAuth } = createAuthHarness({ repository: repo, storage });

    await emitAuth({
      uid: 'fb_admin_noprof',
      email: 'Ferit.Admin@Example.com',
      displayName: 'Ferit Kantarci',
    });
    await waitFor(() => expect(result.current.status).toBe('authenticated'));
    expect(result.current.isAdmin).toBe(true);
    expect(result.current.user).toEqual({
      authUid: 'fb_admin_noprof',
      appUid: 'usr_admin_a',
      email: 'ferit.admin@example.com',
      username: 'ferit.admin',
      name: 'Ferit Kantarci',
      role: 'admin',
      status: 'approved',
      level: 'İleri Seviye',
      gender: 'Belirtilmedi',
      avatar: 'AD',
      mustChangePassword: false,
    });
    expect(result.current.deviceKeys.geminiApiKey).toBe('AIzaAdminNoProf');
    expect(repo.signOutCurrentUser).not.toHaveBeenCalled();

    // Non-admin with missing profile doc MUST fail closed to pending_approval and sign out.
    await emitAuth({ uid: 'fb_ath_noprof', email: 'ath@example.com', displayName: 'Ath' });
    await waitFor(() => expect(result.current.status).toBe('pending_approval'));
    expect(result.current.isAdmin).toBe(false);
    expect(result.current.user).toBeNull();
    expect(repo.signOutCurrentUser).toHaveBeenCalledTimes(1);
  });

  it('syncCurrentUserIdentity updates user in place without entering loading or signing out', async () => {
    const repo = createFakeRepository({
      getUserRoleCached: vi.fn(async () => ({ role: 'admin' as const, appUid: 'usr_admin_a' })),
      getUserProfileDoc: vi.fn(async () => ({
        id: 'usr_admin_a',
        authUid: 'fb_a',
        email: 'old@example.com',
        username: 'admin.old',
        name: 'Admin Eski',
        status: 'approved',
        mustChangePassword: false,
      })),
    });

    const { result, emitAuth } = createAuthHarness({ repository: repo });
    await emitAuth({ uid: 'fb_a', email: 'old@example.com' });
    await waitFor(() => expect(result.current.status).toBe('authenticated'));

    act(() => {
      result.current.syncCurrentUserIdentity({
        name: 'Admin Yeni',
        username: 'admin.yeni',
        email: 'new@example.com',
      });
    });

    expect(result.current.status).toBe('authenticated');
    expect(result.current.user?.name).toBe('Admin Yeni');
    expect(result.current.user?.username).toBe('admin.yeni');
    expect(result.current.user?.email).toBe('new@example.com');
    expect(repo.getUserProfileDoc).toHaveBeenCalledTimes(1);
    expect(repo.signOutCurrentUser).not.toHaveBeenCalled();
  });
});
