export interface SecurityHeadersOptions {
  assetBaseUrl?: string;
  useEmulator?: boolean;
}

const LOCALHOST_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]']);
const EMULATOR_CONNECT_SOURCES = ['http://127.0.0.1:9099', 'http://127.0.0.1:8080'];

function normalizeAllowedAssetOrigin(raw?: string): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return null;
  }

  if (parsed.username || parsed.password) return null;
  if (parsed.hostname.includes('*')) return null;

  const isHttps = parsed.protocol === 'https:';
  const isLocalHttp =
    parsed.protocol === 'http:' && LOCALHOST_HOSTS.has(parsed.hostname.toLowerCase());

  if (!isHttps && !isLocalHttp) return null;

  return parsed.origin;
}

function formatDirective(name: string, sources: string[]): string {
  const uniqueSources = Array.from(new Set(sources.filter(Boolean)));
  return `${name} ${uniqueSources.join(' ')}`;
}

export function buildContentSecurityPolicy(options: SecurityHeadersOptions = {}): string {
  const assetOrigin = normalizeAllowedAssetOrigin(options.assetBaseUrl);
  const extraAsset = assetOrigin ? [assetOrigin] : [];
  const emulatorSources = options.useEmulator === true ? EMULATOR_CONNECT_SOURCES : [];

  const directives = [
    formatDirective('default-src', ["'self'"]),
    formatDirective('script-src', [
      "'self'",
      "'unsafe-inline'",
      'https://www.gstatic.com',
      'https://apis.google.com',
      'https://accounts.google.com',
    ]),
    formatDirective('worker-src', ["'self'", 'blob:']),
    formatDirective('connect-src', [
      "'self'",
      'https://firestore.googleapis.com',
      'https://identitytoolkit.googleapis.com',
      'https://securetoken.googleapis.com',
      'https://www.googleapis.com',
      'https://accounts.google.com',
      'https://oauth2.googleapis.com',
      'https://fitness-4f427.firebaseio.com',
      'https://fitness-4f427-default-rtdb.firebaseio.com',
      'https://europe-west1-fitness-4f427.cloudfunctions.net',
      'https://us-central1-fitness-4f427.cloudfunctions.net',
      'https://generativelanguage.googleapis.com',
      'https://celik-kodu.vercel.app',
      'https://garmin.kantarci.io',
      'https://intervals.icu',
      ...emulatorSources,
      ...extraAsset,
    ]),
    formatDirective('img-src', [
      "'self'",
      'data:',
      'blob:',
      'https://lh3.googleusercontent.com',
      'https://www.gstatic.com',
      'https://fitness.kantarci.io',
      'https://feritkantarci.github.io',
      ...extraAsset,
    ]),
    formatDirective('style-src', ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com']),
    formatDirective('font-src', ["'self'", 'data:', 'https://fonts.gstatic.com']),
    formatDirective('media-src', [
      "'self'",
      'data:',
      'blob:',
      'https://feritkantarci.github.io',
      'https://fitness.kantarci.io',
      ...extraAsset,
    ]),
    formatDirective('frame-src', [
      "'self'",
      'https://fitness-4f427.firebaseapp.com',
      'https://accounts.google.com',
    ]),
    formatDirective('object-src', ["'none'"]),
    formatDirective('base-uri', ["'self'"]),
    formatDirective('form-action', ["'self'"]),
    formatDirective('frame-ancestors', ["'self'"]),
  ];

  return directives.join('; ');
}

export function getSecurityHeaders(
  options: SecurityHeadersOptions = {}
): Array<{ key: string; value: string }> {
  const useEmulator =
    options.useEmulator ?? process.env.NEXT_PUBLIC_USE_FIREBASE_EMULATOR === 'true';

  return [
    {
      key: 'Content-Security-Policy',
      value: buildContentSecurityPolicy({ ...options, useEmulator }),
    },
    {
      key: 'X-Content-Type-Options',
      value: 'nosniff',
    },
    {
      key: 'Referrer-Policy',
      value: 'strict-origin-when-cross-origin',
    },
    {
      key: 'X-Frame-Options',
      value: 'SAMEORIGIN',
    },
  ];
}
