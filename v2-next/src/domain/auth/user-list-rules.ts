import { foldTurkishToAscii, isValidUsernameDocId, normalizeAuthString, toUsernameDocId } from './username-codec';

export interface AdminUserRecord {
  id: string;
  authUid?: string;
  username: string;
  name: string;
  email?: string | null;
  role: 'athlete' | 'admin';
  status: 'pending' | 'approved' | 'rejected';
  level?: string;
  gender?: string;
  avatar?: string;
  createdAt?: number | string | null;
  approvedAt?: number | string | null;
}

export interface AdminIdentityDraft {
  username: string;
  name: string;
  email: string;
}

export interface AdminIdentityValidationResult {
  valid: boolean;
  error?: string;
  normalized: {
    username: string;
    name: string;
    email: string;
  };
}

const STATUS_RANK: Record<AdminUserRecord['status'], number> = {
  pending: 0,
  approved: 1,
  rejected: 2,
};

const STRICT_USERNAME_RE = /^[a-z0-9._-]{2,40}$/;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

function compareCodeUnits(a: string, b: string): number {
  if (a < b) return -1;
  if (a > b) return 1;
  return 0;
}

export function sortUsersWithSelfFirst<T extends AdminUserRecord>(
  users: readonly T[],
  selfUserId: string
): T[] {
  return [...users].sort((a, b) => {
    const aIsSelf = Boolean(selfUserId) && a.id === selfUserId;
    const bIsSelf = Boolean(selfUserId) && b.id === selfUserId;
    if (aIsSelf !== bIsSelf) {
      return aIsSelf ? -1 : 1;
    }

    const rankDiff = (STATUS_RANK[a.status] ?? 3) - (STATUS_RANK[b.status] ?? 3);
    if (rankDiff !== 0) {
      return rankDiff;
    }

    const nameDiff = normalizeAuthString(a.name).localeCompare(normalizeAuthString(b.name), 'tr-TR');
    if (nameDiff !== 0) {
      return nameDiff;
    }

    const unameDiff = compareCodeUnits(toUsernameDocId(a.username), toUsernameDocId(b.username));
    if (unameDiff !== 0) {
      return unameDiff;
    }

    return compareCodeUnits(a.id, b.id);
  });
}

function isValidEmailFormat(email: string): boolean {
  if (email.length > 254 || !EMAIL_RE.test(email)) return false;
  const parts = email.split('@');
  if (parts.length !== 2) return false;
  const local = parts[0] ?? '';
  const domain = parts[1] ?? '';
  if (!local || !domain || local.includes('..') || domain.includes('..')) return false;
  if (local.startsWith('.') || local.endsWith('.') || domain.startsWith('.') || domain.endsWith('.')) {
    return false;
  }
  return true;
}

function hasSemanticEmailCollision(email: string, other: AdminUserRecord): boolean {
  const localRaw = email.split('@')[0] ?? '';
  const localFold = foldTurkishToAscii(localRaw);
  const localCompact = localFold.replace(/[^a-z0-9]/g, '');
  const localTokens = new Set(localFold.split(/[^a-z0-9]+/).filter((tk) => tk.length >= 2));

  const otherUsername = toUsernameDocId(other.username);
  const otherUsernameCompact = otherUsername.replace(/[^a-z0-9]/g, '');

  if (otherUsername.length >= 2 && localFold === otherUsername) {
    return true;
  }
  if (otherUsernameCompact.length >= 3 && localCompact === otherUsernameCompact) {
    return true;
  }

  const otherNameFold = foldTurkishToAscii(other.name);
  const otherNameCompact = otherNameFold.replace(/[^a-z0-9]/g, '');
  const otherNameTokens = otherNameFold.split(/[^a-z0-9]+/).filter((tk) => tk.length >= 2);

  if (otherNameCompact.length >= 3 && localCompact === otherNameCompact) {
    return true;
  }
  if (otherNameTokens.length >= 2 && otherNameTokens.every((tk) => localTokens.has(tk))) {
    return true;
  }

  return false;
}

export function validateAdminIdentityUpdate(
  targetUserId: string,
  draft: AdminIdentityDraft,
  allUsers: readonly AdminUserRecord[]
): AdminIdentityValidationResult {
  const rawFoldedUsername = foldTurkishToAscii(draft.username);
  const normalizedName = String(draft.name || '').trim().replace(/\s+/g, ' ');
  const normalizedEmail = String(draft.email || '').trim().toLowerCase();

  const normalized = {
    username: rawFoldedUsername,
    name: normalizedName,
    email: normalizedEmail,
  };

  if (normalizedName.length < 2) {
    return { valid: false, error: 'Ad Soyad en az 2 karakter olmalıdır.', normalized };
  }
  if (normalizedName.length > 120) {
    return { valid: false, error: 'Ad Soyad en fazla 120 karakter olabilir.', normalized };
  }

  const targetUser = allUsers.find((u) => u.id === targetUserId);
  const isExistingAdminTarget =
    targetUserId === 'usr_admin' ||
    targetUser?.id === 'usr_admin' ||
    toUsernameDocId(targetUser?.username ?? '') === 'admin';

  if (!STRICT_USERNAME_RE.test(rawFoldedUsername)) {
    return {
      valid: false,
      error: 'Kullanıcı adı 2–40 karakter olmalı ve yalnızca harf, rakam, nokta, alt çizgi veya tire içermelidir.',
      normalized,
    };
  }

  if (rawFoldedUsername === 'admin' && !isExistingAdminTarget) {
    return {
      valid: false,
      error: 'Kullanıcı adı "admin" olarak ayarlanamaz.',
      normalized,
    };
  }

  if (!isExistingAdminTarget && !isValidUsernameDocId(rawFoldedUsername)) {
    return {
      valid: false,
      error: 'Geçerli bir kullanıcı adı girin.',
      normalized,
    };
  }

  if (normalizedEmail.length > 0 && !isValidEmailFormat(normalizedEmail)) {
    return { valid: false, error: 'Geçerli bir e-posta adresi girin.', normalized };
  }

  for (const other of allUsers) {
    if (other.id === targetUserId) continue;

    if (toUsernameDocId(other.username) === rawFoldedUsername) {
      return {
        valid: false,
        error: `Bu kullanıcı adı zaten "${other.name}" hesabında tanımlı.`,
        normalized,
      };
    }

    if (normalizedEmail.length > 0) {
      const otherEmail = String(other.email ?? '').trim().toLowerCase();
      if (otherEmail && otherEmail === normalizedEmail) {
        return {
          valid: false,
          error: `Bu e-posta adresi zaten "${other.name}" hesabına kayıtlı.`,
          normalized,
        };
      }

      if (hasSemanticEmailCollision(normalizedEmail, other)) {
        return {
          valid: false,
          error: `Bu e-posta adresi "${other.name}" (@${other.username}) hesabıyla çakışıyor. Lütfen doğru sporcu satırını kontrol edin.`,
          normalized,
        };
      }
    }
  }

  return { valid: true, normalized };
}
