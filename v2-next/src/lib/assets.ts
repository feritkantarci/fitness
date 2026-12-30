const DEFAULT_ASSET_BASE_URL = 'https://feritkantarci.github.io/celik-kodu-media/assets';
const LOCALHOST_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]']);
const CONTROL_CHAR_RE = /[\u0000-\u001f\u007f]/;
const SCHEME_RE = /^[a-zA-Z][a-zA-Z0-9+.-]*:/;
const MAX_DECODE_PASSES = 5;

function decodeVariants(input: string): string[] {
  const variants = [input];
  let current = input;

  for (let pass = 0; pass < MAX_DECODE_PASSES; pass++) {
    let decoded: string;
    try {
      decoded = decodeURIComponent(current);
    } catch {
      throw new Error('Asset path contains malformed percent-encoding.');
    }
    if (decoded === current) {
      return variants;
    }
    variants.push(decoded);
    current = decoded;
  }

  throw new Error('Asset path contains excessive percent-encoding.');
}

function assertNoTraversalInPath(pathSegmentInput: string): void {
  const variants = decodeVariants(pathSegmentInput);

  for (const variant of variants) {
    if (CONTROL_CHAR_RE.test(variant)) {
      throw new Error('Asset path must not contain control characters.');
    }
    if (variant.includes('\\')) {
      throw new Error('Asset path must not contain backslashes.');
    }
    const [pathOnly = ''] = variant.split(/[?#]/, 1);
    const segments = pathOnly.split('/');
    if (segments.some((segment) => segment === '..')) {
      throw new Error('Asset path must not contain ".." traversal segments.');
    }
  }
}

function assertSafeRelativePath(relativePath: string): void {
  const variants = decodeVariants(relativePath);

  for (const variant of variants) {
    if (CONTROL_CHAR_RE.test(variant)) {
      throw new Error('Asset path must not contain control characters.');
    }
    if (variant.includes('\\')) {
      throw new Error('Asset path must not contain backslashes.');
    }
    if (variant.startsWith('//')) {
      throw new Error('Asset path must not be protocol-relative.');
    }
    const compact = variant.replace(/\s+/g, '');
    if (SCHEME_RE.test(variant) || SCHEME_RE.test(compact)) {
      throw new Error('Asset path must not specify a URL scheme.');
    }
    const [pathOnly = ''] = variant.split(/[?#]/, 1);
    if (!pathOnly.replace(/^\/+/, '')) {
      throw new Error('Asset path must not be empty.');
    }
    const segments = pathOnly.split('/');
    if (segments.some((segment) => segment === '..')) {
      throw new Error('Asset path must not contain ".." traversal segments.');
    }
  }
}

/**
 * Validates and normalizes the external asset base URL.
 * Defaults to `https://fitness.kantarci.io/assets` when unset.
 */
export function validateAssetBaseUrl(raw?: string): string {
  const candidate = raw === undefined ? process.env.NEXT_PUBLIC_ASSET_BASE_URL : raw;
  const trimmed = (candidate ?? '').trim();

  if (!trimmed) {
    return DEFAULT_ASSET_BASE_URL;
  }

  if (CONTROL_CHAR_RE.test(trimmed) || trimmed.includes('\\')) {
    throw new Error('Asset base URL contains invalid characters.');
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw new Error(`Invalid asset base URL: "${trimmed}".`);
  }

  if (parsed.username || parsed.password) {
    throw new Error('Asset base URL must not contain embedded credentials.');
  }

  if (parsed.hostname.includes('*')) {
    throw new Error('Asset base URL must not contain wildcard hostnames.');
  }

  const isHttps = parsed.protocol === 'https:';
  const isLocalHttp =
    parsed.protocol === 'http:' && LOCALHOST_HOSTS.has(parsed.hostname.toLowerCase());

  if (!isHttps && !isLocalHttp) {
    throw new Error(
      `Unsupported asset base URL protocol "${parsed.protocol}" for host "${parsed.hostname}".`
    );
  }

  if (parsed.search || parsed.hash) {
    throw new Error('Asset base URL must not contain a query string or hash.');
  }

  const afterProtocol = trimmed.slice(parsed.protocol.length + 2);
  const slashIdx = afterProtocol.indexOf('/');
  if (slashIdx !== -1) {
    assertNoTraversalInPath(afterProtocol.slice(slashIdx));
  }

  return parsed.toString().replace(/\/+$/, '');
}

/**
 * Resolves a validated relative asset path against the validated asset base URL.
 */
export function resolveAssetUrl(relativePath: string, baseUrlOverride?: string): string {
  const baseUrl = validateAssetBaseUrl(baseUrlOverride);

  if (typeof relativePath !== 'string') {
    throw new Error('Asset path must be a string.');
  }

  const trimmed = relativePath.trim();
  if (!trimmed) {
    throw new Error('Asset path must not be empty.');
  }

  assertSafeRelativePath(trimmed);

  const queryOrHashIdx = trimmed.search(/[?#]/);
  const rawPathPart = queryOrHashIdx === -1 ? trimmed : trimmed.slice(0, queryOrHashIdx);
  const suffix = queryOrHashIdx === -1 ? '' : trimmed.slice(queryOrHashIdx);

  let normalizedPath = rawPathPart.replace(/^\/+/, '').replace(/\/+/g, '/');

  const basePathname = new URL(baseUrl).pathname.replace(/\/+$/, '');
  const baseEndsWithAssets = basePathname === '/assets' || basePathname.endsWith('/assets');

  if (baseEndsWithAssets && normalizedPath.startsWith('assets/')) {
    normalizedPath = normalizedPath.replace(/^assets\/+/, '');
  }

  if (!normalizedPath) {
    throw new Error('Asset path must not be empty.');
  }

  return `${baseUrl}/${normalizedPath}${suffix}`;
}
