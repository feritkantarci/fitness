import { encodeUsernameAuthEmail, foldTurkishToAscii, isValidUsernameDocId, toUsernameDocId } from './username-codec';

export type GoogleSignInOutcome =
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
      status: 'pending';
      appUid: string;
      authUid: string;
      email: string;
      username: string;
      name: string;
      message: string;
    }
  | {
      status: 'rejected';
      appUid: string;
      authUid: string;
      email: string;
      username: string;
      name: string;
      canReapply: true;
      message: string;
    }
  | {
      status: 'email_collision';
      authUid: string;
      email: string;
      message: string;
    }
  | {
      status: 'new_pending_registration';
      authUid: string;
      appUid: string;
      email: string;
      suggestedName: string;
    };

export interface ResolveGoogleSignInParams {
  authUid: string;
  email: string;
  displayName?: string | null;
  existingProfile: Record<string, unknown> | null;
  existingRoleDoc: Record<string, unknown> | null;
  emailBelongsToOtherProfile?: boolean;
  hasAdminClaim?: boolean;
  claimAppUid?: string | null;
}

export interface BuildNewAthleteDocsParams {
  authUid: string;
  existingAppUid?: string | null;
  email: string;
  name: string;
  username: string;
  level?: string;
  gender?: string;
  avatar?: string;
  nowIso: string;
}

export interface NewAthleteFirestoreDocs {
  roleDoc: Record<string, unknown>;
  profileDoc: Record<string, unknown>;
  usernameDoc: Record<string, unknown>;
  appUid: string;
}

const VALID_AUTH_UID_SEGMENT_RE = /^[a-zA-Z0-9_-]{1,64}$/;
const VALID_APP_UID_RE = /^usr_[a-zA-Z0-9_-]{1,64}$/;
const STRICT_USERNAME_RE = /^[a-z0-9._-]{2,40}$/;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

function buildStrictAppUid(authUid: string): string {
  if (!VALID_AUTH_UID_SEGMENT_RE.test(authUid) || authUid === 'admin') {
    throw new Error('Geçersiz veya ayrılmış Auth UID.');
  }
  return `usr_${authUid}`;
}

function deriveSuggestedName(displayName: string | null | undefined, email: string): string {
  const trimmedDisplay = String(displayName || '').trim().replace(/\s+/g, ' ');
  if (trimmedDisplay) return trimmedDisplay.slice(0, 120);
  const emailLocal = String(email || '').split('@')[0]?.trim() ?? '';
  return (emailLocal || 'Sporcu').slice(0, 120);
}

function sanitizeAvatarMonogram(av: string | undefined, fallback = 'SP'): string {
  const clean = String(av || '').trim();
  if (!clean || /\p{Extended_Pictographic}/u.test(clean)) return fallback;
  return clean.slice(0, 4);
}

function pickValidAppUid(candidate: unknown): string | null {
  if (typeof candidate !== 'string') return null;
  const trimmed = candidate.trim();
  return VALID_APP_UID_RE.test(trimmed) ? trimmed : null;
}

function resolveStatus(rawStatus: unknown): 'approved' | 'pending' | 'rejected' {
  const s = typeof rawStatus === 'string' ? rawStatus.trim() : '';
  if (s === 'approved' || s === 'active') return 'approved';
  if (s === 'rejected') return 'rejected';
  return 'pending';
}

function resolveRole(
  roleDoc: Record<string, unknown> | null,
  hasAdminClaim?: boolean
): 'athlete' | 'admin' {
  // Fail closed: only trust server/admin-controlled user_roles or verified admin claim.
  return roleDoc?.role === 'admin' || hasAdminClaim === true ? 'admin' : 'athlete';
}

export function resolveGoogleSignInOutcome(
  params: ResolveGoogleSignInParams
): GoogleSignInOutcome {
  const authUid = String(params.authUid || '').trim();
  const normalizedEmail = String(params.email || '').trim().toLowerCase();

  if (!params.existingProfile) {
    const existingRoleAppUid = pickValidAppUid(params.existingRoleDoc?.appUid);
    const validClaimAppUid = pickValidAppUid(params.claimAppUid);
    const isVerifiedAdmin =
      params.existingRoleDoc?.role === 'admin' || params.hasAdminClaim === true;

    if (isVerifiedAdmin) {
      const displayName = String(params.displayName || '').trim().replace(/\s+/g, ' ');
      return {
        status: 'approved',
        appUid: existingRoleAppUid || validClaimAppUid || 'usr_admin',
        authUid,
        email: normalizedEmail,
        role: 'admin',
        username: toUsernameDocId(normalizedEmail.split('@')[0] || '') || 'admin',
        name: (displayName || 'Yönetici').slice(0, 120),
      };
    }

    if (params.emailBelongsToOtherProfile) {
      return {
        status: 'email_collision',
        authUid,
        email: normalizedEmail,
        message:
          'Bu e-posta adresi mevcut bir hesaba kayıtlı. Güvenliğiniz için önce şifrenizle giriş yapıp Google hesabınızı Profil ayarlarından bağlayın.',
      };
    }

    const appUid =
      existingRoleAppUid && existingRoleAppUid !== 'usr_admin'
        ? existingRoleAppUid
        : buildStrictAppUid(authUid);

    return {
      status: 'new_pending_registration',
      authUid,
      appUid,
      email: normalizedEmail,
      suggestedName: deriveSuggestedName(params.displayName, normalizedEmail),
    };
  }

  const profile = params.existingProfile;
  const appUid =
    pickValidAppUid(profile.id) ??
    pickValidAppUid(params.existingRoleDoc?.appUid) ??
    buildStrictAppUid(authUid);
  const username = typeof profile.username === 'string' ? profile.username.trim() : '';
  const name =
    typeof profile.name === 'string' && profile.name.trim()
      ? profile.name.trim().slice(0, 120)
      : deriveSuggestedName(params.displayName, normalizedEmail);
  const status = resolveStatus(profile.status);

  if (status === 'approved') {
    return {
      status: 'approved',
      appUid,
      authUid,
      email: normalizedEmail,
      role: resolveRole(params.existingRoleDoc, params.hasAdminClaim),
      username,
      name,
    };
  }

  if (status === 'rejected') {
    return {
      status: 'rejected',
      appUid,
      authUid,
      email: normalizedEmail,
      username,
      name,
      canReapply: true,
      message: 'Önceki üyelik başvurunuz onaylanmadı. Dilerseniz tekrar başvuru gönderebilirsiniz.',
    };
  }

  return {
    status: 'pending',
    appUid,
    authUid,
    email: normalizedEmail,
    username,
    name,
    message: 'Hesabınız yönetici onayı bekliyor. Onaylandıktan sonra giriş yapabilirsiniz.',
  };
}

export function deriveUniqueUsernameCandidate(
  email: string,
  displayName: string | null | undefined,
  takenUsernames: ReadonlySet<string>
): string {
  const taken = new Set<string>();
  for (const name of takenUsernames) {
    const folded = toUsernameDocId(name);
    if (folded) taken.add(folded);
  }

  const emailLocal = toUsernameDocId(String(email || '').split('@')[0] ?? '');
  const displayCandidate = toUsernameDocId(String(displayName || ''));
  let base = emailLocal.length >= 2 ? emailLocal : displayCandidate.length >= 2 ? displayCandidate : 'sporcu';
  base = base.slice(0, 40);

  if (base === 'admin' || !isValidUsernameDocId(base)) {
    base = 'sporcu';
  }

  if (!taken.has(base) && isValidUsernameDocId(base)) {
    return base;
  }

  let suffixNumber = 2;
  while (suffixNumber < 100000) {
    const suffix = String(suffixNumber);
    const candidate = `${base.slice(0, 40 - suffix.length)}${suffix}`;
    if (isValidUsernameDocId(candidate) && !taken.has(candidate)) {
      return candidate;
    }
    suffixNumber += 1;
  }

  throw new Error('Benzersiz kullanıcı adı oluşturulamadı.');
}

export function buildNewAthleteFirestoreDocs(
  params: BuildNewAthleteDocsParams
): NewAthleteFirestoreDocs {
  const cleanAuthUid = String(params.authUid || '').trim();
  if (!cleanAuthUid || cleanAuthUid.length > 128) {
    throw new Error('Geçersiz Auth UID.');
  }

  let appUid: string;
  const rawExistingAppUid =
    params.existingAppUid === undefined || params.existingAppUid === null
      ? ''
      : String(params.existingAppUid).trim();

  if (rawExistingAppUid) {
    if (!VALID_APP_UID_RE.test(rawExistingAppUid) || rawExistingAppUid === 'usr_admin') {
      throw new Error('Geçersiz veya ayrılmış mevcut sporcu kimliği.');
    }
    appUid = rawExistingAppUid;
  } else {
    appUid = buildStrictAppUid(cleanAuthUid);
  }

  if (!VALID_APP_UID_RE.test(appUid) || appUid === 'usr_admin') {
    throw new Error('Geçersiz sporcu kimliği.');
  }

  const cleanEmail = String(params.email || '').trim().toLowerCase();
  if (!cleanEmail || cleanEmail.length > 254 || !EMAIL_RE.test(cleanEmail)) {
    throw new Error('Geçersiz e-posta adresi.');
  }

  const cleanUsername = foldTurkishToAscii(params.username);
  if (!STRICT_USERNAME_RE.test(cleanUsername) || !isValidUsernameDocId(cleanUsername)) {
    throw new Error('Geçersiz veya ayrılmış kullanıcı adı.');
  }

  const cleanNowIso = String(params.nowIso || '').trim();
  if (!cleanNowIso || cleanNowIso.length > 64) {
    throw new Error('Geçersiz zaman damgası.');
  }

  const cleanName = String(params.name || '').trim().replace(/\s+/g, ' ').slice(0, 120) || 'Sporcu';
  const cleanLevel = String(params.level || 'Orta Seviye').trim().slice(0, 64) || 'Orta Seviye';
  const cleanGender = String(params.gender || 'Belirtilmedi').trim().slice(0, 32) || 'Belirtilmedi';
  const cleanAvatar = sanitizeAvatarMonogram(params.avatar, 'SP');
  const encodedAuthEmail = encodeUsernameAuthEmail(cleanEmail);

  if (encodedAuthEmail.length < 3 || encodedAuthEmail.length > 254) {
    throw new Error('Şifrelenmiş e-posta sınırı dışında.');
  }

  const roleDoc: Record<string, unknown> = {
    role: 'athlete',
    appUid,
    email: cleanEmail,
    updatedAt: cleanNowIso,
  };

  const profileDoc: Record<string, unknown> = {
    id: appUid,
    authUid: cleanAuthUid,
    username: cleanUsername,
    email: cleanEmail,
    fbAuthEmail: cleanEmail,
    role: 'athlete',
    status: 'pending',
    name: cleanName,
    avatar: cleanAvatar,
    theme: 'cyan',
    level: cleanLevel,
    gender: cleanGender,
    weights: {},
    mustChangePassword: false,
    createdAt: cleanNowIso,
    updatedAt: cleanNowIso,
  };

  const usernameDoc: Record<string, unknown> = {
    authUid: cleanAuthUid,
    appUid,
    authEmail: encodedAuthEmail,
    updatedAt: cleanNowIso,
  };

  return {
    roleDoc,
    profileDoc,
    usernameDoc,
    appUid,
  };
}
