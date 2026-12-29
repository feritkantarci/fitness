import { describe, it, expect, vi } from 'vitest';
import {
  createAuthRepository,
  type AuthRepositoryDeps,
} from '@/data/firebase/auth-repository';
import { encodeUsernameAuthEmail } from '@/domain/auth/username-codec';

function createFakeAuthDeps(
  overrides: Partial<AuthRepositoryDeps> = {}
): {
  deps: AuthRepositoryDeps;
  store: {
    roles: Map<string, Record<string, unknown>>;
    profiles: Map<string, Record<string, unknown>>;
    usernames: Map<string, Record<string, unknown>>;
  };
  currentTime: { value: number };
} {
  const roles = new Map<string, Record<string, unknown>>();
  const profiles = new Map<string, Record<string, unknown>>();
  const usernames = new Map<string, Record<string, unknown>>();
  const currentTime = { value: 1_760_000_000_000 };

  const deps: AuthRepositoryDeps = {
    getUsernameDoc: vi.fn(async (key) => usernames.get(key) ?? null),
    getUserRoleDoc: vi.fn(async (uid) => roles.get(uid) ?? null),
    getUserProfileDoc: vi.fn(async (uid) => profiles.get(uid) ?? null),
    findProfileByEmail: vi.fn(async (email) => {
      const target = email.trim().toLowerCase();
      for (const p of profiles.values()) {
        if (String(p.email ?? '').trim().toLowerCase() === target) {
          return p;
        }
      }
      return null;
    }),
    setUserRoleDoc: vi.fn(async (uid, data) => {
      roles.set(uid, { ...(roles.get(uid) ?? {}), ...data });
    }),
    setUserProfileDoc: vi.fn(async (uid, data) => {
      profiles.set(uid, { ...(profiles.get(uid) ?? {}), ...data });
    }),
    setUsernameDoc: vi.fn(async (key, data) => {
      usernames.set(key, { ...(usernames.get(key) ?? {}), ...data });
    }),
    signInWithEmailAndPassword: vi.fn(async (email) => ({
      uid: 'fb_uid_1',
      email,
      displayName: 'Test Sporcu',
    })),
    createUserWithEmailAndPassword: vi.fn(async (email) => ({
      uid: 'fb_new_1',
      email,
      displayName: 'Yeni Sporcu',
    })),
    deleteCurrentAuthUser: vi.fn(async () => {}),
    signInWithGooglePopup: vi.fn(async () => ({
      uid: 'fb_google_1',
      email: 'yeni.sporcu@example.com',
      displayName: 'Yeni Sporcu',
    })),
    sendPasswordResetEmail: vi.fn(async () => {}),
    updateCurrentPassword: vi.fn(async () => {}),
    getCurrentAuthUser: vi.fn(() => ({
      uid: 'fb_uid_1',
      email: 'ayse@example.com',
      displayName: 'Ayşe Yılmaz',
    })),
    signOut: vi.fn(async () => {}),
    now: () => currentTime.value,
    writeGuardConfig: { mode: 'open' },
    ...overrides,
  };

  return { deps, store: { roles, profiles, usernames }, currentTime };
}

describe('auth-repository', () => {
  it('resolves Turkish usernames via ck1: encoded usernames doc and passes emails through', async () => {
    const { deps, store } = createFakeAuthDeps();
    store.usernames.set('cagri.demir', {
      authUid: 'fb_cagri',
      appUid: 'usr_cagri',
      authEmail: encodeUsernameAuthEmail('Cagri.Demir@Example.com'),
    });
    const repo = createAuthRepository(deps);

    expect(await repo.resolveIdentifierToEmail('  @Çağrı.Demir  ')).toBe('cagri.demir@example.com');
    expect(await repo.resolveIdentifierToEmail('Direct@Example.COM')).toBe('direct@example.com');
    expect(await repo.resolveIdentifierToEmail('admin')).toBe('');
    expect(deps.getUsernameDoc).toHaveBeenCalledTimes(1);
  });

  it('blocks pending and rejected accounts on credential sign-in and signs them out', async () => {
    const { deps, store } = createFakeAuthDeps();
    store.usernames.set('bekleyen', {
      authUid: 'fb_uid_1',
      appUid: 'usr_fb_uid_1',
      authEmail: encodeUsernameAuthEmail('bekleyen@example.com'),
    });
    store.roles.set('fb_uid_1', { role: 'athlete', appUid: 'usr_fb_uid_1' });
    store.profiles.set('fb_uid_1', {
      id: 'usr_fb_uid_1',
      authUid: 'fb_uid_1',
      username: 'bekleyen',
      name: 'Bekleyen Sporcu',
      role: 'athlete',
      status: 'pending',
    });

    const repo = createAuthRepository(deps);
    const pendingRes = await repo.signInWithCredentials('bekleyen', 'StrongPass9');
    expect(pendingRes.status).toBe('pending_approval');
    expect(deps.signOut).toHaveBeenCalledTimes(1);

    store.profiles.set('fb_uid_1', {
      ...store.profiles.get('fb_uid_1'),
      status: 'rejected',
    });
    const rejectedRes = await repo.signInWithCredentials('bekleyen', 'StrongPass9');
    expect(rejectedRes.status).toBe('rejected');
    if (rejectedRes.status === 'rejected') {
      expect(rejectedRes.canReapply).toBe(true);
    }
    expect(deps.signOut).toHaveBeenCalledTimes(2);
  });

  it('returns needs_password_upgrade when approved account has mustChangePassword true', async () => {
    const { deps, store } = createFakeAuthDeps();
    store.roles.set('fb_uid_1', { role: 'athlete', appUid: 'usr_fb_uid_1' });
    store.profiles.set('fb_uid_1', {
      id: 'usr_fb_uid_1',
      authUid: 'fb_uid_1',
      username: 'ayse',
      name: 'Ayşe Yılmaz',
      role: 'athlete',
      status: 'approved',
      mustChangePassword: true,
    });

    const repo = createAuthRepository(deps);
    const res = await repo.signInWithCredentials('ayse@example.com', 'TempPass99');
    expect(res.status).toBe('needs_password_upgrade');
    if (res.status === 'needs_password_upgrade') {
      expect(res.appUid).toBe('usr_fb_uid_1');
      expect(res.role).toBe('athlete');
    }
  });

  it('creates firestore.rules-valid pending docs on new Google Sign-In and preserves existingRoleDoc.appUid', async () => {
    const { deps, store } = createFakeAuthDeps({
      signInWithGooglePopup: vi.fn(async () => ({
        uid: 'fb_google_42',
        email: 'mehmet.kaya@example.com',
        displayName: 'Mehmet Kaya',
      })),
    });
    // Simulate interrupted signup recovery where user_roles already exists with custom appUid
    store.roles.set('fb_google_42', { role: 'athlete', appUid: 'usr_existing_42' });
    store.usernames.set('mehmet.kaya', { authUid: 'other_uid', appUid: 'usr_other', authEmail: 'ck1:xx' });

    const repo = createAuthRepository(deps);
    const res = await repo.signInWithGoogle();

    expect(res.status).toBe('pending_approval');
    expect(deps.signOut).toHaveBeenCalledTimes(1);

    const roleWritten = (deps.setUserRoleDoc as ReturnType<typeof vi.fn>).mock.calls[0]?.[1];
    const profileWritten = (deps.setUserProfileDoc as ReturnType<typeof vi.fn>).mock.calls[0]?.[1];
    const unameCall = (deps.setUsernameDoc as ReturnType<typeof vi.fn>).mock.calls[0];

    expect(roleWritten.role).toBe('athlete');
    expect(roleWritten.appUid).toBe('usr_existing_42');
    expect(profileWritten.id).toBe('usr_existing_42');
    expect(profileWritten.authUid).toBe('fb_google_42');
    expect(profileWritten.status).toBe('pending');
    expect(profileWritten.role).toBe('athlete');
    expect(unameCall?.[0]).toBe('mehmet.kaya2');
    expect(unameCall?.[1].appUid).toBe('usr_existing_42');
    expect(String(unameCall?.[1].authEmail)).toMatch(/^ck1:/);
  });

  it('returns email_collision without overwriting profile on auth/account-exists-with-different-credential', async () => {
    const { deps } = createFakeAuthDeps({
      signInWithGooglePopup: vi.fn(async () => {
        const err = new Error('exists') as Error & { code?: string };
        err.code = 'auth/account-exists-with-different-credential';
        throw err;
      }),
    });
    const repo = createAuthRepository(deps);
    const res = await repo.signInWithGoogle();

    expect(res.status).toBe('email_collision');
    expect(deps.setUserProfileDoc).not.toHaveBeenCalled();
    expect(deps.setUserRoleDoc).not.toHaveBeenCalled();
  });

  it('returns email_collision when another profile owns the Google email', async () => {
    const { deps, store } = createFakeAuthDeps({
      signInWithGooglePopup: vi.fn(async () => ({
        uid: 'fb_google_new',
        email: 'ayse@example.com',
        displayName: 'Ayşe',
      })),
    });
    store.profiles.set('fb_other', {
      id: 'usr_other',
      authUid: 'fb_other',
      email: 'ayse@example.com',
      status: 'approved',
    });

    const repo = createAuthRepository(deps);
    const res = await repo.signInWithGoogle();
    expect(res.status).toBe('email_collision');
    expect(deps.setUserProfileDoc).not.toHaveBeenCalled();
    expect(deps.signOut).toHaveBeenCalledTimes(1);
  });

  it('caches user_roles for 10 minutes (T62) and clears cache on signOut', async () => {
    const { deps, store, currentTime } = createFakeAuthDeps();
    store.roles.set('fb_uid_1', { role: 'admin', appUid: 'usr_admin' });

    const repo = createAuthRepository(deps);
    const first = await repo.getUserRoleCached('fb_uid_1');
    currentTime.value += 9 * 60 * 1000;
    const second = await repo.getUserRoleCached('fb_uid_1');
    expect(first).toEqual({ role: 'admin', appUid: 'usr_admin' });
    expect(second).toEqual({ role: 'admin', appUid: 'usr_admin' });
    expect(deps.getUserRoleDoc).toHaveBeenCalledTimes(1);

    // After 10 min TTL expiry, re-fetches
    currentTime.value += 2 * 60 * 1000;
    await repo.getUserRoleCached('fb_uid_1');
    expect(deps.getUserRoleDoc).toHaveBeenCalledTimes(2);

    // Sign-out clears cache immediately
    await repo.signOutCurrentUser();
    await repo.getUserRoleCached('fb_uid_1');
    expect(deps.getUserRoleDoc).toHaveBeenCalledTimes(3);
  });

  it('rejects non-allowlisted UID writes before touching Firestore and strips secrets & undefined keys', async () => {
    const { deps } = createFakeAuthDeps({
      writeGuardConfig: { mode: 'allowlist', allowlistRaw: 'usr_allowed_only' },
    });
    const repo = createAuthRepository(deps);

    const blocked = await repo.updateOwnProfile('fb_uid_1', 'usr_blocked', {
      name: 'Blocked User',
    });
    expect(blocked.ok).toBe(false);
    expect(blocked.error).toMatch(/Salt-Okunur/i);
    expect(deps.setUserProfileDoc).not.toHaveBeenCalled();

    const allowed = await repo.updateOwnProfile('fb_uid_1', 'usr_allowed_only', {
      name: 'Güncel İsim',
      theme: undefined,
      weights: { press: '24', squat: undefined as unknown as string },
      // Cast to verify runtime secret & privilege stripping
      ...({
        password: 'leak-password',
        passwordHash: 'leak-hash',
        geminiApiKey: 'AIzaSyFakeKeyValue1234567890',
        tredictToken: 'tok_secret',
        role: 'admin',
        status: 'approved',
        passwordStrengthLevel: 'Güçlü',
      } as Record<string, unknown>),
    });
    expect(allowed.ok).toBe(true);
    const written = (deps.setUserProfileDoc as ReturnType<typeof vi.fn>).mock.calls[0]?.[1] as Record<string, unknown>;
    expect(written.name).toBe('Güncel İsim');
    expect(written.passwordStrengthLevel).toBe('Güçlü');
    expect('theme' in written).toBe(false);
    expect('password' in written).toBe(false);
    expect('passwordHash' in written).toBe(false);
    expect('geminiApiKey' in written).toBe(false);
    expect('tredictToken' in written).toBe(false);
    expect('role' in written).toBe(false);
    expect('status' in written).toBe(false);
    expect(written.weights).toEqual({ press: '24' });
  });

  it('registers a pending athlete without secrets and rolls back Auth user if write guard blocks', async () => {
    const { deps } = createFakeAuthDeps({
      writeGuardConfig: { mode: 'open' },
    });
    const repo = createAuthRepository(deps);

    const okRes = await repo.registerAthleteApplication({
      name: 'Zeynep Arslan',
      username: 'zeynep.arslan',
      email: 'zeynep@example.com',
      password: 'Celik!2026Strong',
      level: 'Başlangıç',
      gender: 'Kadın',
    });
    expect(okRes).toEqual({ ok: true, status: 'pending' });
    const prof = (deps.setUserProfileDoc as ReturnType<typeof vi.fn>).mock.calls[0]?.[1] as Record<string, unknown>;
    expect(prof.status).toBe('pending');
    expect(prof.role).toBe('athlete');
    expect(prof.passwordStrengthLevel).toBeTruthy();
    expect('password' in prof).toBe(false);
    expect(deps.signOut).toHaveBeenCalledTimes(1);

    const { deps: guardedDeps } = createFakeAuthDeps({
      writeGuardConfig: { mode: 'allowlist', allowlistRaw: 'usr_only_qa' },
    });
    const guardedRepo = createAuthRepository(guardedDeps);
    const blockedRes = await guardedRepo.registerAthleteApplication({
      name: 'Test Engelli',
      username: 'test.engelli',
      email: 'engelli@example.com',
      password: 'Celik!2026Strong',
    });
    expect(blockedRes.ok).toBe(false);
    expect(blockedRes.error).toMatch(/Salt-Okunur/i);
    expect(guardedDeps.setUserProfileDoc).not.toHaveBeenCalled();
    expect(guardedDeps.deleteCurrentAuthUser).toHaveBeenCalledTimes(1);
  });
});
