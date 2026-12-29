import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  setDoc,
} from 'firebase/firestore';
import {
  sortUsersWithSelfFirst,
  validateAdminIdentityUpdate,
  type AdminIdentityDraft,
  type AdminUserRecord,
} from '@/domain/auth/user-list-rules';
import {
  decodeUsernameAuthEmail,
  encodeUsernameAuthEmail,
  isValidUsernameDocId,
  toUsernameDocId,
} from '@/domain/auth/username-codec';
import { dropUndefinedKeys } from '@/domain/customs/drop-undefined';
import { stripForbiddenCloudSecrets } from '@/lib/non-destructive-merge';
import {
  assertCloudWriteAllowed,
  type WriteGuardConfig,
} from '@/lib/write-guard';
import { authRepository, type UserRoleInfo } from './auth-repository';
import { getFirebaseServices } from './client';

export const ADMIN_LIST_MIN_THROTTLE_MS = 60 * 1000;
export const ADMIN_LIST_CACHE_TTL_MS = 10 * 60 * 1000;

export interface AdminRepositoryDeps {
  getCurrentAuthUser(): { uid: string; email: string | null } | null;
  getAdminRole(authUid: string): Promise<UserRoleInfo | null>;
  listUserProfileDocs(): Promise<Record<string, unknown>[]>;
  getUserProfileDoc(authUid: string): Promise<Record<string, unknown> | null>;
  setUserProfileDoc(authUid: string, data: Record<string, unknown>): Promise<void>;
  getUserRoleDoc(authUid: string): Promise<Record<string, unknown> | null>;
  setUserRoleDoc(authUid: string, data: Record<string, unknown>): Promise<void>;
  getUsernameDoc(unameKey: string): Promise<Record<string, unknown> | null>;
  setUsernameDoc(unameKey: string, data: Record<string, unknown>): Promise<void>;
  deleteUsernameDoc(unameKey: string): Promise<void>;
  now?: () => number;
  writeGuardConfig?: WriteGuardConfig;
}

function sanitizePayload(payload: Record<string, unknown>): Record<string, unknown> {
  const { sanitized } = stripForbiddenCloudSecrets(payload);
  return dropUndefinedKeys(sanitized);
}

function toAdminUserRecord(raw: Record<string, unknown>): AdminUserRecord | null {
  const { sanitized } = stripForbiddenCloudSecrets(raw);
  const id = typeof sanitized.id === 'string' ? sanitized.id.trim() : '';
  if (!id) return null;

  const rawStatus = typeof sanitized.status === 'string' ? sanitized.status.trim() : '';
  const status: AdminUserRecord['status'] =
    rawStatus === 'approved' || rawStatus === 'active'
      ? 'approved'
      : rawStatus === 'rejected'
        ? 'rejected'
        : 'pending';

  const role: AdminUserRecord['role'] = sanitized.role === 'admin' ? 'admin' : 'athlete';

  return {
    id,
    authUid: typeof sanitized.authUid === 'string' ? sanitized.authUid.trim() : undefined,
    username: typeof sanitized.username === 'string' ? sanitized.username.trim() : '',
    name: typeof sanitized.name === 'string' && sanitized.name.trim() ? sanitized.name.trim() : 'Sporcu',
    email: typeof sanitized.email === 'string' ? sanitized.email.trim().toLowerCase() : null,
    role,
    status,
    level: typeof sanitized.level === 'string' ? sanitized.level : undefined,
    gender: typeof sanitized.gender === 'string' ? sanitized.gender : undefined,
    avatar: typeof sanitized.avatar === 'string' ? sanitized.avatar : undefined,
    createdAt:
      typeof sanitized.createdAt === 'number' || typeof sanitized.createdAt === 'string'
        ? sanitized.createdAt
        : null,
    approvedAt:
      typeof sanitized.approvedAt === 'number' || typeof sanitized.approvedAt === 'string'
        ? sanitized.approvedAt
        : null,
  };
}

export function createAdminRepository(deps: AdminRepositoryDeps) {
  const now = deps.now ?? (() => Date.now());
  let usersCache: { users: AdminUserRecord[]; at: number } | null = null;

  function patchCache(
    targetAuthUid: string,
    updater: (record: AdminUserRecord) => AdminUserRecord
  ): void {
    if (!usersCache) return;
    usersCache = {
      at: usersCache.at,
      users: usersCache.users.map((entry) =>
        entry.authUid === targetAuthUid ? updater(entry) : entry
      ),
    };
  }

  async function assertVerifiedAdmin(
    adminAppUid: string
  ): Promise<{ authUid: string; appUid: string }> {
    const currentUser = deps.getCurrentAuthUser();
    if (!currentUser?.uid) {
      throw new Error('Bu işlem için yönetici oturumu gerekli.');
    }

    const roleInfo = await deps.getAdminRole(currentUser.uid);
    if (!roleInfo || roleInfo.role !== 'admin') {
      throw new Error('Bu işlem için yönetici yetkisi gerekli.');
    }

    return {
      authUid: currentUser.uid,
      appUid: roleInfo.appUid ?? adminAppUid,
    };
  }

  async function listAllUsersForAdmin(
    adminAppUid: string,
    options?: { force?: boolean }
  ): Promise<AdminUserRecord[]> {
    await assertVerifiedAdmin(adminAppUid);

    if (usersCache) {
      const age = now() - usersCache.at;
      if (!options?.force && age < ADMIN_LIST_CACHE_TTL_MS) {
        return sortUsersWithSelfFirst(usersCache.users, adminAppUid);
      }
      if (options?.force && age < ADMIN_LIST_MIN_THROTTLE_MS) {
        return sortUsersWithSelfFirst(usersCache.users, adminAppUid);
      }
    }

    const docs = await deps.listUserProfileDocs();
    const mapped: AdminUserRecord[] = [];
    for (const raw of docs) {
      const record = toAdminUserRecord(raw);
      if (record) {
        mapped.push(record);
      }
    }

    usersCache = { users: mapped, at: now() };
    return sortUsersWithSelfFirst(mapped, adminAppUid);
  }

  async function setUserApprovalStatus(
    adminAppUid: string,
    targetAuthUid: string,
    status: 'approved' | 'rejected'
  ): Promise<void> {
    const verified = await assertVerifiedAdmin(adminAppUid);
    assertCloudWriteAllowed(verified.appUid, 'admin-set-approval-status', deps.writeGuardConfig);

    const cleanTargetUid = String(targetAuthUid || '').trim();
    if (!cleanTargetUid) {
      throw new Error('Hedef kullanıcı kimliği geçersiz.');
    }
    if (status !== 'approved' && status !== 'rejected') {
      throw new Error('Geçersiz onay durumu.');
    }

    if (status === 'rejected') {
      const [targetRole, targetProfile] = await Promise.all([
        deps.getUserRoleDoc(cleanTargetUid),
        deps.getUserProfileDoc(cleanTargetUid),
      ]);
      const roleAppUid = typeof targetRole?.appUid === 'string' ? targetRole.appUid.trim() : '';
      const profileAppUid = typeof targetProfile?.id === 'string' ? targetProfile.id.trim() : '';
      const isSelfTarget =
        cleanTargetUid === verified.authUid ||
        (roleAppUid !== '' && (roleAppUid === verified.appUid || roleAppUid === adminAppUid)) ||
        (profileAppUid !== '' &&
          (profileAppUid === verified.appUid || profileAppUid === adminAppUid));
      if (roleAppUid === 'usr_admin' || profileAppUid === 'usr_admin') {
        throw new Error('Ana yönetici hesabı reddedilemez.');
      }
      if (isSelfTarget) {
        throw new Error('Kendi yönetici hesabınızı reddedemezsiniz.');
      }
      if (targetRole?.role === 'admin' || targetProfile?.role === 'admin') {
        throw new Error('Önce yönetici yetkisini kaldırın.');
      }
    }

    const nowMs = now();
    const payload = sanitizePayload({
      status,
      updatedAt: nowMs,
      ...(status === 'approved' ? { approvedAt: nowMs } : {}),
    });

    await deps.setUserProfileDoc(cleanTargetUid, payload);
    patchCache(cleanTargetUid, (u) => ({
      ...u,
      status,
      ...(status === 'approved' ? { approvedAt: nowMs } : {}),
    }));
  }

  async function updateAthleteIdentity(
    adminAppUid: string,
    targetUser: AdminUserRecord,
    draft: AdminIdentityDraft,
    allUsers: readonly AdminUserRecord[]
  ): Promise<void> {
    const verified = await assertVerifiedAdmin(adminAppUid);
    assertCloudWriteAllowed(verified.appUid, 'admin-update-athlete-identity', deps.writeGuardConfig);

    const targetAuthUid = String(targetUser.authUid || '').trim();
    if (!targetAuthUid) {
      throw new Error('Hedef sporcunun Firebase kimliği bulunamadı.');
    }

    const validation = validateAdminIdentityUpdate(targetUser.id, draft, allUsers);
    if (!validation.valid) {
      throw new Error(validation.error ?? 'Kimlik bilgileri geçersiz.');
    }

    const oldUname = toUsernameDocId(targetUser.username);
    const newUname = validation.normalized.username;
    const normalizedName = validation.normalized.name;
    const normalizedEmail = validation.normalized.email;

    if (newUname !== oldUname && newUname !== 'admin') {
      const existingMapping = await deps.getUsernameDoc(newUname);
      if (existingMapping && String(existingMapping.authUid ?? '') !== targetAuthUid) {
        throw new Error('Bu kullanıcı adı bulutta başka bir hesaba tanımlı.');
      }
    }

    const existingProfile = await deps.getUserProfileDoc(targetAuthUid);
    let oldUsernameAuthEmail = '';
    if (oldUname && oldUname !== 'admin' && isValidUsernameDocId(oldUname)) {
      const oldMapping = await deps.getUsernameDoc(oldUname);
      if (oldMapping && typeof oldMapping.authEmail === 'string') {
        oldUsernameAuthEmail = decodeUsernameAuthEmail(oldMapping.authEmail);
      }
    }
    const existingFbAuthEmail =
      typeof existingProfile?.fbAuthEmail === 'string'
        ? existingProfile.fbAuthEmail.trim().toLowerCase()
        : '';
    // Preserve the real Firebase Auth login email; contact email edits must never break username login.
    const preservedAuthEmail =
      existingFbAuthEmail ||
      oldUsernameAuthEmail ||
      `${targetUser.id}@auth.celikkodu.app`;

    const nowMs = now();
    const profilePatch = sanitizePayload({
      username: newUname,
      name: normalizedName,
      email: normalizedEmail || null,
      updatedAt: nowMs,
    });

    // Reserve/write new usernames mapping FIRST so a failure never leaves user_profiles out of sync.
    if (newUname !== 'admin' && isValidUsernameDocId(newUname)) {
      const usernamePatch = sanitizePayload({
        authUid: targetAuthUid,
        appUid: targetUser.id,
        authEmail: encodeUsernameAuthEmail(preservedAuthEmail),
        updatedAt: nowMs,
      });
      await deps.setUsernameDoc(newUname, usernamePatch);
    }

    await deps.setUserProfileDoc(targetAuthUid, profilePatch);

    // Delete old mapping strictly after both new username mapping and profile update succeed.
    if (
      newUname !== 'admin' &&
      isValidUsernameDocId(newUname) &&
      oldUname &&
      oldUname !== newUname &&
      oldUname !== 'admin' &&
      isValidUsernameDocId(oldUname)
    ) {
      await deps.deleteUsernameDoc(oldUname);
    }

    patchCache(targetAuthUid, (u) => ({
      ...u,
      username: newUname,
      name: normalizedName,
      email: normalizedEmail || null,
    }));
  }

  async function setUserRole(
    adminAppUid: string,
    targetAuthUid: string,
    role: 'athlete' | 'admin'
  ): Promise<void> {
    const verified = await assertVerifiedAdmin(adminAppUid);
    assertCloudWriteAllowed(verified.appUid, 'admin-set-user-role', deps.writeGuardConfig);

    const cleanTargetUid = String(targetAuthUid || '').trim();
    if (!cleanTargetUid) {
      throw new Error('Hedef kullanıcı kimliği geçersiz.');
    }
    if (role !== 'athlete' && role !== 'admin') {
      throw new Error('Geçersiz kullanıcı rolü.');
    }

    const [targetRoleDoc, targetProfile] = await Promise.all([
      deps.getUserRoleDoc(cleanTargetUid),
      deps.getUserProfileDoc(cleanTargetUid),
    ]);
    const roleAppUid = typeof targetRoleDoc?.appUid === 'string' ? targetRoleDoc.appUid.trim() : '';
    const profileAppUid = typeof targetProfile?.id === 'string' ? targetProfile.id.trim() : '';
    const targetAppUid = roleAppUid || profileAppUid || null;
    const targetEmail =
      (typeof targetRoleDoc?.email === 'string' && targetRoleDoc.email.trim().toLowerCase()) ||
      (typeof targetProfile?.email === 'string' && targetProfile.email.trim().toLowerCase()) ||
      null;

    if (role !== 'admin') {
      const isSelfTarget =
        cleanTargetUid === verified.authUid ||
        (roleAppUid !== '' && (roleAppUid === verified.appUid || roleAppUid === adminAppUid)) ||
        (profileAppUid !== '' &&
          (profileAppUid === verified.appUid || profileAppUid === adminAppUid));
      if (roleAppUid === 'usr_admin' || profileAppUid === 'usr_admin') {
        throw new Error('Ana yönetici hesabının yetkisi düşürülemez.');
      }
      if (isSelfTarget) {
        throw new Error('Kendi yönetici yetkinizi düşüremezsiniz.');
      }
    }

    if (!targetProfile) {
      throw new Error('Hedef sporcu profili bulunamadı.');
    }

    const nowMs = now();
    const rolePayload = sanitizePayload({
      role,
      appUid: targetAppUid ?? undefined,
      email: targetEmail ?? undefined,
      updatedAt: nowMs,
    });
    const profilePayload = sanitizePayload({
      role,
      updatedAt: nowMs,
    });

    await Promise.all([
      deps.setUserRoleDoc(cleanTargetUid, rolePayload),
      deps.setUserProfileDoc(cleanTargetUid, profilePayload),
    ]);

    patchCache(cleanTargetUid, (u) => ({ ...u, role }));
  }

  return {
    listAllUsersForAdmin,
    setUserApprovalStatus,
    updateAthleteIdentity,
    setUserRole,
  };
}

function requireFirebaseServices() {
  const services = getFirebaseServices();
  if (!services) {
    throw new Error('Firebase istemci servisi kullanılamıyor.');
  }
  return services;
}

const defaultAdminDeps: AdminRepositoryDeps = {
  getCurrentAuthUser() {
    const services = getFirebaseServices();
    const user = services?.auth.currentUser;
    return user ? { uid: user.uid, email: user.email } : null;
  },
  getAdminRole(authUid) {
    return authRepository.getUserRoleCached(authUid);
  },
  async listUserProfileDocs() {
    const { db } = requireFirebaseServices();
    const snap = await getDocs(collection(db, 'user_profiles'));
    return snap.docs.map((d) => d.data() as Record<string, unknown>);
  },
  async getUserProfileDoc(authUid) {
    const { db } = requireFirebaseServices();
    const snap = await getDoc(doc(db, 'user_profiles', authUid));
    return snap.exists() ? (snap.data() as Record<string, unknown>) : null;
  },
  async setUserProfileDoc(authUid, data) {
    const { db } = requireFirebaseServices();
    await setDoc(doc(db, 'user_profiles', authUid), sanitizePayload(data), { merge: true });
  },
  async getUserRoleDoc(authUid) {
    const { db } = requireFirebaseServices();
    const snap = await getDoc(doc(db, 'user_roles', authUid));
    return snap.exists() ? (snap.data() as Record<string, unknown>) : null;
  },
  async setUserRoleDoc(authUid, data) {
    const { db } = requireFirebaseServices();
    await setDoc(doc(db, 'user_roles', authUid), sanitizePayload(data), { merge: true });
  },
  async getUsernameDoc(unameKey) {
    const { db } = requireFirebaseServices();
    const snap = await getDoc(doc(db, 'usernames', unameKey));
    return snap.exists() ? (snap.data() as Record<string, unknown>) : null;
  },
  async setUsernameDoc(unameKey, data) {
    const { db } = requireFirebaseServices();
    await setDoc(doc(db, 'usernames', unameKey), sanitizePayload(data), { merge: true });
  },
  async deleteUsernameDoc(unameKey) {
    const { db } = requireFirebaseServices();
    await deleteDoc(doc(db, 'usernames', unameKey));
  },
};

export const adminRepository = createAdminRepository(defaultAdminDeps);
