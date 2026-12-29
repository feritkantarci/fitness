import { describe, it, expect } from 'vitest';
import {
  sortUsersWithSelfFirst,
  validateAdminIdentityUpdate,
  type AdminUserRecord,
} from '@/domain/auth/user-list-rules';

const baseUsers: AdminUserRecord[] = [
  { id: 'usr_zeynep', username: 'zeynep', name: 'Zeynep Kaya', email: 'zeynep@example.com', role: 'athlete', status: 'rejected' },
  { id: 'usr_burak', username: 'burak', name: 'Burak Demir', email: 'burak@example.com', role: 'athlete', status: 'approved' },
  { id: 'usr_cagri', username: 'cagri', name: 'Çağrı Öz', email: 'cagri@example.com', role: 'athlete', status: 'pending' },
  { id: 'usr_ahmet', username: 'ahmet', name: 'Ahmet Yılmaz', email: 'ahmet.y@example.com', role: 'athlete', status: 'pending' },
  { id: 'usr_mehmet', username: 'mehmet', name: 'Mehmet Çelik', email: null, role: 'athlete', status: 'approved' },
  { id: 'usr_admin', username: 'admin', name: 'Murat Yönetici', email: 'admin@celikkodu.app', role: 'admin', status: 'approved' },
];

describe('sortUsersWithSelfFirst', () => {
  it('always puts signed-in user at index 0 regardless of input order, name, or status', () => {
    const byAdmin = sortUsersWithSelfFirst(baseUsers, 'usr_admin');
    expect(byAdmin[0]?.id).toBe('usr_admin');
    expect(byAdmin.slice(1).map((u) => u.id)).toEqual([
      'usr_ahmet',
      'usr_cagri',
      'usr_burak',
      'usr_mehmet',
      'usr_zeynep',
    ]);

    const byRejected = sortUsersWithSelfFirst(baseUsers, 'usr_zeynep');
    expect(byRejected[0]?.id).toBe('usr_zeynep');
    expect(byRejected[1]?.status).toBe('pending');
  });

  it('returns identical order deterministically across repeated calls and reversed inputs without mutating input', () => {
    const snapshot = baseUsers.map((u) => u.id);
    const run1 = sortUsersWithSelfFirst(baseUsers, 'usr_admin').map((u) => u.id);
    const run2 = sortUsersWithSelfFirst([...baseUsers].reverse(), 'usr_admin').map((u) => u.id);

    expect(run1).toEqual(run2);
    expect(baseUsers.map((u) => u.id)).toEqual(snapshot);
  });

  it('breaks ties by Turkish name, then username, then id', () => {
    const ties: AdminUserRecord[] = [
      { id: 'usr_2', username: 'ali_b', name: 'Ali Kaya', role: 'athlete', status: 'approved' },
      { id: 'usr_1', username: 'ali_a', name: 'Ali Kaya', role: 'athlete', status: 'approved' },
      { id: 'usr_3', username: 'ali_a', name: 'Ali Kaya', role: 'athlete', status: 'approved' },
      { id: 'usr_s', username: 'selin', name: 'Şelin Aydın', role: 'athlete', status: 'approved' },
      { id: 'usr_a', username: 'selma', name: 'Selin Aydın', role: 'athlete', status: 'approved' },
    ];
    const sorted = sortUsersWithSelfFirst(ties, 'usr_none');
    expect(sorted.map((u) => u.id)).toEqual(['usr_1', 'usr_3', 'usr_2', 'usr_a', 'usr_s']);
  });
});

describe('validateAdminIdentityUpdate', () => {
  it('accepts valid identity updates and normalizes username, name, and email', () => {
    const res = validateAdminIdentityUpdate(
      'usr_mehmet',
      { username: ' @Mehmet_Çelik ', name: '  Mehmet   Çelik ', email: '  MEHMET.CELIK@Example.COM ' },
      baseUsers
    );
    expect(res).toEqual({
      valid: true,
      normalized: {
        username: 'mehmet_celik',
        name: 'Mehmet Çelik',
        email: 'mehmet.celik@example.com',
      },
    });
  });

  it('allows blank email when optional', () => {
    const res = validateAdminIdentityUpdate(
      'usr_mehmet',
      { username: 'mehmet', name: 'Mehmet Çelik', email: '   ' },
      baseUsers
    );
    expect(res.valid).toBe(true);
    expect(res.normalized.email).toBe('');
  });

  it('rejects invalid name, username, and email formats', () => {
    expect(
      validateAdminIdentityUpdate('usr_mehmet', { username: 'mehmet', name: 'A', email: '' }, baseUsers).valid
    ).toBe(false);
    expect(
      validateAdminIdentityUpdate('usr_mehmet', { username: 'a', name: 'Mehmet', email: '' }, baseUsers).valid
    ).toBe(false);
    expect(
      validateAdminIdentityUpdate('usr_mehmet', { username: 'mehmet!', name: 'Mehmet', email: '' }, baseUsers).valid
    ).toBe(false);
    expect(
      validateAdminIdentityUpdate('usr_mehmet', { username: 'mehmet yilmaz', name: 'Mehmet', email: '' }, baseUsers).valid
    ).toBe(false);
    expect(
      validateAdminIdentityUpdate('usr_mehmet', { username: 'admin', name: 'Mehmet', email: '' }, baseUsers).valid
    ).toBe(false);
    expect(
      validateAdminIdentityUpdate('usr_mehmet', { username: 'mehmet', name: 'Mehmet', email: 'invalid@' }, baseUsers).valid
    ).toBe(false);
    expect(
      validateAdminIdentityUpdate('usr_mehmet', { username: 'mehmet', name: 'Mehmet', email: 'a..b@example.com' }, baseUsers).valid
    ).toBe(false);
  });

  it('allows existing admin account to keep username "admin"', () => {
    const res = validateAdminIdentityUpdate(
      'usr_admin',
      { username: 'admin', name: 'Murat Yönetici', email: 'admin@celikkodu.app' },
      baseUsers
    );
    expect(res.valid).toBe(true);
  });

  it('rejects duplicate username and duplicate email belonging to another user', () => {
    const dupUser = validateAdminIdentityUpdate(
      'usr_mehmet',
      { username: 'BURAK', name: 'Mehmet Çelik', email: '' },
      baseUsers
    );
    expect(dupUser.valid).toBe(false);
    expect(dupUser.error).toContain('Burak Demir');

    const dupEmail = validateAdminIdentityUpdate(
      'usr_mehmet',
      { username: 'mehmet', name: 'Mehmet Çelik', email: 'BURAK@example.com' },
      baseUsers
    );
    expect(dupEmail.valid).toBe(false);
    expect(dupEmail.error).toContain('Burak Demir');
  });

  it('blocks semantic cross-user collisions when email local-part matches another user username or full name', () => {
    const byUsername = validateAdminIdentityUpdate(
      'usr_mehmet',
      { username: 'mehmet', name: 'Mehmet Çelik', email: 'ahmet@gmail.com' },
      baseUsers
    );
    expect(byUsername.valid).toBe(false);
    expect(byUsername.error).toContain('Ahmet Yılmaz');

    const byFullName = validateAdminIdentityUpdate(
      'usr_mehmet',
      { username: 'mehmet', name: 'Mehmet Çelik', email: 'ahmet.yilmaz@gmail.com' },
      baseUsers
    );
    expect(byFullName.valid).toBe(false);
    expect(byFullName.error).toContain('Ahmet Yılmaz');

    const byReversedNameTokens = validateAdminIdentityUpdate(
      'usr_mehmet',
      { username: 'mehmet', name: 'Mehmet Çelik', email: 'yilmaz.ahmet.90@gmail.com' },
      baseUsers
    );
    expect(byReversedNameTokens.valid).toBe(false);
    expect(byReversedNameTokens.error).toContain('Ahmet Yılmaz');

    const byTurkishFold = validateAdminIdentityUpdate(
      'usr_mehmet',
      { username: 'mehmet', name: 'Mehmet Çelik', email: 'cagri@gmail.com' },
      baseUsers
    );
    expect(byTurkishFold.valid).toBe(false);
    expect(byTurkishFold.error).toContain('Çağrı Öz');
  });

  it('allows target user email matching their own username or sharing only a surname with another user', () => {
    const ownEmail = validateAdminIdentityUpdate(
      'usr_ahmet',
      { username: 'ahmet', name: 'Ahmet Yılmaz', email: 'ahmet@gmail.com' },
      baseUsers
    );
    expect(ownEmail.valid).toBe(true);

    const sharedSurname = validateAdminIdentityUpdate(
      'usr_mehmet',
      { username: 'mehmet', name: 'Mehmet Kaya', email: 'mehmet.kaya@gmail.com' },
      baseUsers
    );
    expect(sharedSurname.valid).toBe(true);
  });
});
