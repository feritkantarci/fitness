export interface WriteGuardConfig {
  mode?: string;
  allowlistRaw?: string;
}

export type WriteGuardMode = 'allowlist' | 'open';

const SAFE_UID_RE = /^[a-zA-Z0-9._+:@-]+$/;

function resolveMode(config?: WriteGuardConfig): WriteGuardMode {
  let rawMode: string | undefined;
  if (config?.mode !== undefined) {
    rawMode = config.mode;
  } else if (process.env.WRITE_GUARD_MODE !== undefined) {
    // Explicit server-only mode (even empty string) takes fail-closed precedence over public env.
    rawMode = process.env.WRITE_GUARD_MODE;
  } else {
    rawMode = process.env.NEXT_PUBLIC_WRITE_GUARD_MODE;
  }
  return rawMode === 'open' ? 'open' : 'allowlist';
}

function resolveAllowlistRaw(config?: WriteGuardConfig): string | undefined {
  if (config?.allowlistRaw !== undefined) {
    return config.allowlistRaw;
  }
  // Explicit server allowlist (even empty string) takes fail-closed precedence.
  if (process.env.CLOUD_WRITE_ALLOWLIST !== undefined) {
    return process.env.CLOUD_WRITE_ALLOWLIST;
  }
  return process.env.NEXT_PUBLIC_CLOUD_WRITE_ALLOWLIST;
}

function isValidUid(uid: unknown): uid is string {
  return (
    typeof uid === 'string' &&
    uid.length > 0 &&
    uid.trim() === uid &&
    SAFE_UID_RE.test(uid)
  );
}

/**
 * Parses a comma-separated UID allowlist into an exact-match set.
 * Fails closed by discarding blank or malformed entries (wildcards, whitespace, control chars, etc.).
 */
export function parseWriteAllowlist(raw?: string): ReadonlySet<string> {
  if (typeof raw !== 'string') {
    return new Set<string>();
  }

  const allowed = new Set<string>();
  for (const part of raw.split(',')) {
    const trimmed = part.trim();
    if (trimmed && SAFE_UID_RE.test(trimmed)) {
      allowed.add(trimmed);
    }
  }
  return allowed;
}

/**
 * Determines whether a UID is permitted to write to cloud Firestore.
 * Defaults strictly to fail-closed allowlist mode unless mode is explicitly `'open'`.
 */
export function canUidWriteToCloud(
  uid: string | null | undefined,
  config?: WriteGuardConfig
): boolean {
  if (!isValidUid(uid)) {
    return false;
  }

  if (resolveMode(config) === 'open') {
    return true;
  }

  const allowlist = parseWriteAllowlist(resolveAllowlistRaw(config));
  return allowlist.has(uid);
}

/**
 * Returns true when the given UID must stay in read-only shadow verification mode.
 */
export function isReadOnlyShadowForUid(
  uid: string | null | undefined,
  config?: WriteGuardConfig
): boolean {
  return !canUidWriteToCloud(uid, config);
}

/**
 * Throws a fail-closed error when a UID is not allowed to perform a cloud write.
 */
export function assertCloudWriteAllowed(
  uid: string | null | undefined,
  action: string,
  config?: WriteGuardConfig
): void {
  if (canUidWriteToCloud(uid, config)) {
    return;
  }

  const safeAction = typeof action === 'string' && action.trim() ? action.trim() : 'cloud-write';
  throw new Error(
    `Salt-Okunur Doğrulama Modu: "${safeAction}" yazma işlemi bu kullanıcı için engellendi.`
  );
}
