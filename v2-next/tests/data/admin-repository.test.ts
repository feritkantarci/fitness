import { describe, it, expect, vi } from 'vitest';
import {
  createAdminRepository,
  type AdminRepositoryDeps,
} from '@/data/firebase/admin-repository';
import type { AdminUserRecord } from '@/domain/auth/user-list-rules';

function createFakeAdminDeps(
  overrides: Partial<AdminRepositoryDeps> = {}
): {
  deps: AdminRepositoryDeps;
  store: {
    profiles: Map<string, Record<string, unknown>>;
    roles: Map<string, Record<string, unknown>>;
    usernames: Map<string, Record<string, unknown>>;
  };
  currentTime: { value: number };
} {
  const profiles = new Map<string, Record<string, unknown>>([
    [
      'fb_admin',
      {
        id: 'usr_admin',
        authUid: 'fb_admin',
        username: 'admin',
        name: 'Ana Yönetici',
        email: 'admin@example.com',
        role: 'admin',
        status: 'approved',
      },
    ],
    [
      'fb_ayse',
      {
        id: 'usr_ayse',
        authUid: 'fb_ayse',
        username: 'ayse',
        name: 'Ayşe Yılmaz',
        email: 'ayse@example.com',
        role: 'athlete',
        status: 'pending',
      },
    ],
    [
      'fb_mehmet',
      {
        id: 'usr_mehmet',
        authUid: 'fb_mehmet',
        username: 'mehmet.kaya',
        name: 'Mehmet Kaya',
        email: 'mehmet@example.com',
        role: 'athlete',
        status: 'approved',
      },
    ],
  ]);

  const roles = new Map<string, Record<string, unknown>>([
    ['fb_admin', { role: 'admin', appUid: 'usr_admin', email: 'admin@example.com' }],
    ['fb_ayse', { role: 'athlete', appUid: 'usr_ayse', email: 'ayse@example.com' }],
    ['fb_mehmet', { role: 'athlete', appUid: 'usr_mehmet', email: 'mehmet@example.com' }],
  ]);

  const usernames = new Map<string, Record<string, unknown>>([
    ['ayse', { authUid: 'fb_ayse', appUid: 'usr_ayse', authEmail: 'ck1:old' }],
    ['mehmet.kaya', { authUid: 'fb_mehmet', appUid: 'usr_mehmet', authEmail: 'ck1:mehmet' }],
  ]);

  const currentTime = { value: 1_760_000_000_000 };

  const deps: AdminRepositoryDeps = {
    getCurrentAuthUser: vi.fn(() => ({ uid: 'fb_admin', email: 'admin@example.com' })),
    getAdminRole: vi.fn(async (uid) => {
      const r = roles.get(uid);
      if (!r) return null;
      return {
        role: (r.role === 'admin' ? 'admin' : 'athlete') as 'admin' | 'athlete',
        appUid: typeof r.appUid === 'string' ? r.appUid : null,
      };
    }),
    listUserProfileDocs: vi.fn(async () => [...profiles.values()]),
    getUserProfileDoc: vi.fn(async (uid) => profiles.get(uid) ?? null),
    setUserProfileDoc: vi.fn(async (uid, data) => {
      profiles.set(uid, { ...(profiles.get(uid) ?? {}), ...data });
    }),
    getUserRoleDoc: vi.fn(async (uid) => roles.get(uid) ?? null),
    setUserRoleDoc: vi.fn(async (uid, data) => {
      roles.set(uid, { ...(roles.get(uid) ?? {}), ...data });
    }),
    getUsernameDoc: vi.fn(async (key) => usernames.get(key) ?? null),
    setUsernameDoc: vi.fn(async (key, data) => {
      usernames.set(key, { ...(usernames.get(key) ?? {}), ...data });
    }),
    deleteUsernameDoc: vi.fn(async (key) => {
      usernames.delete(key);
    }),
    now: () => currentTime.value,
    writeGuardConfig: { mode: 'open' },
    ...overrides,
  };

  return { deps, store: { profiles, roles, usernames }, currentTime };
}

describe('admin-repository', () => {
  it('rejects non-admin callers on both read and write operations', async () => {
    const { deps } = createFakeAdminDeps({
      getCurrentAuthUser: vi.fn(() => ({ uid: 'fb_ayse', email: 'ayse@example.com' })),
    });
    const repo = createAdminRepository(deps);

    await expect(repo.listAllUsersForAdmin('usr_ayse')).rejects.toThrow(/yönetici/i);
    await expect(repo.setUserApprovalStatus('usr_ayse', 'fb_mehmet', 'rejected')).rejects.toThrow(/yönetici/i);
    expect(deps.listUserProfileDocs).not.toHaveBeenCalled();
    expect(deps.setUserProfileDoc).not.toHaveBeenCalled();
  });

  it('enforces per-UID write guard allowlist on every mutation before touching Firestore', async () => {
    const { deps } = createFakeAdminDeps({
      writeGuardConfig: { mode: 'allowlist', allowlistRaw: 'usr_only_qa' },
    });
    const repo = createAdminRepository(deps);

    await expect(repo.setUserApprovalStatus('usr_admin', 'fb_ayse', 'approved')).rejects.toThrow(
      /Salt-Okunur/i
    );
    await expect(repo.setUserRole('usr_admin', 'fb_ayse', 'admin')).rejects.toThrow(/Salt-Okunur/i);
    expect(deps.setUserProfileDoc).not.toHaveBeenCalled();
    expect(deps.setUserRoleDoc).not.toHaveBeenCalled();
  });

  it('approves and rejects users with status and approvedAt timestamps', async () => {
    const { deps, store, currentTime } = createFakeAdminDeps();
    const repo = createAdminRepository(deps);

    await repo.setUserApprovalStatus('usr_admin', 'fb_ayse', 'approved');
    const approvedDoc = store.profiles.get('fb_ayse');
    expect(approvedDoc?.status).toBe('approved');
    expect(approvedDoc?.approvedAt).toBe(currentTime.value);
    expect(approvedDoc?.updatedAt).toBe(currentTime.value);

    currentTime.value += 5000;
    await repo.setUserApprovalStatus('usr_admin', 'fb_mehmet', 'rejected');
    expect(store.profiles.get('fb_mehmet')?.status).toBe('rejected');
    expect(store.profiles.get('fb_mehmet')?.updatedAt).toBe(currentTime.value);
  });

  it('blocks semantic identity collision and safely migrates usernames after new mapping succeeds', async () => {
    const { deps, store } = createFakeAdminDeps();
    const repo = createAdminRepository(deps);
    const allUsers = await repo.listAllUsersForAdmin('usr_admin');
    const ayse = allUsers.find((u) => u.id === 'usr_ayse') as AdminUserRecord;

    // Semantic collision: trying to assign Mehmet's email local-part to Ayşe
    await expect(
      repo.updateAthleteIdentity(
        'usr_admin',
        ayse,
        { username: 'ayse.y', name: 'Ayşe Yılmaz', email: 'mehmet.kaya@gmail.com' },
        allUsers
      )
    ).rejects.toThrow(/çakışıyor/i);
    expect(deps.setUserProfileDoc).not.toHaveBeenCalled();
    expect(deps.setUsernameDoc).not.toHaveBeenCalled();

    // Valid rename: new mapping created, old mapping removed
    await repo.updateAthleteIdentity(
      'usr_admin',
      ayse,
      { username: 'ayse.yilmaz', name: 'Ayşe Yılmaz', email: 'ayse.y@example.com' },
      allUsers
    );
    expect(store.profiles.get('fb_ayse')?.username).toBe('ayse.yilmaz');
    expect(store.usernames.has('ayse.yilmaz')).toBe(true);
    expect(store.usernames.has('ayse')).toBe(false);
    expect(String(store.usernames.get('ayse.yilmaz')?.authEmail)).toMatch(/^ck1:/);
  });

  it('does not delete old username doc when creating new username mapping fails', async () => {
    const { deps, store } = createFakeAdminDeps({
      setUsernameDoc: vi.fn(async () => {
        throw new Error('network failed');
      }),
    });
    const repo = createAdminRepository(deps);
    const allUsers = await repo.listAllUsersForAdmin('usr_admin');
    const ayse = allUsers.find((u) => u.id === 'usr_ayse') as AdminUserRecord;

    await expect(
      repo.updateAthleteIdentity(
        'usr_admin',
        ayse,
        { username: 'ayse.new', name: 'Ayşe Yılmaz', email: 'ayse@example.com' },
        allUsers
      )
    ).rejects.toThrow(/network failed/);
    expect(deps.deleteUsernameDoc).not.toHaveBeenCalled();
    expect(store.usernames.has('ayse')).toBe(true);
  });

  it('blocks demoting self or usr_admin and rejecting self or usr_admin', async () => {
    const { deps } = createFakeAdminDeps();
    const repo = createAdminRepository(deps);

    await expect(repo.setUserRole('usr_admin', 'fb_admin', 'athlete')).rejects.toThrow(/kendi|Ana yönetici/i);
    await expect(repo.setUserApprovalStatus('usr_admin', 'fb_admin', 'rejected')).rejects.toThrow(
      /kendi|Ana yönetici/i
    );

    const coAdminDeps = createFakeAdminDeps({
      getCurrentAuthUser: vi.fn(() => ({ uid: 'fb_co_admin', email: 'co@example.com' })),
      getAdminRole: vi.fn(async () => ({ role: 'admin' as const, appUid: 'usr_co_admin' })),
    });
    coAdminDeps.store.roles.set('fb_co_admin', {
      role: 'admin',
      appUid: 'usr_co_admin',
      email: 'co@example.com',
    });
    coAdminDeps.store.profiles.set('fb_co_admin', {
      id: 'usr_co_admin',
      authUid: 'fb_co_admin',
      username: 'coadmin',
      name: 'Yardımcı Yönetici',
      role: 'admin',
      status: 'approved',
    });
    const coRepo = createAdminRepository(coAdminDeps.deps);

    await expect(coRepo.setUserRole('usr_co_admin', 'fb_co_admin', 'athlete')).rejects.toThrow(/kendi/i);
    await expect(coRepo.setUserRole('usr_co_admin', 'fb_admin', 'athlete')).rejects.toThrow(/Ana yönetici/i);
    await expect(coRepo.setUserRole('usr_co_admin', 'fb_ayse', 'admin')).resolves.toBeUndefined();
    expect(coAdminDeps.store.roles.get('fb_ayse')?.role).toBe('admin');
  });

  it('enforces 60s minimum floor on force refresh and 10m normal cache TTL (T62)', async () => {
    const { deps, currentTime } = createFakeAdminDeps();
    const repo = createAdminRepository(deps);

    const first = await repo.listAllUsersForAdmin('usr_admin');
    expect(first[0]?.id).toBe('usr_admin');
    expect(deps.listUserProfileDocs).toHaveBeenCalledTimes(1);

    // Normal call within 10m hits cache
    currentTime.value += 30 * 1000;
    await repo.listAllUsersForAdmin('usr_admin');
    expect(deps.listUserProfileDocs).toHaveBeenCalledTimes(1);

    // Force call within 60s still respects 60s minimum floor
    await repo.listAllUsersForAdmin('usr_admin', { force: true });
    expect(deps.listUserProfileDocs).toHaveBeenCalledTimes(1);

    // Force call after 60s refreshes
    currentTime.value += 31 * 1000;
    await repo.listAllUsersForAdmin('usr_admin', { force: true });
    expect(deps.listUserProfileDocs).toHaveBeenCalledTimes(2);

    // Normal call after 10m refreshes
    currentTime.value += 10 * 60 * 1000 + 1;
    await repo.listAllUsersForAdmin('usr_admin');
    expect(deps.listUserProfileDocs).toHaveBeenCalledTimes(3);
  });
});
