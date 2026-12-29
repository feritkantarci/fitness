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
    deleteUsernameDoc: vi.fn(async (key) => {
      usernames.delete(key);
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

  it('creates firestore.rules-valid pending docs on fresh Google Sign-In', async () => {
    const { deps, store } = createFakeAuthDeps({
      signInWithGooglePopup: vi.fn(async () => ({
        uid: 'fb_google_fresh',
        email: 'mehmet.kaya@example.com',
        displayName: 'Mehmet Kaya',
      })),
    });
    store.usernames.set('mehmet.kaya', { authUid: 'other_uid', appUid: 'usr_other', authEmail: 'ck1:xx' });

    const repo = createAuthRepository(deps);
    const res = await repo.signInWithGoogle();

    expect(res.status).toBe('pending_approval');
    expect(deps.signOut).toHaveBeenCalledTimes(1);

    const roleWritten = (deps.setUserRoleDoc as ReturnType<typeof vi.fn>).mock.calls[0]?.[1];
    const profileWritten = (deps.setUserProfileDoc as ReturnType<typeof vi.fn>).mock.calls[0]?.[1];
    const unameCall = (deps.setUsernameDoc as ReturnType<typeof vi.fn>).mock.calls[0];

    expect(roleWritten.role).toBe('athlete');
    expect(roleWritten.appUid).toBe('usr_fb_google_fresh');
    expect(profileWritten.id).toBe('usr_fb_google_fresh');
    expect(profileWritten.authUid).toBe('fb_google_fresh');
    expect(profileWritten.status).toBe('pending');
    expect(profileWritten.role).toBe('athlete');
    expect(unameCall?.[0]).toBe('mehmet.kaya2');
    expect(unameCall?.[1].appUid).toBe('usr_fb_google_fresh');
    expect(String(unameCall?.[1].authEmail)).toMatch(/^ck1:/);
  });

  it('uses outcome.appUid and skips rewriting existing user_roles during Google recovery (including usr_admin guard)', async () => {
    // Case A: valid existingRoleDoc appUid preserved without overwriting user_roles
    const recoveryA = createFakeAuthDeps({
      signInWithGooglePopup: vi.fn(async () => ({
        uid: 'fb_google_42',
        email: 'rec42@example.com',
        displayName: 'Rec User',
      })),
    });
    recoveryA.store.roles.set('fb_google_42', { role: 'athlete', appUid: 'usr_existing_42' });
    const resA = await createAuthRepository(recoveryA.deps).signInWithGoogle();
    expect(resA.status).toBe('pending_approval');
    expect(recoveryA.deps.setUserRoleDoc).not.toHaveBeenCalled();
    expect(
      ((recoveryA.deps.setUserProfileDoc as ReturnType<typeof vi.fn>).mock.calls[0]?.[1] as Record<string, unknown>).id
    ).toBe('usr_existing_42');

    // Case B: corrupted/reserved existingRoleDoc.appUid === 'usr_admin' ignored via outcome.appUid
    const recoveryB = createFakeAuthDeps({
      signInWithGooglePopup: vi.fn(async () => ({
        uid: 'fb_google_99',
        email: 'rec99@example.com',
        displayName: 'Rec Guarded',
      })),
    });
    recoveryB.store.roles.set('fb_google_99', { role: 'athlete', appUid: 'usr_admin' });
    const resB = await createAuthRepository(recoveryB.deps).signInWithGoogle();
    expect(resB.status).toBe('pending_approval');
    expect(recoveryB.deps.setUserRoleDoc).not.toHaveBeenCalled();
    const profileB = (recoveryB.deps.setUserProfileDoc as ReturnType<typeof vi.fn>).mock.calls[0]?.[1] as Record<
      string,
      unknown
    >;
    expect(profileB.id).toBe('usr_fb_google_99');
  });

  it('never elevates profileDoc.role === admin on Google Sign-In when user_roles is missing or athlete', async () => {
    const { deps, store } = createFakeAuthDeps({
      signInWithGooglePopup: vi.fn(async () => ({
        uid: 'fb_spoof',
        email: 'spoof@example.com',
        displayName: 'Spoof User',
      })),
    });
    store.profiles.set('fb_spoof', {
      id: 'usr_fb_spoof',
      authUid: 'fb_spoof',
      username: 'spoof',
      name: 'Spoof User',
      role: 'admin',
      status: 'approved',
    });

    const repo = createAuthRepository(deps);
    const res = await repo.signInWithGoogle();
    expect(res.status).toBe('approved');
    if (res.status === 'approved') {
      expect(res.role).toBe('athlete');
    }
  });

  it('signs out and returns error on transient Firestore read failures during login, Google Sign-In, and password upgrade', async () => {
    const loginDeps = createFakeAuthDeps({
      getUserProfileDoc: vi.fn(async () => {
        throw new Error('offline');
      }),
    });
    const loginRes = await createAuthRepository(loginDeps.deps).signInWithCredentials(
      'ayse@example.com',
      'StrongPass9'
    );
    expect(loginRes.status).toBe('error');
    expect(loginDeps.deps.signOut).toHaveBeenCalledTimes(1);

    const googleDeps = createFakeAuthDeps({
      getUserRoleDoc: vi.fn(async () => {
        throw new Error('unavailable');
      }),
    });
    const googleRes = await createAuthRepository(googleDeps.deps).signInWithGoogle();
    expect(googleRes.status).toBe('error');
    expect(googleDeps.deps.signOut).toHaveBeenCalledTimes(1);

    const upgradeDeps = createFakeAuthDeps({
      getUserProfileDoc: vi.fn(async () => {
        throw new Error('timeout');
      }),
    });
    const upgradeRes = await createAuthRepository(upgradeDeps.deps).upgradeCurrentPassword(
      'Celik!2026NewStrong'
    );
    expect(upgradeRes.ok).toBe(false);
    expect(upgradeDeps.deps.updateCurrentPassword).not.toHaveBeenCalled();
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

  it('writes usernames doc before user_roles/user_profiles and aborts cleanly on username race', async () => {
    const order: string[] = [];
    const { deps } = createFakeAuthDeps({
      setUsernameDoc: vi.fn(async () => {
        order.push('username');
      }),
      setUserRoleDoc: vi.fn(async () => {
        order.push('role');
      }),
      setUserProfileDoc: vi.fn(async () => {
        order.push('profile');
      }),
    });
    const okRes = await createAuthRepository(deps).registerAthleteApplication({
      name: 'Deniz Kara',
      username: 'deniz.kara',
      email: 'deniz@example.com',
      password: 'Celik!2026Strong',
    });
    expect(okRes).toEqual({ ok: true, status: 'pending' });
    expect(order[0]).toBe('username');
    expect(order.slice(1).sort()).toEqual(['profile', 'role']);

    const raceDeps = createFakeAuthDeps({
      setUsernameDoc: vi.fn(async () => {
        throw new Error('already-exists');
      }),
    });
    const raceRes = await createAuthRepository(raceDeps.deps).registerAthleteApplication({
      name: 'Deniz Kara',
      username: 'deniz.kara',
      email: 'deniz@example.com',
      password: 'Celik!2026Strong',
    });
    expect(raceRes.ok).toBe(false);
    expect(raceDeps.deps.setUserRoleDoc).not.toHaveBeenCalled();
    expect(raceDeps.deps.setUserProfileDoc).not.toHaveBeenCalled();
    expect(raceDeps.deps.deleteUsernameDoc).not.toHaveBeenCalled();
    expect(raceDeps.deps.deleteCurrentAuthUser).toHaveBeenCalledTimes(1);
  });

  it('deletes reserved username doc BEFORE deleting auth user when profile write fails', async () => {
    const cleanupOrder: string[] = [];
    const { deps, store } = createFakeAuthDeps({
      setUsernameDoc: vi.fn(async (key, data) => {
        store.usernames.set(key, data);
      }),
      setUserProfileDoc: vi.fn(async () => {
        throw new Error('firestore-profile-write-failed');
      }),
      deleteUsernameDoc: vi.fn(async (key) => {
        cleanupOrder.push(`deleteUsername:${key}`);
        store.usernames.delete(key);
      }),
      deleteCurrentAuthUser: vi.fn(async () => {
        cleanupOrder.push('deleteAuthUser');
      }),
    });

    const res = await createAuthRepository(deps).registerAthleteApplication({
      name: 'Emre Yildiz',
      username: 'emre.yildiz',
      email: 'emre@example.com',
      password: 'Celik!2026Strong',
    });

    expect(res.ok).toBe(false);
    expect(cleanupOrder).toEqual(['deleteUsername:emre.yildiz', 'deleteAuthUser']);
    expect(store.usernames.has('emre.yildiz')).toBe(false);
  });

  it('prevents late-resolving getUserRoleCached promise from repopulating cache after clearRoleCache', async () => {
    let resolveFirst!: (val: Record<string, unknown> | null) => void;
    let callCount = 0;
    const { deps } = createFakeAuthDeps({
      getUserRoleDoc: vi.fn(async () => {
        callCount += 1;
        if (callCount === 1) {
          return new Promise<Record<string, unknown> | null>((resolve) => {
            resolveFirst = resolve;
          });
        }
        return { role: 'athlete', appUid: 'usr_fresh' };
      }),
    });

    const repo = createAuthRepository(deps);
    const pendingRole = repo.getUserRoleCached('fb_uid_1');
    repo.clearRoleCache();
    resolveFirst({ role: 'admin', appUid: 'usr_stale_admin' });
    await pendingRole;

    // Next read MUST NOT return the stale pre-clear admin role from cache.
    const nextRole = await repo.getUserRoleCached('fb_uid_1');
    expect(deps.getUserRoleDoc).toHaveBeenCalledTimes(2);
    expect(nextRole).toEqual({ role: 'athlete', appUid: 'usr_fresh' });
  });

  it('approves legacy admin with user_roles.role === admin and NO user_profiles doc on credential and Google sign-in', async () => {
    const { deps, store } = createFakeAuthDeps({
      signInWithEmailAndPassword: vi.fn(async (email) => ({
        uid: 'fb_admin_legacy',
        email,
        displayName: 'Ferit Kantarci',
      })),
      signInWithGooglePopup: vi.fn(async () => ({
        uid: 'fb_admin_legacy',
        email: 'admin.legacy@example.com',
        displayName: 'Ferit Kantarci',
      })),
    });
    store.roles.set('fb_admin_legacy', { role: 'admin', appUid: 'usr_admin' });

    const repo = createAuthRepository(deps);
    const credRes = await repo.signInWithCredentials('admin.legacy@example.com', 'StrongPass9');
    expect(credRes).toEqual({
      status: 'approved',
      appUid: 'usr_admin',
      authUid: 'fb_admin_legacy',
      email: 'admin.legacy@example.com',
      role: 'admin',
      username: 'admin.legacy',
      name: 'Ferit Kantarci',
    });
    expect(deps.signOut).not.toHaveBeenCalled();

    const googleRes = await repo.signInWithGoogle();
    expect(googleRes).toEqual({
      status: 'approved',
      appUid: 'usr_admin',
      authUid: 'fb_admin_legacy',
      email: 'admin.legacy@example.com',
      role: 'admin',
      username: 'admin.legacy',
      name: 'Ferit Kantarci',
    });
    expect(deps.setUsernameDoc).not.toHaveBeenCalled();
    expect(deps.setUserProfileDoc).not.toHaveBeenCalled();
    expect(deps.setUserRoleDoc).not.toHaveBeenCalled();
    expect(deps.signOut).not.toHaveBeenCalled();
  });

  it('grants admin via Firebase custom claim when user_roles and user_profiles are both missing, and keeps athlete fail-closed', async () => {
    const { deps } = createFakeAuthDeps({
      signInWithEmailAndPassword: vi.fn(async (email) => ({
        uid: 'fb_claim_admin',
        email,
        displayName: '',
      })),
      signInWithGooglePopup: vi.fn(async () => ({
        uid: 'fb_claim_admin',
        email: 'claim.admin@example.com',
        displayName: 'Claim Admin',
      })),
      getVerifiedAdminClaim: vi.fn(async (uid) =>
        uid === 'fb_claim_admin'
          ? { isAdminClaim: true, claimAppUid: 'usr_claim_admin' }
          : { isAdminClaim: false, claimAppUid: null }
      ),
    });

    const repo = createAuthRepository(deps);

    const roleInfo = await repo.getUserRoleCached('fb_claim_admin');
    expect(roleInfo).toEqual({ role: 'admin', appUid: 'usr_claim_admin' });

    const credRes = await repo.signInWithCredentials('claim.admin@example.com', 'StrongPass9');
    expect(credRes).toEqual({
      status: 'approved',
      appUid: 'usr_claim_admin',
      authUid: 'fb_claim_admin',
      email: 'claim.admin@example.com',
      role: 'admin',
      username: 'claim.admin',
      name: 'Yönetici',
    });
    expect(deps.signOut).not.toHaveBeenCalled();

    const googleRes = await repo.signInWithGoogle();
    expect(googleRes).toEqual({
      status: 'approved',
      appUid: 'usr_claim_admin',
      authUid: 'fb_claim_admin',
      email: 'claim.admin@example.com',
      role: 'admin',
      username: 'claim.admin',
      name: 'Claim Admin',
    });
    expect(deps.setUserProfileDoc).not.toHaveBeenCalled();
    expect(deps.signOut).not.toHaveBeenCalled();

    // Non-admin with missing profile doc and no admin claim MUST still fail closed to pending_approval.
    const athDeps = createFakeAuthDeps({
      signInWithEmailAndPassword: vi.fn(async (email) => ({
        uid: 'fb_no_profile_ath',
        email,
        displayName: 'No Profile',
      })),
      getVerifiedAdminClaim: vi.fn(async () => ({ isAdminClaim: false, claimAppUid: null })),
    });
    athDeps.store.roles.set('fb_no_profile_ath', { role: 'athlete', appUid: 'usr_ath_1' });

    const athRes = await createAuthRepository(athDeps.deps).signInWithCredentials(
      'ath@example.com',
      'StrongPass9'
    );
    expect(athRes.status).toBe('pending_approval');
    expect(athDeps.deps.signOut).toHaveBeenCalledTimes(1);
  });

  it('preserves admin custom claim on Google Sign-In when approved profile exists without user_roles doc', async () => {
    const { deps, store } = createFakeAuthDeps({
      signInWithGooglePopup: vi.fn(async () => ({
        uid: 'fb_claim_prof',
        email: 'claim.prof@example.com',
        displayName: 'Claim Prof',
      })),
      getVerifiedAdminClaim: vi.fn(async () => ({
        isAdminClaim: true,
        claimAppUid: null,
      })),
    });
    store.profiles.set('fb_claim_prof', {
      id: 'usr_claim_prof',
      authUid: 'fb_claim_prof',
      username: 'claim.prof',
      name: 'Claim Prof',
      role: 'athlete',
      status: 'approved',
    });

    const res = await createAuthRepository(deps).signInWithGoogle();
    expect(res.status).toBe('approved');
    if (res.status === 'approved') {
      expect(res.role).toBe('admin');
    }
  });
});
