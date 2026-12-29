import {
  createUserWithEmailAndPassword,
  deleteUser,
  GoogleAuthProvider,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updatePassword,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  setDoc,
  where,
} from 'firebase/firestore';
import {
  buildNewAthleteFirestoreDocs,
  deriveUniqueUsernameCandidate,
  resolveGoogleSignInOutcome,
} from '@/domain/auth/google-onboarding';
import {
  evaluatePasswordSecurity,
  type PasswordSecurityContext,
} from '@/domain/auth/password-policy';
import {
  decodeUsernameAuthEmail,
  isValidUsernameDocId,
  toUsernameDocId,
} from '@/domain/auth/username-codec';
import { dropUndefinedKeys } from '@/domain/customs/drop-undefined';
import { stripForbiddenCloudSecrets } from '@/lib/non-destructive-merge';
import {
  assertCloudWriteAllowed,
  type WriteGuardConfig,
} from '@/lib/write-guard';
import { getFirebaseServices } from './client';

export const USER_ROLE_CACHE_TTL_MS = 10 * 60 * 1000;
const MAX_USERNAME_DISAMBIGUATION_ATTEMPTS = 20;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const SYNTHETIC_AUTH_EMAIL_SUFFIX = '@auth.celikkodu.app';

export interface AuthUserIdentity {
  uid: string;
  email: string | null;
  displayName?: string | null;
}

export interface UserRoleInfo {
  role: 'athlete' | 'admin';
  appUid: string | null;
}

export type AuthResolutionResult =
  | {
      status: 'approved';
      appUid: string;
      authUid: string;
      email: string;
      role: 'athlete' | 'admin';
      username: string;
      name: string;
    }
  | {
      status: 'needs_password_upgrade';
      appUid: string;
      authUid: string;
      email: string;
      role: 'athlete' | 'admin';
      username: string;
      name: string;
      message: string;
    }
  | {
      status: 'pending_approval';
      appUid?: string;
      authUid?: string;
      email?: string;
      username?: string;
      name?: string;
      message: string;
    }
  | {
      status: 'rejected';
      appUid?: string;
      authUid?: string;
      email?: string;
      username?: string;
      name?: string;
      canReapply: true;
      message: string;
    }
  | {
      status: 'email_collision';
      authUid?: string;
      email?: string;
      message: string;
    }
  | {
      status: 'invalid_credentials' | 'error';
      message: string;
      errorCode?: string;
    };

export interface RegisterAthleteInput {
  name: string;
  username: string;
  email: string;
  password: string;
  level?: string;
  gender?: string;
  avatar?: string;
}

export interface OwnProfilePatch {
  name?: string;
  avatar?: string;
  theme?: string;
  level?: string;
  gender?: string;
  weights?: Record<string, string>;
  email?: string | null;
  passwordStrengthLevel?: string;
  passwordUpdatedAt?: number | string | null;
  mustChangePassword?: boolean;
}

export interface AuthRepositoryDeps {
  getUsernameDoc(unameKey: string): Promise<Record<string, unknown> | null>;
  isUsernameTaken?(unameKey: string): Promise<boolean>;
  getUserRoleDoc(authUid: string): Promise<Record<string, unknown> | null>;
  getVerifiedAdminClaim?(
    authUid: string
  ): Promise<{ isAdminClaim: boolean; claimAppUid: string | null }>;
  getUserProfileDoc(authUid: string): Promise<Record<string, unknown> | null>;
  findProfileByEmail?(email: string): Promise<Record<string, unknown> | null>;
  setUserRoleDoc(authUid: string, data: Record<string, unknown>): Promise<void>;
  setUserProfileDoc(authUid: string, data: Record<string, unknown>): Promise<void>;
  setUsernameDoc(unameKey: string, data: Record<string, unknown>): Promise<void>;
  deleteUsernameDoc?(unameKey: string): Promise<void>;
  signInWithEmailAndPassword(email: string, password: string): Promise<AuthUserIdentity>;
  createUserWithEmailAndPassword(email: string, password: string): Promise<AuthUserIdentity>;
  deleteCurrentAuthUser?(): Promise<void>;
  signInWithGooglePopup(): Promise<AuthUserIdentity>;
  sendPasswordResetEmail(email: string): Promise<void>;
  updateCurrentPassword(newPassword: string): Promise<void>;
  getCurrentAuthUser(): AuthUserIdentity | null;
  signOut(): Promise<void>;
  now?: () => number;
  writeGuardConfig?: WriteGuardConfig;
}

const OWN_PROFILE_EDITABLE_KEYS = new Set<string>([
  'name',
  'avatar',
  'theme',
  'level',
  'gender',
  'weights',
  'email',
  'passwordStrengthLevel',
  'passwordUpdatedAt',
  'mustChangePassword',
]);

function extractErrorCode(err: unknown): string {
  if (err && typeof err === 'object' && 'code' in err && typeof err.code === 'string') {
    return err.code;
  }
  return '';
}

function extractErrorMessage(err: unknown, fallback: string): string {
  if (err instanceof Error && err.message.trim()) {
    return err.message.trim();
  }
  return fallback;
}

function sanitizeFirestorePayload(payload: Record<string, unknown>): Record<string, unknown> {
  const { sanitized } = stripForbiddenCloudSecrets(payload);
  return dropUndefinedKeys(sanitized);
}

function normalizeRoleDoc(raw: Record<string, unknown> | null): UserRoleInfo | null {
  if (!raw) return null;
  const rawRole = raw.role;
  if (rawRole !== 'admin' && rawRole !== 'athlete') return null;
  const appUid =
    typeof raw.appUid === 'string' && raw.appUid.trim().length > 0 ? raw.appUid.trim() : null;
  return { role: rawRole, appUid };
}

function resolveProfileStatus(rawStatus: unknown): 'approved' | 'pending' | 'rejected' {
  const s = typeof rawStatus === 'string' ? rawStatus.trim() : '';
  if (s === 'approved' || s === 'active') return 'approved';
  if (s === 'rejected') return 'rejected';
  return 'pending';
}

function pickAppUid(
  profileDoc: Record<string, unknown> | null,
  roleInfo: UserRoleInfo | null,
  authUid: string
): string {
  if (profileDoc && typeof profileDoc.id === 'string' && profileDoc.id.trim()) {
    return profileDoc.id.trim();
  }
  if (roleInfo?.appUid) {
    return roleInfo.appUid;
  }
  return `usr_${authUid}`;
}

export function createAuthRepository(deps: AuthRepositoryDeps) {
  const now = deps.now ?? (() => Date.now());
  const roleCache = new Map<string, { value: UserRoleInfo | null; at: number }>();
  const roleInFlight = new Map<string, Promise<UserRoleInfo | null>>();
  let cacheGeneration = 0;

  function clearRoleCache(authUid?: string): void {
    cacheGeneration += 1;
    if (authUid) {
      roleCache.delete(authUid);
      roleInFlight.delete(authUid);
      return;
    }
    roleCache.clear();
    roleInFlight.clear();
  }

  async function checkUsernameTaken(unameKey: string): Promise<boolean> {
    if (deps.isUsernameTaken) {
      return deps.isUsernameTaken(unameKey);
    }
    const existing = await deps.getUsernameDoc(unameKey);
    return existing !== null;
  }

  async function resolveIdentifierToEmail(rawInput: string): Promise<string> {
    const trimmed = String(rawInput || '').trim();
    if (!trimmed) return '';
    const withoutLeadingAt = trimmed.replace(/^@+/, '');
    if (!withoutLeadingAt) return '';
    if (withoutLeadingAt.includes('@')) {
      return trimmed.toLowerCase();
    }

    const unameKey = toUsernameDocId(withoutLeadingAt);
    if (!isValidUsernameDocId(unameKey)) {
      return '';
    }

    const docData = await deps.getUsernameDoc(unameKey);
    if (!docData || typeof docData.authEmail !== 'string') {
      return '';
    }
    return decodeUsernameAuthEmail(docData.authEmail);
  }

  async function getUserRoleCached(authUid: string): Promise<UserRoleInfo | null> {
    const cleanUid = String(authUid || '').trim();
    if (!cleanUid) return null;

    const cached = roleCache.get(cleanUid);
    if (cached && now() - cached.at < USER_ROLE_CACHE_TTL_MS) {
      return cached.value;
    }

    const pending = roleInFlight.get(cleanUid);
    if (pending) {
      return pending;
    }

    const generationAtStart = cacheGeneration;
    let entryRef: Promise<UserRoleInfo | null> | null = null;
    const loadPromise = (async (): Promise<UserRoleInfo | null> => {
      const [rawDoc, claimResult] = await Promise.all([
        deps.getUserRoleDoc(cleanUid),
        deps.getVerifiedAdminClaim
          ? deps.getVerifiedAdminClaim(cleanUid).catch(() => ({
              isAdminClaim: false,
              claimAppUid: null,
            }))
          : Promise.resolve({ isAdminClaim: false, claimAppUid: null }),
      ]);
      const parsedDoc = normalizeRoleDoc(rawDoc);
      const parsed: UserRoleInfo | null =
        parsedDoc?.role === 'admin' || claimResult.isAdminClaim
          ? {
              role: 'admin',
              appUid: parsedDoc?.appUid || claimResult.claimAppUid || 'usr_admin',
            }
          : parsedDoc;
      if (
        generationAtStart === cacheGeneration &&
        entryRef !== null &&
        roleInFlight.get(cleanUid) === entryRef
      ) {
        roleCache.set(cleanUid, { value: parsed, at: now() });
      }
      return parsed;
    })();
    entryRef = loadPromise;

    roleInFlight.set(cleanUid, loadPromise);
    try {
      return await loadPromise;
    } finally {
      if (roleInFlight.get(cleanUid) === loadPromise) {
        roleInFlight.delete(cleanUid);
      }
    }
  }

  async function signInWithCredentials(
    rawInput: string,
    password: string
  ): Promise<AuthResolutionResult> {
    const trimmedInput = String(rawInput || '').trim();
    const rawPassword = String(password || '');
    if (!trimmedInput || !rawPassword) {
      return {
        status: 'invalid_credentials',
        message: 'Kullanıcı adı ve şifre zorunludur.',
      };
    }

    let resolvedEmail = '';
    try {
      resolvedEmail = await resolveIdentifierToEmail(trimmedInput);
    } catch (err) {
      return {
        status: 'error',
        message: extractErrorMessage(err, 'Hesap bilgisi doğrulanamadı.'),
        errorCode: extractErrorCode(err) || undefined,
      };
    }

    if (!resolvedEmail) {
      return {
        status: 'invalid_credentials',
        message: 'Kullanıcı adı veya şifre hatalı.',
      };
    }

    let user: AuthUserIdentity;
    try {
      user = await deps.signInWithEmailAndPassword(resolvedEmail, rawPassword);
    } catch (err) {
      const code = extractErrorCode(err);
      if (
        code === 'auth/invalid-credential' ||
        code === 'auth/wrong-password' ||
        code === 'auth/user-not-found' ||
        code === 'auth/invalid-email'
      ) {
        return {
          status: 'invalid_credentials',
          message: 'Kullanıcı adı veya şifre hatalı.',
          errorCode: code,
        };
      }
      if (code === 'auth/too-many-requests') {
        return {
          status: 'error',
          message: 'Çok fazla deneme yapıldı. Lütfen biraz bekleyin.',
          errorCode: code,
        };
      }
      return {
        status: 'error',
        message: 'Giriş yapılamadı. Lütfen tekrar deneyin.',
        errorCode: code || undefined,
      };
    }

    let profileDoc: Record<string, unknown> | null;
    let roleInfo: UserRoleInfo | null;
    try {
      [profileDoc, roleInfo] = await Promise.all([
        deps.getUserProfileDoc(user.uid),
        getUserRoleCached(user.uid),
      ]);
    } catch (err) {
      await deps.signOut().catch(() => {});
      clearRoleCache(user.uid);
      return {
        status: 'error',
        message: 'Hesap bilgileri doğrulanamadı. Lütfen tekrar deneyin.',
        errorCode: extractErrorCode(err) || undefined,
      };
    }

    if (!profileDoc) {
      if (roleInfo?.role === 'admin') {
        return {
          status: 'approved',
          appUid: roleInfo.appUid || 'usr_admin',
          authUid: user.uid,
          email: resolvedEmail,
          role: 'admin',
          username: toUsernameDocId(resolvedEmail.split('@')[0] || '') || 'admin',
          name: user.displayName?.trim() || 'Yönetici',
        };
      }
      await deps.signOut().catch(() => {});
      clearRoleCache(user.uid);
      return {
        status: 'pending_approval',
        authUid: user.uid,
        email: resolvedEmail,
        message: 'Hesap profiliniz bulunamadı veya yönetici onayı bekliyor.',
      };
    }

    const appUid = pickAppUid(profileDoc, roleInfo, user.uid);
    const username = typeof profileDoc.username === 'string' ? profileDoc.username.trim() : '';
    const name =
      typeof profileDoc.name === 'string' && profileDoc.name.trim()
        ? profileDoc.name.trim().slice(0, 120)
        : 'Sporcu';
    const accountStatus = resolveProfileStatus(profileDoc.status);

    if (accountStatus === 'pending') {
      await deps.signOut().catch(() => {});
      clearRoleCache(user.uid);
      return {
        status: 'pending_approval',
        appUid,
        authUid: user.uid,
        email: resolvedEmail,
        username,
        name,
        message: 'Hesabınız yönetici onayı bekliyor. Onaylandıktan sonra giriş yapabilirsiniz.',
      };
    }

    if (accountStatus === 'rejected') {
      await deps.signOut().catch(() => {});
      clearRoleCache(user.uid);
      return {
        status: 'rejected',
        appUid,
        authUid: user.uid,
        email: resolvedEmail,
        username,
        name,
        canReapply: true,
        message: 'Önceki üyelik başvurunuz onaylanmadı. Dilerseniz tekrar başvuru gönderebilirsiniz.',
      };
    }

    // Fail closed for role: never grant admin purely from user_profiles without user_roles.
    const role: 'athlete' | 'admin' = roleInfo?.role === 'admin' ? 'admin' : 'athlete';

    if (profileDoc.mustChangePassword === true) {
      return {
        status: 'needs_password_upgrade',
        appUid,
        authUid: user.uid,
        email: resolvedEmail,
        role,
        username,
        name,
        message: 'Devam etmek için geçici şifrenizi yenilemeniz gerekiyor.',
      };
    }

    return {
      status: 'approved',
      appUid,
      authUid: user.uid,
      email: resolvedEmail,
      role,
      username,
      name,
    };
  }

  async function pickAvailableUsername(
    email: string,
    displayName: string | null | undefined
  ): Promise<string> {
    const taken = new Set<string>();
    for (let attempt = 0; attempt < MAX_USERNAME_DISAMBIGUATION_ATTEMPTS; attempt++) {
      const candidate = deriveUniqueUsernameCandidate(email, displayName, taken);
      const exists = await checkUsernameTaken(candidate);
      if (!exists) {
        return candidate;
      }
      taken.add(candidate);
    }
    throw new Error('Benzersiz kullanıcı adı oluşturulamadı.');
  }

  async function signInWithGoogle(): Promise<AuthResolutionResult> {
    let user: AuthUserIdentity;
    try {
      user = await deps.signInWithGooglePopup();
    } catch (err) {
      const code = extractErrorCode(err);
      if (code === 'auth/account-exists-with-different-credential') {
        return {
          status: 'email_collision',
          message:
            'Bu e-posta adresi mevcut bir hesaba kayıtlı. Güvenliğiniz için önce şifrenizle giriş yapıp Google hesabınızı Profil ayarlarından bağlayın.',
        };
      }
      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        return {
          status: 'error',
          message: 'Google ile giriş iptal edildi.',
          errorCode: code,
        };
      }
      return {
        status: 'error',
        message: 'Google ile giriş yapılamadı. Lütfen tekrar deneyin.',
        errorCode: code || undefined,
      };
    }

    const email = String(user.email || '').trim().toLowerCase();
    if (!email) {
      await deps.signOut().catch(() => {});
      return {
        status: 'error',
        message: 'Google hesabından e-posta bilgisi alınamadı.',
      };
    }

    let existingProfile: Record<string, unknown> | null;
    let existingRoleDoc: Record<string, unknown> | null;
    let adminClaim: { isAdminClaim: boolean; claimAppUid: string | null } = {
      isAdminClaim: false,
      claimAppUid: null,
    };
    let emailBelongsToOtherProfile = false;
    try {
      [existingProfile, existingRoleDoc, adminClaim] = await Promise.all([
        deps.getUserProfileDoc(user.uid),
        deps.getUserRoleDoc(user.uid),
        deps.getVerifiedAdminClaim
          ? deps.getVerifiedAdminClaim(user.uid).catch(() => ({
              isAdminClaim: false,
              claimAppUid: null,
            }))
          : Promise.resolve({ isAdminClaim: false, claimAppUid: null }),
      ]);
      const isVerifiedAdmin = existingRoleDoc?.role === 'admin' || adminClaim.isAdminClaim;
      if (!existingProfile && !isVerifiedAdmin && deps.findProfileByEmail) {
        const otherProfile = await deps.findProfileByEmail(email).catch(() => null);
        if (otherProfile && String(otherProfile.authUid ?? '') !== user.uid) {
          emailBelongsToOtherProfile = true;
        }
      }
    } catch (err) {
      await deps.signOut().catch(() => {});
      clearRoleCache(user.uid);
      return {
        status: 'error',
        message: 'Hesap bilgileri doğrulanamadı. Lütfen tekrar deneyin.',
        errorCode: extractErrorCode(err) || undefined,
      };
    }

    const outcome = resolveGoogleSignInOutcome({
      authUid: user.uid,
      email,
      displayName: user.displayName,
      existingProfile,
      existingRoleDoc,
      emailBelongsToOtherProfile,
      hasAdminClaim: adminClaim.isAdminClaim,
      claimAppUid: adminClaim.claimAppUid,
    });

    if (outcome.status === 'email_collision') {
      await deps.signOut().catch(() => {});
      clearRoleCache(user.uid);
      return outcome;
    }

    if (outcome.status === 'pending') {
      await deps.signOut().catch(() => {});
      clearRoleCache(user.uid);
      return {
        status: 'pending_approval',
        appUid: outcome.appUid,
        authUid: outcome.authUid,
        email: outcome.email,
        username: outcome.username,
        name: outcome.name,
        message: outcome.message,
      };
    }

    if (outcome.status === 'rejected') {
      await deps.signOut().catch(() => {});
      clearRoleCache(user.uid);
      return outcome;
    }

    if (outcome.status === 'approved') {
      // Fail closed: require user_roles.role === 'admin' or verified admin custom claim.
      const verifiedRole: 'athlete' | 'admin' =
        existingRoleDoc?.role === 'admin' || adminClaim.isAdminClaim ? 'admin' : 'athlete';
      if (existingProfile?.mustChangePassword === true) {
        return {
          status: 'needs_password_upgrade',
          appUid: outcome.appUid,
          authUid: outcome.authUid,
          email: outcome.email,
          role: verifiedRole,
          username: outcome.username,
          name: outcome.name,
          message: 'Devam etmek için geçici şifrenizi yenilemeniz gerekiyor.',
        };
      }
      return {
        ...outcome,
        role: verifiedRole,
      };
    }

    // New pending registration via Google Sign-In
    try {
      assertCloudWriteAllowed(outcome.appUid, 'google-register-pending', deps.writeGuardConfig);
      const username = await pickAvailableUsername(outcome.email, outcome.suggestedName);
      // Use validated non-usr_admin appUid from resolveGoogleSignInOutcome during recovery.
      const docs = buildNewAthleteFirestoreDocs({
        authUid: outcome.authUid,
        existingAppUid: outcome.appUid,
        email: outcome.email,
        name: outcome.suggestedName,
        username,
        nowIso: new Date(now()).toISOString(),
      });

      // Reserve username first; skip rewriting user_roles if it already exists on interrupted recovery
      // so firestore.rules immutability constraints cannot reject the recovery write.
      await deps.setUsernameDoc(username, sanitizeFirestorePayload(docs.usernameDoc));
      const followUpWrites: Promise<void>[] = [
        deps.setUserProfileDoc(outcome.authUid, sanitizeFirestorePayload(docs.profileDoc)),
      ];
      if (!existingRoleDoc) {
        followUpWrites.push(
          deps.setUserRoleDoc(outcome.authUid, sanitizeFirestorePayload(docs.roleDoc))
        );
      }
      await Promise.all(followUpWrites);
      clearRoleCache(outcome.authUid);
      await deps.signOut().catch(() => {});

      return {
        status: 'pending_approval',
        appUid: docs.appUid,
        authUid: outcome.authUid,
        email: outcome.email,
        username,
        name: outcome.suggestedName,
        message: 'Başvurunuz alındı. Hesabınız yönetici onayı bekliyor.',
      };
    } catch (err) {
      await deps.signOut().catch(() => {});
      clearRoleCache(outcome.authUid);
      return {
        status: 'error',
        message: extractErrorMessage(err, 'Google başvurusu kaydedilemedi.'),
        errorCode: extractErrorCode(err) || undefined,
      };
    }
  }

  async function registerAthleteApplication(
    input: RegisterAthleteInput
  ): Promise<{ ok: boolean; status?: 'pending'; error?: string }> {
    const cleanName = String(input.name || '').trim().replace(/\s+/g, ' ');
    const cleanEmail = String(input.email || '').trim().toLowerCase();
    const cleanUsername = toUsernameDocId(input.username);

    if (cleanName.length < 2 || cleanName.length > 120) {
      return { ok: false, error: 'Ad Soyad 2–120 karakter olmalıdır.' };
    }
    if (!EMAIL_RE.test(cleanEmail) || cleanEmail.length > 254) {
      return { ok: false, error: 'Geçerli bir e-posta adresi girin.' };
    }
    if (!isValidUsernameDocId(cleanUsername)) {
      return {
        ok: false,
        error: 'Geçerli bir kullanıcı adı girin (2–40 karakter, harf/rakam/._-).',
      };
    }

    const secCheck = evaluatePasswordSecurity(input.password, {
      username: cleanUsername,
      name: cleanName,
      email: cleanEmail,
    });
    if (!secCheck.isValid) {
      return { ok: false, error: secCheck.reason };
    }

    try {
      const taken = await checkUsernameTaken(cleanUsername);
      if (taken) {
        return { ok: false, error: 'Bu kullanıcı adı zaten kullanımda.' };
      }
    } catch (err) {
      return {
        ok: false,
        error: extractErrorMessage(err, 'Kullanıcı adı kontrol edilemedi.'),
      };
    }

    let createdUser: AuthUserIdentity;
    try {
      createdUser = await deps.createUserWithEmailAndPassword(cleanEmail, input.password);
    } catch (err) {
      const code = extractErrorCode(err);
      if (code === 'auth/email-already-in-use') {
        return {
          ok: false,
          error: 'Bu e-posta adresi zaten kayıtlı. Giriş sekmesinden devam edebilirsiniz.',
        };
      }
      if (code === 'auth/invalid-email' || code === 'auth/weak-password') {
        return { ok: false, error: 'Lütfen geçerli bir e-posta ve güçlü bir şifre girin.' };
      }
      return {
        ok: false,
        error: 'Kayıt oluşturulamadı. Lütfen internet bağlantınızı kontrol edip tekrar deneyin.',
      };
    }

    const nowMs = now();
    const nowIso = new Date(nowMs).toISOString();
    let usernameReserved = false;

    try {
      const docs = buildNewAthleteFirestoreDocs({
        authUid: createdUser.uid,
        email: cleanEmail,
        name: cleanName,
        username: cleanUsername,
        level: input.level,
        gender: input.gender,
        avatar: input.avatar,
        nowIso,
      });

      assertCloudWriteAllowed(docs.appUid, 'register-athlete', deps.writeGuardConfig);

      const profileWithMeta = sanitizeFirestorePayload({
        ...docs.profileDoc,
        passwordStrengthLevel: secCheck.levelLabel,
        passwordUpdatedAt: nowIso,
      });
      const rolePayload = sanitizeFirestorePayload(docs.roleDoc);
      const usernamePayload = sanitizeFirestorePayload(docs.usernameDoc);

      // Reserve usernames/{cleanUsername} FIRST so a race never leaves orphan role/profile docs.
      await deps.setUsernameDoc(cleanUsername, usernamePayload);
      usernameReserved = true;
      await Promise.all([
        deps.setUserRoleDoc(createdUser.uid, rolePayload),
        deps.setUserProfileDoc(createdUser.uid, profileWithMeta),
      ]);

      clearRoleCache(createdUser.uid);
      await deps.signOut().catch(() => {});
      return { ok: true, status: 'pending' };
    } catch (err) {
      if (usernameReserved && deps.deleteUsernameDoc) {
        await deps.deleteUsernameDoc(cleanUsername).catch(() => {});
      }
      await deps.deleteCurrentAuthUser?.().catch(() => {});
      await deps.signOut().catch(() => {});
      clearRoleCache(createdUser.uid);
      return {
        ok: false,
        error: extractErrorMessage(err, 'Kayıt başvurusu buluta iletilemedi.'),
      };
    }
  }

  async function requestPasswordReset(
    rawInput: string
  ): Promise<{ ok: boolean; error?: string }> {
    let targetEmail = '';
    try {
      targetEmail = await resolveIdentifierToEmail(rawInput);
    } catch (err) {
      return { ok: false, error: extractErrorMessage(err, 'Hesap doğrulanamadı.') };
    }

    if (!targetEmail || targetEmail.endsWith(SYNTHETIC_AUTH_EMAIL_SUFFIX) || !EMAIL_RE.test(targetEmail)) {
      return {
        ok: false,
        error: 'Bu hesapta tanımlı geçerli bir e-posta adresi bulunamadı.',
      };
    }

    try {
      await deps.sendPasswordResetEmail(targetEmail);
      return { ok: true };
    } catch (err) {
      return {
        ok: false,
        error: extractErrorMessage(err, 'Şifre sıfırlama bağlantısı gönderilemedi.'),
      };
    }
  }

  async function upgradeCurrentPassword(
    newPassword: string,
    context: PasswordSecurityContext = {}
  ): Promise<{ ok: boolean; error?: string }> {
    const currentUser = deps.getCurrentAuthUser();
    if (!currentUser?.uid) {
      return { ok: false, error: 'Aktif oturum bulunamadı.' };
    }

    const secCheck = evaluatePasswordSecurity(newPassword, {
      ...context,
      email: context.email ?? currentUser.email ?? undefined,
    });
    if (!secCheck.isValid) {
      return { ok: false, error: secCheck.reason };
    }

    let profileDoc: Record<string, unknown> | null;
    let roleInfo: UserRoleInfo | null;
    try {
      [profileDoc, roleInfo] = await Promise.all([
        deps.getUserProfileDoc(currentUser.uid),
        getUserRoleCached(currentUser.uid),
      ]);
    } catch {
      return {
        ok: false,
        error: 'Hesap bilgileri doğrulanamadı. Lütfen tekrar deneyin.',
      };
    }
    const appUid = pickAppUid(profileDoc, roleInfo, currentUser.uid);

    try {
      assertCloudWriteAllowed(appUid, 'upgrade-password-metadata', deps.writeGuardConfig);
    } catch (err) {
      return { ok: false, error: extractErrorMessage(err, 'Yazma işlemi engellendi.') };
    }

    try {
      await deps.updateCurrentPassword(newPassword);
      const nowIso = new Date(now()).toISOString();
      const metadataPatch = sanitizeFirestorePayload({
        mustChangePassword: false,
        passwordStrengthLevel: secCheck.levelLabel,
        passwordUpdatedAt: nowIso,
        updatedAt: nowIso,
      });
      await deps.setUserProfileDoc(currentUser.uid, metadataPatch);
      return { ok: true };
    } catch (err) {
      return {
        ok: false,
        error: extractErrorMessage(err, 'Şifre güncellenemedi. Lütfen tekrar giriş yapıp deneyin.'),
      };
    }
  }

  async function updateOwnProfile(
    authUid: string,
    appUid: string,
    patch: OwnProfilePatch
  ): Promise<{ ok: boolean; error?: string }> {
    const cleanAuthUid = String(authUid || '').trim();
    if (!cleanAuthUid) {
      return { ok: false, error: 'Kullanıcı kimliği bulunamadı.' };
    }

    try {
      assertCloudWriteAllowed(appUid, 'update-own-profile', deps.writeGuardConfig);
    } catch (err) {
      return { ok: false, error: extractErrorMessage(err, 'Yazma işlemi engellendi.') };
    }

    const { sanitized } = stripForbiddenCloudSecrets(
      patch as unknown as Record<string, unknown>
    );
    const filtered: Record<string, unknown> = {};
    for (const key of Object.keys(sanitized)) {
      if (!OWN_PROFILE_EDITABLE_KEYS.has(key)) {
        continue;
      }
      if (key === 'email') {
        const val = sanitized[key];
        if (val === null) {
          filtered.email = null;
        } else if (typeof val === 'string') {
          const normEmail = val.trim().toLowerCase();
          filtered.email = normEmail || null;
        }
        continue;
      }
      filtered[key] = sanitized[key];
    }

    const cleanPatch = dropUndefinedKeys({
      ...filtered,
      updatedAt: new Date(now()).toISOString(),
    });

    try {
      await deps.setUserProfileDoc(cleanAuthUid, cleanPatch);
      return { ok: true };
    } catch (err) {
      return {
        ok: false,
        error: extractErrorMessage(err, 'Profil güncellenemedi.'),
      };
    }
  }

  async function signOutCurrentUser(): Promise<void> {
    clearRoleCache();
    await deps.signOut();
  }

  return {
    resolveIdentifierToEmail,
    signInWithCredentials,
    signInWithGoogle,
    registerAthleteApplication,
    requestPasswordReset,
    upgradeCurrentPassword,
    getUserRoleCached,
    updateOwnProfile,
    signOutCurrentUser,
    clearRoleCache,
  };
}

function requireFirebaseServices() {
  const services = getFirebaseServices();
  if (!services) {
    throw new Error('Firebase istemci servisi kullanılamıyor.');
  }
  return services;
}

const defaultAuthDeps: AuthRepositoryDeps = {
  async getUsernameDoc(unameKey) {
    const { db } = requireFirebaseServices();
    const snap = await getDoc(doc(db, 'usernames', unameKey));
    return snap.exists() ? (snap.data() as Record<string, unknown>) : null;
  },
  async getUserRoleDoc(authUid) {
    const { db } = requireFirebaseServices();
    const snap = await getDoc(doc(db, 'user_roles', authUid));
    return snap.exists() ? (snap.data() as Record<string, unknown>) : null;
  },
  async getVerifiedAdminClaim(authUid) {
    const services = getFirebaseServices();
    const currentUser = services?.auth.currentUser;
    if (
      !currentUser ||
      currentUser.uid !== authUid ||
      typeof currentUser.getIdTokenResult !== 'function'
    ) {
      return { isAdminClaim: false, claimAppUid: null };
    }
    try {
      const tokenRes = await currentUser.getIdTokenResult();
      const claims = tokenRes?.claims ?? {};
      const isAdminClaim = Boolean(claims.admin === true || claims.role === 'admin');
      const claimAppUid =
        typeof claims.appUid === 'string' && claims.appUid.trim()
          ? claims.appUid.trim()
          : null;
      return { isAdminClaim, claimAppUid };
    } catch {
      return { isAdminClaim: false, claimAppUid: null };
    }
  },
  async getUserProfileDoc(authUid) {
    const { db } = requireFirebaseServices();
    const snap = await getDoc(doc(db, 'user_profiles', authUid));
    return snap.exists() ? (snap.data() as Record<string, unknown>) : null;
  },
  async findProfileByEmail(email) {
    const { db } = requireFirebaseServices();
    const target = email.trim().toLowerCase();
    try {
      const q = query(collection(db, 'user_profiles'), where('email', '==', target), limit(1));
      const snap = await getDocs(q);
      const first = snap.docs[0];
      return first ? (first.data() as Record<string, unknown>) : null;
    } catch {
      // Non-admin clients cannot list user_profiles under firestore.rules; rely on Auth error codes.
      return null;
    }
  },
  async setUserRoleDoc(authUid, data) {
    const { db } = requireFirebaseServices();
    await setDoc(doc(db, 'user_roles', authUid), sanitizeFirestorePayload(data), { merge: true });
  },
  async setUserProfileDoc(authUid, data) {
    const { db } = requireFirebaseServices();
    await setDoc(doc(db, 'user_profiles', authUid), sanitizeFirestorePayload(data), { merge: true });
  },
  async setUsernameDoc(unameKey, data) {
    const { db } = requireFirebaseServices();
    await setDoc(doc(db, 'usernames', unameKey), sanitizeFirestorePayload(data), { merge: true });
  },
  async deleteUsernameDoc(unameKey) {
    const { db } = requireFirebaseServices();
    await deleteDoc(doc(db, 'usernames', unameKey));
  },
  async signInWithEmailAndPassword(email, password) {
    const { auth } = requireFirebaseServices();
    const cred = await signInWithEmailAndPassword(auth, email, password);
    return {
      uid: cred.user.uid,
      email: cred.user.email,
      displayName: cred.user.displayName,
    };
  },
  async createUserWithEmailAndPassword(email, password) {
    const { auth } = requireFirebaseServices();
    const cred = await createUserWithEmailAndPassword(auth, email, password);
    return {
      uid: cred.user.uid,
      email: cred.user.email,
      displayName: cred.user.displayName,
    };
  },
  async deleteCurrentAuthUser() {
    const { auth } = requireFirebaseServices();
    if (auth.currentUser) {
      await deleteUser(auth.currentUser);
    }
  },
  async signInWithGooglePopup() {
    const { auth } = requireFirebaseServices();
    const provider = new GoogleAuthProvider();
    provider.setCustomParameters({ prompt: 'select_account' });
    const cred = await signInWithPopup(auth, provider);
    return {
      uid: cred.user.uid,
      email: cred.user.email,
      displayName: cred.user.displayName,
    };
  },
  async sendPasswordResetEmail(email) {
    const { auth } = requireFirebaseServices();
    await sendPasswordResetEmail(auth, email);
  },
  async updateCurrentPassword(newPassword) {
    const { auth } = requireFirebaseServices();
    if (!auth.currentUser) {
      throw new Error('Aktif oturum bulunamadı.');
    }
    await updatePassword(auth.currentUser, newPassword);
  },
  getCurrentAuthUser() {
    const services = getFirebaseServices();
    const user = services?.auth.currentUser;
    if (!user) return null;
    return {
      uid: user.uid,
      email: user.email,
      displayName: user.displayName,
    };
  },
  async signOut() {
    const services = getFirebaseServices();
    if (services) {
      await signOut(services.auth);
    }
  },
};

export const authRepository = createAuthRepository(defaultAuthDeps);
