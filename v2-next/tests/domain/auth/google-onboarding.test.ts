import { describe, it, expect } from 'vitest';
import {
  resolveGoogleSignInOutcome,
  deriveUniqueUsernameCandidate,
  buildNewAthleteFirestoreDocs,
} from '@/domain/auth/google-onboarding';
import { decodeUsernameAuthEmail, isValidUsernameDocId } from '@/domain/auth/username-codec';

const FORBIDDEN_SECRET_KEYS = [
  'password',
  'passwordHash',
  'salt',
  'geminiApiKey',
  'tredictToken',
  'intervalsToken',
];

const ALLOWED_ROLE_KEYS = new Set(['role', 'appUid', 'email', 'updatedAt']);
const ALLOWED_PROFILE_KEYS = new Set([
  'id',
  'authUid',
  'username',
  'email',
  'fbAuthEmail',
  'role',
  'status',
  'name',
  'avatar',
  'theme',
  'level',
  'gender',
  'weights',
  'passwordStrengthLevel',
  'mustChangePassword',
  'passwordUpdatedAt',
  'approvedAt',
  'createdAt',
  'updatedAt',
]);
const ALLOWED_USERNAME_KEYS = new Set(['authUid', 'appUid', 'authEmail', 'updatedAt']);

describe('resolveGoogleSignInOutcome', () => {
  it('returns approved for approved and legacy active profiles, honoring role doc', () => {
    const approved = resolveGoogleSignInOutcome({
      authUid: 'uid123',
      email: 'Ali@Example.com',
      displayName: 'Ali Kaya',
      existingProfile: { id: 'usr_uid123', role: 'athlete', status: 'approved', username: 'ali', name: 'Ali Kaya' },
      existingRoleDoc: { role: 'athlete', appUid: 'usr_uid123' },
    });
    expect(approved).toEqual({
      status: 'approved',
      appUid: 'usr_uid123',
      authUid: 'uid123',
      email: 'ali@example.com',
      role: 'athlete',
      username: 'ali',
      name: 'Ali Kaya',
    });

    const activeAdmin = resolveGoogleSignInOutcome({
      authUid: 'adm1',
      email: 'admin@celikkodu.app',
      existingProfile: { id: 'usr_admin', role: 'athlete', status: 'active', username: 'admin', name: 'Yönetici' },
      existingRoleDoc: { role: 'admin', appUid: 'usr_admin' },
    });
    expect(activeAdmin.status).toBe('approved');
    if (activeAdmin.status === 'approved') {
      expect(activeAdmin.role).toBe('admin');
    }

    // Fail-closed: profileDoc.role === 'admin' must never elevate without user_roles.role === 'admin'.
    const spoofedMissingRole = resolveGoogleSignInOutcome({
      authUid: 'sp1',
      email: 'spoof@example.com',
      existingProfile: { id: 'usr_sp1', role: 'admin', status: 'approved', username: 'sp1', name: 'Spoof' },
      existingRoleDoc: null,
    });
    expect(spoofedMissingRole.status).toBe('approved');
    if (spoofedMissingRole.status === 'approved') {
      expect(spoofedMissingRole.role).toBe('athlete');
    }

    const spoofedAthleteRole = resolveGoogleSignInOutcome({
      authUid: 'sp2',
      email: 'spoof2@example.com',
      existingProfile: { id: 'usr_sp2', role: 'admin', status: 'approved', username: 'sp2', name: 'Spoof 2' },
      existingRoleDoc: { role: 'athlete', appUid: 'usr_sp2' },
    });
    expect(spoofedAthleteRole.status).toBe('approved');
    if (spoofedAthleteRole.status === 'approved') {
      expect(spoofedAthleteRole.role).toBe('athlete');
    }
  });

  it('returns pending for pending accounts', () => {
    const res = resolveGoogleSignInOutcome({
      authUid: 'uid_p',
      email: 'can@example.com',
      existingProfile: { id: 'usr_uid_p', role: 'athlete', status: 'pending', username: 'can', name: 'Can Ak' },
      existingRoleDoc: { role: 'athlete', appUid: 'usr_uid_p' },
    });
    expect(res.status).toBe('pending');
    if (res.status === 'pending') {
      expect(res.appUid).toBe('usr_uid_p');
      expect(res.message.length).toBeGreaterThan(0);
    }
  });

  it('returns rejected with canReapply true for rejected accounts', () => {
    const res = resolveGoogleSignInOutcome({
      authUid: 'uid_r',
      email: 'eda@example.com',
      existingProfile: { id: 'usr_uid_r', role: 'athlete', status: 'rejected', username: 'eda', name: 'Eda Nur' },
      existingRoleDoc: { role: 'athlete', appUid: 'usr_uid_r' },
    });
    expect(res.status).toBe('rejected');
    if (res.status === 'rejected') {
      expect(res.canReapply).toBe(true);
      expect(res.appUid).toBe('usr_uid_r');
    }
  });

  it('returns email_collision with safe password-link guidance when email belongs to another profile', () => {
    const res = resolveGoogleSignInOutcome({
      authUid: 'uid_new',
      email: 'existing@example.com',
      displayName: 'Existing User',
      existingProfile: null,
      existingRoleDoc: null,
      emailBelongsToOtherProfile: true,
    });
    expect(res.status).toBe('email_collision');
    if (res.status === 'email_collision') {
      expect(res.message).toMatch(/şifre/i);
      expect(res.message).toMatch(/bağla/i);
    }
  });

  it('returns new_pending_registration with exact usr_ prefixed appUid for standard Firebase UIDs', () => {
    const res = resolveGoogleSignInOutcome({
      authUid: 'fbUid_987XyZ',
      email: 'yeni.sporcu@example.com',
      displayName: 'Yeni Sporcu',
      existingProfile: null,
      existingRoleDoc: null,
    });
    expect(res).toEqual({
      status: 'new_pending_registration',
      authUid: 'fbUid_987XyZ',
      appUid: 'usr_fbUid_987XyZ',
      email: 'yeni.sporcu@example.com',
      suggestedName: 'Yeni Sporcu',
    });
  });

  it('throws on non-conforming authUid when no existing valid role appUid is present', () => {
    expect(() =>
      resolveGoogleSignInOutcome({
        authUid: 'fb.Uid:987!',
        email: 'yeni.sporcu@example.com',
        existingProfile: null,
        existingRoleDoc: null,
      })
    ).toThrow(/Auth UID/);
    expect(() =>
      resolveGoogleSignInOutcome({
        authUid: 'a'.repeat(65),
        email: 'yeni.sporcu@example.com',
        existingProfile: null,
        existingRoleDoc: null,
      })
    ).toThrow(/Auth UID/);
  });

  it('reuses valid existingRoleDoc appUid when profile is missing during recovery', () => {
    const res = resolveGoogleSignInOutcome({
      authUid: 'fbUid456',
      email: 'recovery@example.com',
      existingProfile: null,
      existingRoleDoc: { role: 'athlete', appUid: 'usr_fbUid456' },
    });
    expect(res.status).toBe('new_pending_registration');
    if (res.status === 'new_pending_registration') {
      expect(res.appUid).toBe('usr_fbUid456');
    }
  });

  it('approves verified admin with missing profile doc (user_roles admin or custom claim) instead of creating pending athlete', () => {
    const roleAdmin = resolveGoogleSignInOutcome({
      authUid: 'fb_legacy_admin',
      email: 'Ferit.Admin@Example.com',
      displayName: 'Ferit Admin',
      existingProfile: null,
      existingRoleDoc: { role: 'admin', appUid: 'usr_admin' },
      emailBelongsToOtherProfile: true,
    });
    expect(roleAdmin).toEqual({
      status: 'approved',
      appUid: 'usr_admin',
      authUid: 'fb_legacy_admin',
      email: 'ferit.admin@example.com',
      role: 'admin',
      username: 'ferit.admin',
      name: 'Ferit Admin',
    });

    const claimAdmin = resolveGoogleSignInOutcome({
      authUid: 'fb_claim_admin',
      email: 'claim.boss@example.com',
      displayName: '',
      existingProfile: null,
      existingRoleDoc: null,
      hasAdminClaim: true,
      claimAppUid: 'usr_claim_boss',
    });
    expect(claimAdmin).toEqual({
      status: 'approved',
      appUid: 'usr_claim_boss',
      authUid: 'fb_claim_admin',
      email: 'claim.boss@example.com',
      role: 'admin',
      username: 'claim.boss',
      name: 'Yönetici',
    });

    const claimAdminFallback = resolveGoogleSignInOutcome({
      authUid: 'fb_claim_only',
      email: 'boss@example.com',
      existingProfile: null,
      existingRoleDoc: null,
      hasAdminClaim: true,
    });
    expect(claimAdminFallback).toEqual({
      status: 'approved',
      appUid: 'usr_admin',
      authUid: 'fb_claim_only',
      email: 'boss@example.com',
      role: 'admin',
      username: 'boss',
      name: 'Yönetici',
    });

    const claimAdminWithProfile = resolveGoogleSignInOutcome({
      authUid: 'fb_claim_prof',
      email: 'boss2@example.com',
      existingProfile: {
        id: 'usr_boss2',
        role: 'athlete',
        status: 'approved',
        username: 'boss2',
        name: 'Boss İki',
      },
      existingRoleDoc: null,
      hasAdminClaim: true,
    });
    expect(claimAdminWithProfile.status).toBe('approved');
    if (claimAdminWithProfile.status === 'approved') {
      expect(claimAdminWithProfile.role).toBe('admin');
    }
  });
});

describe('deriveUniqueUsernameCandidate', () => {
  it('derives normalized usernames from email local-part, falling back to displayName then sporcu', () => {
    expect(deriveUniqueUsernameCandidate('Çağrı.Öz@example.com', 'Ignored Name', new Set())).toBe('cagri.oz');
    expect(deriveUniqueUsernameCandidate('a@example.com', 'İbrahim Kaya', new Set())).toBe('ibrahimkaya');
    expect(deriveUniqueUsernameCandidate('a@example.com', 'X', new Set())).toBe('sporcu');
  });

  it('never returns admin and appends numeric suffixes for taken usernames within 40 chars', () => {
    expect(deriveUniqueUsernameCandidate('admin@example.com', 'Admin User', new Set(['sporcu']))).toBe('sporcu2');
    expect(deriveUniqueUsernameCandidate('ahmet@example.com', 'Ahmet', new Set(['AHMET', 'ahmet2']))).toBe('ahmet3');

    const longEmail = `${'k'.repeat(45)}@example.com`;
    const candidate = deriveUniqueUsernameCandidate(longEmail, null, new Set(['k'.repeat(40)]));
    expect(candidate.length).toBeLessThanOrEqual(40);
    expect(candidate.endsWith('2')).toBe(true);
    expect(isValidUsernameDocId(candidate)).toBe(true);
  });
});

describe('buildNewAthleteFirestoreDocs', () => {
  it('builds firestore.rules-compliant role, profile, and username docs with zero secrets and zero undefined', () => {
    const nowIso = '2026-12-29T21:00:00.000Z';
    const docs = buildNewAthleteFirestoreDocs({
      authUid: 'AbC123_xyz',
      email: ' Yeni.Sporcu@Example.COM ',
      name: '  Yeni Sporcu  ',
      username: 'Yeni.Sporcu',
      avatar: '🏋️',
      nowIso,
    });

    expect(docs.appUid).toBe('usr_AbC123_xyz');

    // roleDoc checks
    expect(Object.keys(docs.roleDoc).every((k) => ALLOWED_ROLE_KEYS.has(k))).toBe(true);
    expect(docs.roleDoc).toEqual({
      role: 'athlete',
      appUid: 'usr_AbC123_xyz',
      email: 'yeni.sporcu@example.com',
      updatedAt: nowIso,
    });

    // profileDoc checks
    expect(Object.keys(docs.profileDoc).every((k) => ALLOWED_PROFILE_KEYS.has(k))).toBe(true);
    for (const secret of FORBIDDEN_SECRET_KEYS) {
      expect(secret in docs.profileDoc).toBe(false);
    }
    expect(docs.profileDoc.id).toBe('usr_AbC123_xyz');
    expect(String(docs.profileDoc.id)).toMatch(/^usr_[a-zA-Z0-9_-]{1,64}$/);
    expect(docs.profileDoc.id).not.toBe('usr_admin');
    expect(docs.profileDoc.authUid).toBe('AbC123_xyz');
    expect(docs.profileDoc.username).toBe('yeni.sporcu');
    expect(docs.profileDoc.role).toBe('athlete');
    expect(docs.profileDoc.status).toBe('pending');
    expect(docs.profileDoc.avatar).toBe('SP');
    expect(docs.profileDoc.weights).toEqual({});

    // usernameDoc checks
    expect(Object.keys(docs.usernameDoc).every((k) => ALLOWED_USERNAME_KEYS.has(k))).toBe(true);
    expect(docs.usernameDoc.authUid).toBe('AbC123_xyz');
    expect(docs.usernameDoc.appUid).toBe('usr_AbC123_xyz');
    expect(String(docs.usernameDoc.authEmail).startsWith('ck1:')).toBe(true);
    expect(decodeUsernameAuthEmail(String(docs.usernameDoc.authEmail))).toBe('yeni.sporcu@example.com');
    expect(String(docs.usernameDoc.authEmail).length).toBeGreaterThanOrEqual(3);
    expect(String(docs.usernameDoc.authEmail).length).toBeLessThanOrEqual(254);

    // zero undefined across all three payloads
    for (const doc of [docs.roleDoc, docs.profileDoc, docs.usernameDoc]) {
      for (const value of Object.values(doc)) {
        expect(value).not.toBeUndefined();
      }
    }
  });

  it('preserves existingAppUid verbatim across all docs during interrupted-signup recovery', () => {
    const nowIso = '2026-12-29T21:00:00.000Z';
    const docs = buildNewAthleteFirestoreDocs({
      authUid: 'AbC123_xyz',
      existingAppUid: 'usr_legacy_99',
      email: 'recovery@example.com',
      name: 'Recovery Sporcu',
      username: 'recovery.sp',
      nowIso,
    });

    expect(docs.appUid).toBe('usr_legacy_99');
    expect(docs.roleDoc.appUid).toBe('usr_legacy_99');
    expect(docs.profileDoc.id).toBe('usr_legacy_99');
    expect(docs.usernameDoc.appUid).toBe('usr_legacy_99');

    const withNull = buildNewAthleteFirestoreDocs({
      authUid: 'AbC123_xyz',
      existingAppUid: null,
      email: 'fresh@example.com',
      name: 'Fresh Sporcu',
      username: 'fresh.sp',
      nowIso,
    });
    expect(withNull.appUid).toBe('usr_AbC123_xyz');
  });

  it('throws on invalid authUid, invalid existingAppUid, reserved admin username, or invalid email', () => {
    const nowIso = '2026-12-29T21:00:00.000Z';
    expect(() =>
      buildNewAthleteFirestoreDocs({
        authUid: 'admin',
        email: 'a@b.co',
        name: 'Test',
        username: 'testuser',
        nowIso,
      })
    ).toThrow();
    expect(() =>
      buildNewAthleteFirestoreDocs({
        authUid: 'fb.Uid:987!',
        email: 'a@b.co',
        name: 'Test',
        username: 'testuser',
        nowIso,
      })
    ).toThrow(/Auth UID/);
    expect(() =>
      buildNewAthleteFirestoreDocs({
        authUid: 'a'.repeat(65),
        email: 'a@b.co',
        name: 'Test',
        username: 'testuser',
        nowIso,
      })
    ).toThrow(/Auth UID/);
    expect(() =>
      buildNewAthleteFirestoreDocs({
        authUid: 'uid1',
        existingAppUid: 'usr_admin',
        email: 'a@b.co',
        name: 'Test',
        username: 'testuser',
        nowIso,
      })
    ).toThrow();
    expect(() =>
      buildNewAthleteFirestoreDocs({
        authUid: 'uid1',
        existingAppUid: 'bad_id',
        email: 'a@b.co',
        name: 'Test',
        username: 'testuser',
        nowIso,
      })
    ).toThrow();
    expect(() =>
      buildNewAthleteFirestoreDocs({
        authUid: 'uid1',
        email: 'a@b.co',
        name: 'Test',
        username: 'admin',
        nowIso,
      })
    ).toThrow();
    expect(() =>
      buildNewAthleteFirestoreDocs({
        authUid: 'uid1',
        email: 'invalid-email',
        name: 'Test',
        username: 'testuser',
        nowIso,
      })
    ).toThrow();
  });
});
