import { describe, it, expect, afterEach } from 'vitest';
import {
  parseWriteAllowlist,
  canUidWriteToCloud,
  isReadOnlyShadowForUid,
  assertCloudWriteAllowed,
} from '@/lib/write-guard';

const ORIGINAL_CLOUD_ALLOWLIST = process.env.CLOUD_WRITE_ALLOWLIST;
const ORIGINAL_PUBLIC_ALLOWLIST = process.env.NEXT_PUBLIC_CLOUD_WRITE_ALLOWLIST;
const ORIGINAL_SERVER_MODE = process.env.WRITE_GUARD_MODE;
const ORIGINAL_MODE = process.env.NEXT_PUBLIC_WRITE_GUARD_MODE;

function restoreEnv(): void {
  if (ORIGINAL_CLOUD_ALLOWLIST === undefined) {
    delete process.env.CLOUD_WRITE_ALLOWLIST;
  } else {
    process.env.CLOUD_WRITE_ALLOWLIST = ORIGINAL_CLOUD_ALLOWLIST;
  }
  if (ORIGINAL_PUBLIC_ALLOWLIST === undefined) {
    delete process.env.NEXT_PUBLIC_CLOUD_WRITE_ALLOWLIST;
  } else {
    process.env.NEXT_PUBLIC_CLOUD_WRITE_ALLOWLIST = ORIGINAL_PUBLIC_ALLOWLIST;
  }
  if (ORIGINAL_SERVER_MODE === undefined) {
    delete process.env.WRITE_GUARD_MODE;
  } else {
    process.env.WRITE_GUARD_MODE = ORIGINAL_SERVER_MODE;
  }
  if (ORIGINAL_MODE === undefined) {
    delete process.env.NEXT_PUBLIC_WRITE_GUARD_MODE;
  } else {
    process.env.NEXT_PUBLIC_WRITE_GUARD_MODE = ORIGINAL_MODE;
  }
}

afterEach(() => {
  restoreEnv();
});

describe('per-UID cloud write allowlist (Review Focus #1)', () => {
  it('fails closed when allowlist is empty, whitespace, or missing', () => {
    expect(canUidWriteToCloud('usr_real_athlete', { mode: 'allowlist', allowlistRaw: '' })).toBe(false);
    expect(canUidWriteToCloud('usr_real_athlete', { mode: 'allowlist', allowlistRaw: '   ,  ' })).toBe(false);
    expect(canUidWriteToCloud('usr_real_athlete', {})).toBe(false);
    expect(isReadOnlyShadowForUid('usr_real_athlete', {})).toBe(true);
  });

  it('permits only exact allowlisted UIDs and blocks all others', () => {
    const cfg = { mode: 'allowlist', allowlistRaw: ' usr_v2_sandbox_qa , usr_pilot_1 ' };
    expect(parseWriteAllowlist(cfg.allowlistRaw).size).toBe(2);
    expect(canUidWriteToCloud('usr_v2_sandbox_qa', cfg)).toBe(true);
    expect(canUidWriteToCloud('usr_pilot_1', cfg)).toBe(true);
    expect(canUidWriteToCloud('usr_admin', cfg)).toBe(false);
    expect(() => assertCloudWriteAllowed('usr_admin', 'push-workout', cfg)).toThrow(/Salt-Okunur/i);
  });

  it('allows writes for any authenticated UID only when mode is explicitly open', () => {
    expect(canUidWriteToCloud('usr_real_athlete', { mode: 'open' })).toBe(true);
    expect(canUidWriteToCloud('', { mode: 'open' })).toBe(false);
  });

  it('fails closed on malformed allowlist entries and malformed modes', () => {
    expect(parseWriteAllowlist('*').size).toBe(0);
    expect(parseWriteAllowlist('usr_a;usr_b,{"uids":["x"]},has space,ctrl\nchar').size).toBe(0);
    expect(canUidWriteToCloud('usr_real_athlete', { mode: 'allowlist', allowlistRaw: '*' })).toBe(false);
    expect(canUidWriteToCloud(' usr_v2_sandbox_qa ', { mode: 'allowlist', allowlistRaw: 'usr_v2_sandbox_qa' })).toBe(false);
    expect(canUidWriteToCloud('usr_real_athlete', { mode: 'OPEN' })).toBe(false);
    expect(canUidWriteToCloud('usr_real_athlete', { mode: 'true' })).toBe(false);
    expect(canUidWriteToCloud('   ', { mode: 'open' })).toBe(false);
    expect(canUidWriteToCloud(null, { mode: 'open' })).toBe(false);
    expect(canUidWriteToCloud(undefined, { mode: 'open' })).toBe(false);
  });

  it('reads env defaults with CLOUD_WRITE_ALLOWLIST taking fail-closed precedence', () => {
    process.env.NEXT_PUBLIC_WRITE_GUARD_MODE = 'allowlist';
    process.env.NEXT_PUBLIC_CLOUD_WRITE_ALLOWLIST = 'usr_pilot_1';
    delete process.env.CLOUD_WRITE_ALLOWLIST;
    expect(canUidWriteToCloud('usr_pilot_1')).toBe(true);

    // Explicit empty server allowlist must override public allowlist and fail closed.
    process.env.CLOUD_WRITE_ALLOWLIST = '';
    expect(canUidWriteToCloud('usr_pilot_1')).toBe(false);

    // Explicit server allowlist restricts to its entries only.
    process.env.CLOUD_WRITE_ALLOWLIST = 'usr_server_only';
    expect(canUidWriteToCloud('usr_pilot_1')).toBe(false);
    expect(canUidWriteToCloud('usr_server_only')).toBe(true);
    expect(() => assertCloudWriteAllowed('usr_pilot_1', 'sync-history')).toThrow(
      /Salt-Okunur Doğrulama Modu/
    );
  });

  it('gives server-only WRITE_GUARD_MODE strict precedence over NEXT_PUBLIC_WRITE_GUARD_MODE (Review Focus #5)', () => {
    process.env.NEXT_PUBLIC_WRITE_GUARD_MODE = 'open';
    process.env.NEXT_PUBLIC_CLOUD_WRITE_ALLOWLIST = 'usr_pilot_1';
    delete process.env.CLOUD_WRITE_ALLOWLIST;

    // Without server mode override, public 'open' allows arbitrary UIDs.
    delete process.env.WRITE_GUARD_MODE;
    expect(canUidWriteToCloud('usr_other')).toBe(true);

    // Server mode 'allowlist' MUST override public 'open'.
    process.env.WRITE_GUARD_MODE = 'allowlist';
    expect(canUidWriteToCloud('usr_other')).toBe(false);
    expect(canUidWriteToCloud('usr_pilot_1')).toBe(true);

    // Explicit empty server mode also fails closed to allowlist.
    process.env.WRITE_GUARD_MODE = '';
    expect(canUidWriteToCloud('usr_other')).toBe(false);
    expect(canUidWriteToCloud('usr_pilot_1')).toBe(true);

    // Server mode 'open' overrides public 'allowlist'.
    process.env.NEXT_PUBLIC_WRITE_GUARD_MODE = 'allowlist';
    process.env.WRITE_GUARD_MODE = 'open';
    expect(canUidWriteToCloud('usr_other')).toBe(true);
  });
});
