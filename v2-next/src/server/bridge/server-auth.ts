import type { App } from 'firebase-admin/app';
import type { Auth } from 'firebase-admin/auth';
import type { Firestore } from 'firebase-admin/firestore';
import {
  assertCloudWriteAllowed,
  canUidWriteToCloud,
  type WriteGuardConfig,
} from '@/lib/write-guard';

export interface VerifiedBridgeUser {
  authUid: string;
  appUid: string;
  role: 'athlete' | 'admin';
  status: 'approved';
  email: string | null;
}

export type BridgeAuthResult =
  | { ok: true; user: VerifiedBridgeUser }
  | { ok: false; status: 401 | 403 | 503; error: string };

export interface DecodedIdTokenLike {
  uid: string;
  email?: string | null;
  claims: Record<string, unknown>;
}

export interface BridgeAuthDeps {
  verifyIdToken(idToken: string): Promise<DecodedIdTokenLike>;
  getUserProfileDoc(authUid: string): Promise<Record<string, unknown> | null>;
  getUserRoleDoc(authUid: string): Promise<Record<string, unknown> | null>;
}

export interface FirebaseAdminServices {
  app: App;
  auth: Auth;
  db: Firestore;
}

let cachedAdminServices: FirebaseAdminServices | null = null;

function resolveProjectId(): string {
  return (
    process.env.FIREBASE_ADMIN_PROJECT_ID?.trim() ||
    process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID?.trim() ||
    'fitness-4f427'
  );
}

function isEmulatorMode(): boolean {
  return (
    process.env.NEXT_PUBLIC_USE_FIREBASE_EMULATOR === 'true' ||
    Boolean(process.env.FIREBASE_AUTH_EMULATOR_HOST?.trim()) ||
    Boolean(process.env.FIRESTORE_EMULATOR_HOST?.trim())
  );
}

async function initFirebaseAdminApp(): Promise<App> {
  const { applicationDefault, cert, getApp, getApps, initializeApp } = await import(
    'firebase-admin/app'
  );
  if (getApps().length > 0) {
    return getApp();
  }

  const projectId = resolveProjectId();
  const clientEmail = process.env.FIREBASE_ADMIN_CLIENT_EMAIL?.trim();
  const privateKeyRaw = process.env.FIREBASE_ADMIN_PRIVATE_KEY?.trim();

  if (clientEmail && privateKeyRaw) {
    const privateKey = privateKeyRaw.replace(/^"|"$/g, '').replace(/\\n/g, '\n');
    return initializeApp({
      credential: cert({ projectId, clientEmail, privateKey }),
      projectId,
    });
  }

  if (isEmulatorMode()) {
    return initializeApp({ projectId });
  }

  if (process.env.GOOGLE_APPLICATION_CREDENTIALS?.trim()) {
    return initializeApp({
      credential: applicationDefault(),
      projectId,
    });
  }

  // Last-resort ADC (e.g. Cloud Run / GCP metadata) with explicit projectId.
  return initializeApp({ projectId });
}

export async function getFirebaseAdminServices(): Promise<FirebaseAdminServices> {
  if (cachedAdminServices) {
    return cachedAdminServices;
  }

  const [{ getAuth }, { getFirestore }] = await Promise.all([
    import('firebase-admin/auth'),
    import('firebase-admin/firestore'),
  ]);
  const app = await initFirebaseAdminApp();
  const auth = getAuth(app);
  const db = getFirestore(app);
  cachedAdminServices = { app, auth, db };
  return cachedAdminServices;
}

function extractBearerToken(request: Request): string | null {
  const header = request.headers.get('authorization');
  if (!header) return null;
  const match = header.trim().match(/^Bearer\s+(\S+)$/i);
  if (!match || !match[1]) return null;
  return match[1].trim() || null;
}

function pickNonEmptyString(val: unknown): string | null {
  if (typeof val !== 'string') return null;
  const trimmed = val.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function resolveAppUid(
  authUid: string,
  isAdmin: boolean,
  profileDoc: Record<string, unknown> | null,
  roleDoc: Record<string, unknown> | null,
  claims: Record<string, unknown>
): string {
  return (
    pickNonEmptyString(profileDoc?.id) ??
    pickNonEmptyString(roleDoc?.appUid) ??
    pickNonEmptyString(claims.appUid) ??
    (isAdmin ? 'usr_admin' : `usr_${authUid}`)
  );
}

const TOKEN_REJECTED_CODES = new Set([
  'auth/id-token-expired',
  'auth/id-token-revoked',
  'auth/invalid-id-token',
  'auth/argument-error',
  'auth/user-disabled',
  'auth/user-not-found',
  'auth/invalid-user-token',
  'auth/session-cookie-expired',
  'auth/session-cookie-revoked',
]);

const SERVICE_UNAVAILABLE_CODES = new Set([
  'app/invalid-credential',
  'app/no-app',
  'app/duplicate-app',
  'auth/internal-error',
  'auth/network-request-failed',
  'auth/insufficient-permission',
  'auth/invalid-credential',
  'auth/project-not-found',
  'ECONNREFUSED',
  'ECONNRESET',
  'ENOTFOUND',
  'ETIMEDOUT',
  'EAI_AGAIN',
  'UNAVAILABLE',
  'DEADLINE_EXCEEDED',
  'INTERNAL',
]);

function extractErrorCode(err: unknown): string {
  if (!err || typeof err !== 'object') return '';
  if ('code' in err && typeof err.code === 'string') {
    return err.code.trim();
  }
  if (
    'errorInfo' in err &&
    err.errorInfo &&
    typeof err.errorInfo === 'object' &&
    'code' in err.errorInfo &&
    typeof err.errorInfo.code === 'string'
  ) {
    return err.errorInfo.code.trim();
  }
  return '';
}

function classifyVerifyTokenError(err: unknown): 401 | 503 {
  const code = extractErrorCode(err);
  if (code) {
    if (SERVICE_UNAVAILABLE_CODES.has(code) || code.startsWith('app/')) {
      return 503;
    }
    if (TOKEN_REJECTED_CODES.has(code) || code.startsWith('auth/')) {
      return 401;
    }
  }

  const msg = err instanceof Error ? err.message : String(err ?? '');
  if (
    /credential|default credentials|metadata|service.?account|private.?key|admin.*init|econn|etimedout|enotfound|network|fetch failed|unavailable|socket|timeout/i.test(
      msg
    )
  ) {
    return 503;
  }
  if (/token|jwt|signature|expired|revoked|malformed|audience|issuer|claim/i.test(msg)) {
    return 401;
  }

  return 503;
}

/**
 * Factory for server-side bridge authentication and approval verification.
 * Mirrors config/firestore.rules isAdmin() + approved user_profiles checks.
 */
export function createBridgeAuthenticator(deps: BridgeAuthDeps) {
  return async function verifyBridgeAuth(request: Request): Promise<BridgeAuthResult> {
    const token = extractBearerToken(request);
    if (!token) {
      return {
        ok: false,
        status: 401,
        error: 'Oturum doğrulaması gerekli (Authorization: Bearer token eksik).',
      };
    }

    let decoded: DecodedIdTokenLike;
    try {
      decoded = await deps.verifyIdToken(token);
    } catch (err) {
      const status = classifyVerifyTokenError(err);
      if (status === 503) {
        return {
          ok: false,
          status: 503,
          error: 'Kimlik doğrulama servisi şu anda yanıt veremiyor.',
        };
      }
      return {
        ok: false,
        status: 401,
        error: 'Geçersiz veya süresi dolmuş oturum jetonu.',
      };
    }

    if (!decoded || typeof decoded.uid !== 'string' || !decoded.uid.trim()) {
      return {
        ok: false,
        status: 401,
        error: 'Kimlik doğrulama jetonu geçersiz.',
      };
    }

    let profileDoc: Record<string, unknown> | null;
    let roleDoc: Record<string, unknown> | null;
    try {
      [profileDoc, roleDoc] = await Promise.all([
        deps.getUserProfileDoc(decoded.uid),
        deps.getUserRoleDoc(decoded.uid),
      ]);
    } catch {
      return {
        ok: false,
        status: 503,
        error: 'Kullanıcı yetki kayıtları şu anda doğrulanamıyor.',
      };
    }

    const claims = decoded.claims ?? {};
    const isAdmin =
      claims.admin === true ||
      claims.role === 'admin' ||
      roleDoc?.role === 'admin';

    const appUid = resolveAppUid(decoded.uid, isAdmin, profileDoc, roleDoc, claims);
    const email = pickNonEmptyString(decoded.email) ?? pickNonEmptyString(claims.email);

    if (isAdmin) {
      return {
        ok: true,
        user: {
          authUid: decoded.uid,
          appUid,
          role: 'admin',
          status: 'approved',
          email,
        },
      };
    }

    if (!profileDoc) {
      return {
        ok: false,
        status: 403,
        error: 'Hesap profili bulunamadı veya yönetici onayı bekliyor.',
      };
    }

    const profileStatus = pickNonEmptyString(profileDoc.status);
    if (profileStatus !== 'approved' && profileStatus !== 'active') {
      return {
        ok: false,
        status: 403,
        error: 'Bu işlem için yönetici tarafından onaylanmış sporcu hesabı gereklidir.',
      };
    }

    return {
      ok: true,
      user: {
        authUid: decoded.uid,
        appUid,
        role: 'athlete',
        status: 'approved',
        email,
      },
    };
  };
}

let defaultAuthenticator: ((request: Request) => Promise<BridgeAuthResult>) | null = null;

function getDefaultAuthenticator(): (request: Request) => Promise<BridgeAuthResult> {
  if (defaultAuthenticator) {
    return defaultAuthenticator;
  }

  defaultAuthenticator = createBridgeAuthenticator({
    async verifyIdToken(idToken: string) {
      const { auth } = await getFirebaseAdminServices();
      const decoded = await auth.verifyIdToken(idToken);
      return {
        uid: decoded.uid,
        email: decoded.email ?? null,
        claims: decoded as unknown as Record<string, unknown>,
      };
    },
    async getUserProfileDoc(authUid: string) {
      const { db } = await getFirebaseAdminServices();
      const snap = await db.collection('user_profiles').doc(authUid).get();
      return snap.exists ? ((snap.data() as Record<string, unknown>) ?? null) : null;
    },
    async getUserRoleDoc(authUid: string) {
      const { db } = await getFirebaseAdminServices();
      const snap = await db.collection('user_roles').doc(authUid).get();
      return snap.exists ? ((snap.data() as Record<string, unknown>) ?? null) : null;
    },
  });

  return defaultAuthenticator;
}

export async function verifyBridgeAuthContext(request: Request): Promise<BridgeAuthResult> {
  try {
    await getFirebaseAdminServices();
  } catch (err) {
    console.error(
      '[server-auth] bridge auth init error:',
      extractErrorCode(err) || (err instanceof Error ? err.name : 'unknown')
    );
    return {
      ok: false,
      status: 503,
      error: 'Sunucu kimlik doğrulama servisi başlatılamadı.',
    };
  }

  try {
    return await getDefaultAuthenticator()(request);
  } catch (err) {
    console.error(
      '[server-auth] bridge auth init error:',
      extractErrorCode(err) || (err instanceof Error ? err.name : 'unknown')
    );
    return {
      ok: false,
      status: 503,
      error: 'Sunucu kimlik doğrulama servisi başlatılamadı.',
    };
  }
}

/**
 * Enforces server-side write guard (WRITE_GUARD_MODE / CLOUD_WRITE_ALLOWLIST take strict precedence).
 */
export function assertBridgeCloudWriteAllowed(
  appUid: string | null | undefined,
  action: string,
  config?: WriteGuardConfig
): void {
  assertCloudWriteAllowed(appUid, action, config);
}

export function canBridgeUidWriteToCloud(
  appUid: string | null | undefined,
  config?: WriteGuardConfig
): boolean {
  return canUidWriteToCloud(appUid, config);
}
