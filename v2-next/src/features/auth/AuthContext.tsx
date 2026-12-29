'use client';

import { onAuthStateChanged } from 'firebase/auth';
import { doc, getDoc } from 'firebase/firestore';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import {
  authRepository,
  type AuthResolutionResult,
  type AuthUserIdentity,
  type OwnProfilePatch,
  type RegisterAthleteInput,
  type UserRoleInfo,
} from '@/data/firebase/auth-repository';
import { getFirebaseServices } from '@/data/firebase/client';
import {
  clearDeviceKeys,
  readDeviceKeys,
  saveDeviceKeys,
  type DeviceKeys,
  type DeviceKeysPatch,
  type DeviceKeysStorage,
} from '@/data/local/device-keys';
import { toUsernameDocId } from '@/domain/auth/username-codec';
import { isReadOnlyShadowForUid } from '@/lib/write-guard';

export type AuthStatus =
  | 'loading'
  | 'signed_out'
  | 'pending_approval'
  | 'rejected'
  | 'needs_password_upgrade'
  | 'authenticated';

export interface AuthSessionUser {
  authUid: string;
  appUid: string;
  email: string;
  username: string;
  name: string;
  role: 'athlete' | 'admin';
  status: 'approved' | 'pending' | 'rejected';
  level: string;
  gender: string;
  avatar: string;
  mustChangePassword: boolean;
}

export interface AuthContextRepository {
  signInWithCredentials(
    rawInput: string,
    password: string
  ): Promise<AuthResolutionResult>;
  signInWithGoogle(): Promise<AuthResolutionResult>;
  registerAthleteApplication(
    input: RegisterAthleteInput
  ): Promise<{ ok: boolean; status?: 'pending'; error?: string }>;
  requestPasswordReset(
    rawInput: string
  ): Promise<{ ok: boolean; error?: string }>;
  upgradeCurrentPassword(
    newPassword: string,
    context?: { username?: string; name?: string; email?: string }
  ): Promise<{ ok: boolean; error?: string }>;
  getUserRoleCached(authUid: string): Promise<UserRoleInfo | null>;
  getUserProfileDoc(authUid: string): Promise<Record<string, unknown> | null>;
  updateOwnProfile(
    authUid: string,
    appUid: string,
    patch: OwnProfilePatch
  ): Promise<{ ok: boolean; error?: string }>;
  signOutCurrentUser(): Promise<void>;
  clearRoleCache(authUid?: string): void;
}

export type AuthStateSubscription = (
  onUser: (user: AuthUserIdentity | null) => void
) => () => void;

export interface AuthContextValue {
  status: AuthStatus;
  user: AuthSessionUser | null;
  isAdmin: boolean;
  isShadowMode: boolean;
  deviceKeys: DeviceKeys;
  authError: string | null;
  signIn(identifier: string, password: string): Promise<AuthResolutionResult>;
  signInWithGoogle(): Promise<AuthResolutionResult>;
  register(
    input: RegisterAthleteInput
  ): Promise<{ ok: boolean; status?: 'pending'; error?: string }>;
  requestPasswordReset(
    identifier: string
  ): Promise<{ ok: boolean; error?: string }>;
  upgradePassword(
    newPassword: string
  ): Promise<{ ok: boolean; error?: string }>;
  updateProfile(
    patch: OwnProfilePatch
  ): Promise<{ ok: boolean; error?: string }>;
  syncCurrentUserIdentity(patch: {
    name?: string;
    username?: string;
    email?: string | null;
  }): void;
  saveLocalDeviceKeys(keys: DeviceKeysPatch): void;
  clearLocalDeviceKeys(): void;
  signOut(): Promise<void>;
  refreshSession(): Promise<void>;
  clearAuthError(): void;
}

export interface AuthProviderProps {
  children: ReactNode;
  repository?: AuthContextRepository;
  subscribeAuthState?: AuthStateSubscription;
  getCurrentAuthUser?: () => AuthUserIdentity | null;
  storage?: DeviceKeysStorage | null;
}

function createEmptyDeviceKeys(): DeviceKeys {
  return {
    geminiApiKey: '',
    tredictToken: '',
    intervalsToken: '',
    hasLegacyWatchVault: false,
  };
}

function pickString(value: unknown, fallback = ''): string {
  return typeof value === 'string' ? value.trim() : fallback;
}

function resolveProfileStatus(
  rawStatus: unknown
): 'approved' | 'pending' | 'rejected' {
  const s = pickString(rawStatus);
  if (s === 'approved' || s === 'active') return 'approved';
  if (s === 'rejected') return 'rejected';
  return 'pending';
}

function pickAppUid(
  profileDoc: Record<string, unknown> | null,
  roleInfo: UserRoleInfo | null,
  authUid: string
): string {
  const profileId = pickString(profileDoc?.id);
  if (profileId) return profileId;
  if (roleInfo?.appUid) return roleInfo.appUid;
  return `usr_${authUid}`;
}

function buildSessionUserFromProfile(
  authUid: string,
  fallbackEmail: string | null,
  profileDoc: Record<string, unknown>,
  roleInfo: UserRoleInfo | null,
  resolvedStatus: 'approved' | 'pending' | 'rejected'
): AuthSessionUser {
  const appUid = pickAppUid(profileDoc, roleInfo, authUid);
  const email = pickString(profileDoc.email, pickString(fallbackEmail)).toLowerCase();
  const username = pickString(profileDoc.username);
  const name = pickString(profileDoc.name).slice(0, 120) || 'Sporcu';
  // Fail closed: only approved/upgrade accounts with verified user_roles.role === 'admin' are admin.
  const role: 'athlete' | 'admin' =
    resolvedStatus === 'approved' && roleInfo?.role === 'admin' ? 'admin' : 'athlete';

  return {
    authUid,
    appUid,
    email,
    username,
    name,
    role,
    status: resolvedStatus,
    level: pickString(profileDoc.level),
    gender: pickString(profileDoc.gender),
    avatar: pickString(profileDoc.avatar),
    mustChangePassword: profileDoc.mustChangePassword === true,
  };
}

async function defaultGetUserProfileDoc(
  authUid: string
): Promise<Record<string, unknown> | null> {
  const services = getFirebaseServices();
  if (!services) {
    return null;
  }
  const snap = await getDoc(doc(services.db, 'user_profiles', authUid));
  return snap.exists() ? (snap.data() as Record<string, unknown>) : null;
}

const defaultAuthContextRepository: AuthContextRepository = {
  signInWithCredentials: authRepository.signInWithCredentials,
  signInWithGoogle: authRepository.signInWithGoogle,
  registerAthleteApplication: authRepository.registerAthleteApplication,
  requestPasswordReset: authRepository.requestPasswordReset,
  upgradeCurrentPassword: authRepository.upgradeCurrentPassword,
  getUserRoleCached: authRepository.getUserRoleCached,
  getUserProfileDoc: defaultGetUserProfileDoc,
  updateOwnProfile: authRepository.updateOwnProfile,
  signOutCurrentUser: authRepository.signOutCurrentUser,
  clearRoleCache: authRepository.clearRoleCache,
};

function defaultSubscribeAuthState(
  onUser: (user: AuthUserIdentity | null) => void
): () => void {
  const services = getFirebaseServices();
  if (!services) {
    onUser(null);
    return () => {};
  }
  try {
    return onAuthStateChanged(
      services.auth,
      (fbUser) => {
        if (!fbUser) {
          onUser(null);
          return;
        }
        onUser({
          uid: fbUser.uid,
          email: fbUser.email,
          displayName: fbUser.displayName,
        });
      },
      () => {
        onUser(null);
      }
    );
  } catch {
    onUser(null);
    return () => {};
  }
}

function defaultGetCurrentAuthUser(): AuthUserIdentity | null {
  const services = getFirebaseServices();
  const user = services?.auth.currentUser;
  if (!user) return null;
  return {
    uid: user.uid,
    email: user.email,
    displayName: user.displayName,
  };
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({
  children,
  repository = defaultAuthContextRepository,
  subscribeAuthState = defaultSubscribeAuthState,
  getCurrentAuthUser = defaultGetCurrentAuthUser,
  storage,
}: AuthProviderProps) {
  const [status, setStatus] = useState<AuthStatus>('loading');
  const [user, setUser] = useState<AuthSessionUser | null>(null);
  const [deviceKeys, setDeviceKeys] = useState<DeviceKeys>(createEmptyDeviceKeys);
  const [authError, setAuthError] = useState<string | null>(null);

  const mountedRef = useRef(true);
  const sessionVersionRef = useRef(0);
  const inFlightAuthActionsRef = useRef(0);
  const holdTerminalAuthStatusRef = useRef(false);
  const activeIdentityRef = useRef<{ authUid: string; appUid: string | null } | null>(null);
  const statusRef = useRef<AuthStatus>(status);
  const userRef = useRef<AuthSessionUser | null>(user);

  statusRef.current = status;
  userRef.current = user;

  const commitIfCurrent = useCallback((version: number, apply: () => void) => {
    if (!mountedRef.current || version !== sessionVersionRef.current) {
      return false;
    }
    apply();
    return true;
  }, []);

  const readKeysForUid = useCallback(
    (appUid: string): DeviceKeys =>
      storage !== undefined ? readDeviceKeys(appUid, storage) : readDeviceKeys(appUid),
    [storage]
  );

  // T70: Synchronously wipe every piece of in-memory session state before loading another user.
  const wipeSessionState = useCallback(
    (nextStatus: AuthStatus, nextError: string | null = null) => {
      activeIdentityRef.current = null;
      statusRef.current = nextStatus;
      userRef.current = null;
      setStatus(nextStatus);
      setUser(null);
      setDeviceKeys(createEmptyDeviceKeys());
      setAuthError(nextError);
    },
    []
  );

  const hydrateAuthUser = useCallback(
    async (fbUser: AuthUserIdentity, forceReload = false) => {
      const prev = activeIdentityRef.current;
      if (
        !forceReload &&
        prev?.authUid === fbUser.uid &&
        (statusRef.current === 'authenticated' ||
          statusRef.current === 'needs_password_upgrade')
      ) {
        return;
      }

      const reqVersion = ++sessionVersionRef.current;
      holdTerminalAuthStatusRef.current = false;

      if (prev && prev.authUid !== fbUser.uid) {
        repository.clearRoleCache(prev.authUid);
      } else if (forceReload) {
        repository.clearRoleCache(fbUser.uid);
      }

      // Immediately clear previous user state before any async boundary (T70).
      wipeSessionState('loading', null);
      activeIdentityRef.current = { authUid: fbUser.uid, appUid: null };

      let profileDoc: Record<string, unknown> | null;
      let roleInfo: UserRoleInfo | null;
      try {
        [profileDoc, roleInfo] = await Promise.all([
          repository.getUserProfileDoc(fbUser.uid),
          repository.getUserRoleCached(fbUser.uid),
        ]);
      } catch {
        commitIfCurrent(reqVersion, () => {
          holdTerminalAuthStatusRef.current = true;
          wipeSessionState(
            'signed_out',
            'Hesap bilgileri doğrulanamadı. Lütfen tekrar deneyin.'
          );
          void repository.signOutCurrentUser().catch(() => {});
        });
        return;
      }

      if (!mountedRef.current || reqVersion !== sessionVersionRef.current) {
        return;
      }

      if (!profileDoc) {
        if (roleInfo?.role === 'admin') {
          const email = pickString(fbUser.email).toLowerCase();
          const adminUser: AuthSessionUser = {
            authUid: fbUser.uid,
            appUid: roleInfo.appUid || 'usr_admin',
            email,
            username: toUsernameDocId(email.split('@')[0] || '') || 'admin',
            name: pickString(fbUser.displayName).slice(0, 120) || 'Yönetici',
            role: 'admin',
            status: 'approved',
            level: 'İleri Seviye',
            gender: 'Belirtilmedi',
            avatar: 'AD',
            mustChangePassword: false,
          };
          const nextKeys = readKeysForUid(adminUser.appUid);
          holdTerminalAuthStatusRef.current = false;
          activeIdentityRef.current = {
            authUid: adminUser.authUid,
            appUid: adminUser.appUid,
          };
          statusRef.current = 'authenticated';
          userRef.current = adminUser;
          setStatus('authenticated');
          setUser(adminUser);
          setDeviceKeys(nextKeys);
          setAuthError(null);
          return;
        }
        holdTerminalAuthStatusRef.current = true;
        wipeSessionState(
          'pending_approval',
          'Hesap profiliniz bulunamadı veya yönetici onayı bekliyor.'
        );
        void repository.signOutCurrentUser().catch(() => {});
        return;
      }

      const accountStatus = resolveProfileStatus(profileDoc.status);
      const sessionUser = buildSessionUserFromProfile(
        fbUser.uid,
        fbUser.email,
        profileDoc,
        roleInfo,
        accountStatus
      );

      if (accountStatus === 'pending') {
        holdTerminalAuthStatusRef.current = true;
        activeIdentityRef.current = null;
        statusRef.current = 'pending_approval';
        userRef.current = sessionUser;
        setStatus('pending_approval');
        setUser(sessionUser);
        setDeviceKeys(createEmptyDeviceKeys());
        setAuthError(
          'Hesabınız yönetici onayı bekliyor. Onaylandıktan sonra giriş yapabilirsiniz.'
        );
        void repository.signOutCurrentUser().catch(() => {});
        return;
      }

      if (accountStatus === 'rejected') {
        holdTerminalAuthStatusRef.current = true;
        activeIdentityRef.current = null;
        statusRef.current = 'rejected';
        userRef.current = sessionUser;
        setStatus('rejected');
        setUser(sessionUser);
        setDeviceKeys(createEmptyDeviceKeys());
        setAuthError(
          'Önceki üyelik başvurunuz onaylanmadı. Dilerseniz tekrar başvuru gönderebilirsiniz.'
        );
        void repository.signOutCurrentUser().catch(() => {});
        return;
      }

      if (sessionUser.mustChangePassword) {
        activeIdentityRef.current = {
          authUid: sessionUser.authUid,
          appUid: sessionUser.appUid,
        };
        statusRef.current = 'needs_password_upgrade';
        userRef.current = sessionUser;
        setStatus('needs_password_upgrade');
        setUser(sessionUser);
        setDeviceKeys(createEmptyDeviceKeys());
        setAuthError('Devam etmek için geçici şifrenizi yenilemeniz gerekiyor.');
        return;
      }

      const nextKeys = readKeysForUid(sessionUser.appUid);
      activeIdentityRef.current = {
        authUid: sessionUser.authUid,
        appUid: sessionUser.appUid,
      };
      statusRef.current = 'authenticated';
      userRef.current = sessionUser;
      setStatus('authenticated');
      setUser(sessionUser);
      setDeviceKeys(nextKeys);
      setAuthError(null);
    },
    [commitIfCurrent, readKeysForUid, repository, wipeSessionState]
  );

  useEffect(() => {
    mountedRef.current = true;

    const unsubscribe = subscribeAuthState((fbUser) => {
      if (!mountedRef.current) {
        return;
      }
      if (inFlightAuthActionsRef.current > 0) {
        return;
      }
      if (!fbUser) {
        // Preserve explicit pending_approval / rejected banners after repository auto-sign-out.
        if (
          holdTerminalAuthStatusRef.current &&
          (statusRef.current === 'pending_approval' ||
            statusRef.current === 'rejected')
        ) {
          return;
        }
        // Preserve authError when already signed out (e.g. redundant null after failed sign-in).
        if (
          activeIdentityRef.current === null &&
          statusRef.current === 'signed_out'
        ) {
          return;
        }
        const prevAuthUid = activeIdentityRef.current?.authUid;
        sessionVersionRef.current += 1;
        holdTerminalAuthStatusRef.current = false;
        if (prevAuthUid) {
          repository.clearRoleCache(prevAuthUid);
        } else {
          repository.clearRoleCache();
        }
        wipeSessionState('signed_out', null);
        return;
      }

      void hydrateAuthUser(fbUser, false);
    });

    return () => {
      mountedRef.current = false;
      sessionVersionRef.current += 1;
      unsubscribe();
    };
  }, [hydrateAuthUser, repository, subscribeAuthState, wipeSessionState]);

  const applyAuthResolution = useCallback(
    async (
      res: AuthResolutionResult,
      reqVersion: number
    ): Promise<AuthResolutionResult> => {
      if (!mountedRef.current || reqVersion !== sessionVersionRef.current) {
        return res;
      }

      if (res.status === 'approved' || res.status === 'needs_password_upgrade') {
        let profileDoc: Record<string, unknown> | null = null;
        try {
          profileDoc = await repository.getUserProfileDoc(res.authUid);
        } catch {
          profileDoc = null;
        }
        if (!mountedRef.current || reqVersion !== sessionVersionRef.current) {
          return res;
        }

        const isUpgradeRequired = res.status === 'needs_password_upgrade';
        const sessionUser: AuthSessionUser = {
          authUid: res.authUid,
          appUid: res.appUid,
          email: res.email,
          username: res.username,
          name: res.name,
          role: res.role === 'admin' ? 'admin' : 'athlete',
          status: 'approved',
          level: pickString(profileDoc?.level),
          gender: pickString(profileDoc?.gender),
          avatar: pickString(profileDoc?.avatar),
          mustChangePassword: isUpgradeRequired,
        };

        holdTerminalAuthStatusRef.current = false;
        activeIdentityRef.current = {
          authUid: sessionUser.authUid,
          appUid: sessionUser.appUid,
        };

        if (isUpgradeRequired) {
          statusRef.current = 'needs_password_upgrade';
          userRef.current = sessionUser;
          setStatus('needs_password_upgrade');
          setUser(sessionUser);
          setDeviceKeys(createEmptyDeviceKeys());
          setAuthError(res.message);
        } else {
          const nextKeys = readKeysForUid(sessionUser.appUid);
          statusRef.current = 'authenticated';
          userRef.current = sessionUser;
          setStatus('authenticated');
          setUser(sessionUser);
          setDeviceKeys(nextKeys);
          setAuthError(null);
        }
        return res;
      }

      if (res.status === 'pending_approval' || res.status === 'rejected') {
        const accountStatus =
          res.status === 'pending_approval' ? 'pending' : 'rejected';
        const terminalUser: AuthSessionUser | null =
          res.authUid || res.appUid
            ? {
                authUid: res.authUid ?? '',
                appUid: res.appUid ?? '',
                email: (res.email ?? '').toLowerCase(),
                username: res.username ?? '',
                name: res.name ?? 'Sporcu',
                role: 'athlete',
                status: accountStatus,
                level: '',
                gender: '',
                avatar: '',
                mustChangePassword: false,
              }
            : null;

        holdTerminalAuthStatusRef.current = true;
        activeIdentityRef.current = null;
        statusRef.current = res.status;
        userRef.current = terminalUser;
        setStatus(res.status);
        setUser(terminalUser);
        setDeviceKeys(createEmptyDeviceKeys());
        setAuthError(res.message);
        return res;
      }

      holdTerminalAuthStatusRef.current = false;
      wipeSessionState('signed_out', res.message);
      return res;
    },
    [readKeysForUid, repository, wipeSessionState]
  );

  const prepareAuthTransition = useCallback(
    async (reqVersion: number): Promise<boolean> => {
      const hadActiveIdentity = activeIdentityRef.current !== null;
      holdTerminalAuthStatusRef.current = false;
      repository.clearRoleCache();
      wipeSessionState('loading', null);
      if (hadActiveIdentity) {
        await repository.signOutCurrentUser().catch(() => {});
      }
      return mountedRef.current && reqVersion === sessionVersionRef.current;
    },
    [repository, wipeSessionState]
  );

  const signIn = useCallback(
    async (
      identifier: string,
      password: string
    ): Promise<AuthResolutionResult> => {
      const reqVersion = ++sessionVersionRef.current;
      inFlightAuthActionsRef.current += 1;
      try {
        const stillCurrent = await prepareAuthTransition(reqVersion);
        if (!stillCurrent) {
          return {
            status: 'error',
            message: 'Oturum işlemi iptal edildi.',
          };
        }
        const res = await repository.signInWithCredentials(identifier, password);
        return await applyAuthResolution(res, reqVersion);
      } catch {
        const fallback: AuthResolutionResult = {
          status: 'error',
          message: 'Giriş yapılamadı. Lütfen tekrar deneyin.',
        };
        commitIfCurrent(reqVersion, () => {
          wipeSessionState('signed_out', fallback.message);
        });
        return fallback;
      } finally {
        inFlightAuthActionsRef.current = Math.max(
          0,
          inFlightAuthActionsRef.current - 1
        );
      }
    },
    [
      applyAuthResolution,
      commitIfCurrent,
      prepareAuthTransition,
      repository,
      wipeSessionState,
    ]
  );

  const signInWithGoogle = useCallback(async (): Promise<AuthResolutionResult> => {
    const reqVersion = ++sessionVersionRef.current;
    inFlightAuthActionsRef.current += 1;
    try {
      const stillCurrent = await prepareAuthTransition(reqVersion);
      if (!stillCurrent) {
        return {
          status: 'error',
          message: 'Oturum işlemi iptal edildi.',
        };
      }
      const res = await repository.signInWithGoogle();
      return await applyAuthResolution(res, reqVersion);
    } catch {
      const fallback: AuthResolutionResult = {
        status: 'error',
        message: 'Google ile giriş yapılamadı. Lütfen tekrar deneyin.',
      };
      commitIfCurrent(reqVersion, () => {
        wipeSessionState('signed_out', fallback.message);
      });
      return fallback;
    } finally {
      inFlightAuthActionsRef.current = Math.max(
        0,
        inFlightAuthActionsRef.current - 1
      );
    }
  }, [
    applyAuthResolution,
    commitIfCurrent,
    prepareAuthTransition,
    repository,
    wipeSessionState,
  ]);

  const register = useCallback(
    async (
      input: RegisterAthleteInput
    ): Promise<{ ok: boolean; status?: 'pending'; error?: string }> => {
      const reqVersion = ++sessionVersionRef.current;
      inFlightAuthActionsRef.current += 1;
      try {
        const stillCurrent = await prepareAuthTransition(reqVersion);
        if (!stillCurrent) {
          return { ok: false, error: 'Oturum işlemi iptal edildi.' };
        }
        const res = await repository.registerAthleteApplication(input);
        commitIfCurrent(reqVersion, () => {
          if (res.ok) {
            holdTerminalAuthStatusRef.current = true;
            wipeSessionState(
              'pending_approval',
              'Başvurunuz alındı. Hesabınız yönetici onayı bekliyor.'
            );
          } else {
            holdTerminalAuthStatusRef.current = false;
            wipeSessionState('signed_out', res.error ?? 'Kayıt oluşturulamadı.');
          }
        });
        return res;
      } catch {
        const fallback = { ok: false, error: 'Kayıt oluşturulamadı.' };
        commitIfCurrent(reqVersion, () => {
          holdTerminalAuthStatusRef.current = false;
          wipeSessionState('signed_out', fallback.error);
        });
        return fallback;
      } finally {
        inFlightAuthActionsRef.current = Math.max(
          0,
          inFlightAuthActionsRef.current - 1
        );
      }
    },
    [commitIfCurrent, prepareAuthTransition, repository, wipeSessionState]
  );

  const requestPasswordReset = useCallback(
    async (identifier: string): Promise<{ ok: boolean; error?: string }> => {
      const res = await repository.requestPasswordReset(identifier);
      if (mountedRef.current) {
        if (res.ok) {
          setAuthError(null);
        } else {
          setAuthError(res.error ?? 'Şifre sıfırlama bağlantısı gönderilemedi.');
        }
      }
      return res;
    },
    [repository]
  );

  const upgradePassword = useCallback(
    async (newPassword: string): Promise<{ ok: boolean; error?: string }> => {
      const currentUser = userRef.current;
      const reqVersion = sessionVersionRef.current;
      if (
        (statusRef.current !== 'needs_password_upgrade' &&
          statusRef.current !== 'authenticated') ||
        !currentUser
      ) {
        return { ok: false, error: 'Aktif oturum bulunamadı.' };
      }

      const res = await repository.upgradeCurrentPassword(newPassword, {
        username: currentUser.username,
        name: currentUser.name,
        email: currentUser.email,
      });

      commitIfCurrent(reqVersion, () => {
        if (!res.ok) {
          setAuthError(res.error ?? 'Şifre güncellenemedi.');
          return;
        }
        const upgradedUser: AuthSessionUser = {
          ...currentUser,
          mustChangePassword: false,
        };
        const nextKeys = readKeysForUid(upgradedUser.appUid);
        holdTerminalAuthStatusRef.current = false;
        statusRef.current = 'authenticated';
        userRef.current = upgradedUser;
        setStatus('authenticated');
        setUser(upgradedUser);
        setDeviceKeys(nextKeys);
        setAuthError(null);
      });

      return res;
    },
    [commitIfCurrent, readKeysForUid, repository]
  );

  const updateProfile = useCallback(
    async (patch: OwnProfilePatch): Promise<{ ok: boolean; error?: string }> => {
      const currentUser = userRef.current;
      const reqVersion = sessionVersionRef.current;
      if (statusRef.current !== 'authenticated' || !currentUser) {
        return { ok: false, error: 'Aktif oturum bulunamadı.' };
      }

      if (!patch || typeof patch !== 'object') {
        return { ok: false, error: 'Geçersiz profil bilgisi.' };
      }

      // Strictly whitelist and sanitize allowed profile display fields before Firestore write.
      const sanitizedPatch: Pick<
        OwnProfilePatch,
        'name' | 'avatar' | 'level' | 'gender'
      > = {};

      if ('name' in patch && patch.name !== undefined) {
        const trimmedName =
          typeof patch.name === 'string'
            ? patch.name.trim().replace(/\s+/g, ' ').slice(0, 120)
            : '';
        if (!trimmedName) {
          const error = 'Ad Soyad boş bırakılamaz.';
          setAuthError(error);
          return { ok: false, error };
        }
        sanitizedPatch.name = trimmedName;
      }
      if (typeof patch.avatar === 'string') {
        sanitizedPatch.avatar = patch.avatar.trim();
      }
      if (typeof patch.level === 'string') {
        sanitizedPatch.level = patch.level.trim();
      }
      if (typeof patch.gender === 'string') {
        sanitizedPatch.gender = patch.gender.trim();
      }

      if (Object.keys(sanitizedPatch).length === 0) {
        return { ok: true };
      }

      const res = await repository.updateOwnProfile(
        currentUser.authUid,
        currentUser.appUid,
        sanitizedPatch
      );

      commitIfCurrent(reqVersion, () => {
        if (!res.ok) {
          setAuthError(res.error ?? 'Profil güncellenemedi.');
          return;
        }
        // Functional update prevents concurrent profile edits from clobbering each other.
        setUser((prev) => {
          if (!prev || prev.authUid !== currentUser.authUid) {
            return prev;
          }
          const merged: AuthSessionUser = { ...prev, ...sanitizedPatch };
          userRef.current = merged;
          return merged;
        });
        setAuthError(null);
      });

      return res;
    },
    [commitIfCurrent, repository]
  );

  const syncCurrentUserIdentity = useCallback(
    (patch: { name?: string; username?: string; email?: string | null }): void => {
      if (statusRef.current !== 'authenticated' || !userRef.current) {
        return;
      }
      const activeAuthUid = userRef.current.authUid;
      setUser((prev) => {
        if (!prev || prev.authUid !== activeAuthUid) {
          return prev;
        }
        const nextName =
          typeof patch.name === 'string' && patch.name.trim()
            ? patch.name.trim().replace(/\s+/g, ' ').slice(0, 120)
            : prev.name;
        const nextUsername =
          typeof patch.username === 'string' && patch.username.trim()
            ? patch.username.trim()
            : prev.username;
        const nextEmail =
          patch.email === undefined
            ? prev.email
            : patch.email === null
              ? ''
              : patch.email.trim().toLowerCase();
        const merged: AuthSessionUser = {
          ...prev,
          name: nextName,
          username: nextUsername,
          email: nextEmail,
        };
        userRef.current = merged;
        return merged;
      });
    },
    []
  );

  const saveLocalDeviceKeys = useCallback(
    (keys: DeviceKeysPatch): void => {
      const currentUser = userRef.current;
      if (statusRef.current !== 'authenticated' || !currentUser?.appUid) {
        return;
      }
      if (storage !== undefined) {
        saveDeviceKeys(currentUser.appUid, keys, storage);
      } else {
        saveDeviceKeys(currentUser.appUid, keys);
      }
      setDeviceKeys(readKeysForUid(currentUser.appUid));
    },
    [readKeysForUid, storage]
  );

  const clearLocalDeviceKeys = useCallback((): void => {
    const currentUser = userRef.current;
    if (statusRef.current === 'authenticated' && currentUser?.appUid) {
      if (storage !== undefined) {
        clearDeviceKeys(currentUser.appUid, storage);
      } else {
        clearDeviceKeys(currentUser.appUid);
      }
    }
    setDeviceKeys(createEmptyDeviceKeys());
  }, [storage]);

  const signOut = useCallback(async (): Promise<void> => {
    sessionVersionRef.current += 1;
    holdTerminalAuthStatusRef.current = false;
    repository.clearRoleCache();
    wipeSessionState('signed_out', null);
    await repository.signOutCurrentUser().catch(() => {});
  }, [repository, wipeSessionState]);

  const refreshSession = useCallback(async (): Promise<void> => {
    const currentAuthUser = getCurrentAuthUser();
    if (!currentAuthUser) {
      if (
        holdTerminalAuthStatusRef.current &&
        (statusRef.current === 'pending_approval' ||
          statusRef.current === 'rejected')
      ) {
        return;
      }
      sessionVersionRef.current += 1;
      repository.clearRoleCache();
      wipeSessionState('signed_out', null);
      return;
    }
    await hydrateAuthUser(currentAuthUser, true);
  }, [getCurrentAuthUser, hydrateAuthUser, repository, wipeSessionState]);

  const clearAuthError = useCallback((): void => {
    setAuthError(null);
  }, []);

  const isAdmin = status === 'authenticated' && user?.role === 'admin';
  const isShadowMode = isReadOnlyShadowForUid(
    status === 'authenticated' || status === 'needs_password_upgrade'
      ? (user?.appUid ?? null)
      : null
  );

  const value = useMemo<AuthContextValue>(
    () => ({
      status,
      user,
      isAdmin,
      isShadowMode,
      deviceKeys,
      authError,
      signIn,
      signInWithGoogle,
      register,
      requestPasswordReset,
      upgradePassword,
      updateProfile,
      syncCurrentUserIdentity,
      saveLocalDeviceKeys,
      clearLocalDeviceKeys,
      signOut,
      refreshSession,
      clearAuthError,
    }),
    [
      authError,
      clearAuthError,
      clearLocalDeviceKeys,
      deviceKeys,
      isAdmin,
      isShadowMode,
      refreshSession,
      register,
      requestPasswordReset,
      saveLocalDeviceKeys,
      signIn,
      signInWithGoogle,
      signOut,
      status,
      syncCurrentUserIdentity,
      updateProfile,
      upgradePassword,
      user,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useOptionalAuth(): AuthContextValue | null {
  return useContext(AuthContext);
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider.');
  }
  return ctx;
}
