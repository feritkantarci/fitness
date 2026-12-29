import { describe, it, expect } from 'vitest';
import { maskGatewayErrorText } from '@/server/bridge/error-mask';
import {
  createBridgeAuthenticator,
  assertBridgeCloudWriteAllowed,
} from '@/server/bridge/server-auth';
import {
  createDistributedPushLock,
  createInMemoryLockStore,
} from '@/server/bridge/distributed-lock';

describe('maskGatewayErrorText', () => {
  it('redacts Gemini AIza keys, sk- keys, Bearer/Basic headers, and sensitive query params', () => {
    const raw = [
      'Upstream failed at https://generativelanguage.googleapis.com/v1/models?key=AIzaSyBieTQ50PsVTLW1gTfsx52l42RJJ63xNqo&token=tok_secret_123',
      'OpenAI key sk-proj-abc1234567890XYZ rejected',
      'Header Authorization: Bearer eyJhbGciOiJSUzI1NiIsInR5cCI6IkpXVCJ9.payload.sig',
      'Proxy Basic dXNlcjpzZWNyZXQ= rejected',
      'Params ?password=mySecretPass123&api_key=abc99999',
    ].join(' | ');

    const masked = maskGatewayErrorText(raw);

    expect(masked).not.toContain('AIzaSyBieTQ50PsVTLW1gTfsx52l42RJJ63xNqo');
    expect(masked).not.toContain('sk-proj-abc1234567890XYZ');
    expect(masked).not.toContain('eyJhbGciOiJSUzI1NiIsInR5cCI6IkpXVCJ9');
    expect(masked).not.toContain('dXNlcjpzZWNyZXQ=');
    expect(masked).not.toContain('tok_secret_123');
    expect(masked).not.toContain('mySecretPass123');
    expect(masked).not.toContain('abc99999');
    expect(masked).toContain('?key=[GİZLİ]');
    expect(masked).toContain('&token=[GİZLİ]');
    expect(masked).toContain('?password=[GİZLİ]');
    expect(masked).toContain('&api_key=[GİZLİ]');
  });

  it('preserves benign error text without false redactions', () => {
    expect(maskGatewayErrorText('Tredict bağlantısı zaman aşımına uğradı.')).toBe(
      'Tredict bağlantısı zaman aşımına uğradı.'
    );
  });
});

describe('verifyBridgeAuthContext (createBridgeAuthenticator)', () => {
  function makeRequest(authHeader?: string): Request {
    const headers = new Headers();
    if (authHeader !== undefined) {
      headers.set('Authorization', authHeader);
    }
    return new Request('https://v2.fitness.kantarci.io/api/tredict/ai-generate', {
      method: 'POST',
      headers,
    });
  }

  it('rejects missing or malformed Authorization: Bearer header with 401', async () => {
    const verify = createBridgeAuthenticator({
      verifyIdToken: async () => ({ uid: 'auth1', email: 'a@b.com', claims: {} }),
      getUserProfileDoc: async () => null,
      getUserRoleDoc: async () => null,
    });

    const missing = await verify(makeRequest());
    expect(missing).toMatchObject({ ok: false, status: 401 });

    const basic = await verify(makeRequest('Basic dXNlcjpwYXNz'));
    expect(basic).toMatchObject({ ok: false, status: 401 });

    const emptyBearer = await verify(makeRequest('Bearer   '));
    expect(emptyBearer).toMatchObject({ ok: false, status: 401 });
  });

  it('rejects invalid or expired Firebase ID token with 401', async () => {
    const verify = createBridgeAuthenticator({
      verifyIdToken: async () => {
        throw new Error('Firebase ID token has expired.');
      },
      getUserProfileDoc: async () => null,
      getUserRoleDoc: async () => null,
    });

    const result = await verify(makeRequest('Bearer expired-token'));
    expect(result).toMatchObject({ ok: false, status: 401 });
  });

  it('rejects pending, rejected, and missing-profile non-admin users with 403', async () => {
    const verifyPending = createBridgeAuthenticator({
      verifyIdToken: async () => ({ uid: 'auth_p', email: 'p@test.com', claims: {} }),
      getUserProfileDoc: async () => ({ id: 'usr_p', status: 'pending', role: 'athlete' }),
      getUserRoleDoc: async () => ({ role: 'athlete', appUid: 'usr_p' }),
    });
    expect(await verifyPending(makeRequest('Bearer tok'))).toMatchObject({
      ok: false,
      status: 403,
    });

    const verifyRejected = createBridgeAuthenticator({
      verifyIdToken: async () => ({ uid: 'auth_r', email: 'r@test.com', claims: {} }),
      getUserProfileDoc: async () => ({ id: 'usr_r', status: 'rejected', role: 'athlete' }),
      getUserRoleDoc: async () => ({ role: 'athlete', appUid: 'usr_r' }),
    });
    expect(await verifyRejected(makeRequest('Bearer tok'))).toMatchObject({
      ok: false,
      status: 403,
    });

    const verifyMissingProfile = createBridgeAuthenticator({
      verifyIdToken: async () => ({ uid: 'auth_m', email: 'm@test.com', claims: {} }),
      getUserProfileDoc: async () => null,
      getUserRoleDoc: async () => null,
    });
    expect(await verifyMissingProfile(makeRequest('Bearer tok'))).toMatchObject({
      ok: false,
      status: 403,
    });
  });

  it('approves athletes with status === "approved"', async () => {
    const verify = createBridgeAuthenticator({
      verifyIdToken: async () => ({ uid: 'auth_ok', email: 'ok@test.com', claims: {} }),
      getUserProfileDoc: async () => ({
        id: 'usr_pilot_1',
        status: 'approved',
        role: 'athlete',
      }),
      getUserRoleDoc: async () => ({ role: 'athlete', appUid: 'usr_pilot_1' }),
    });

    const result = await verify(makeRequest('Bearer valid-token'));
    expect(result).toEqual({
      ok: true,
      user: {
        authUid: 'auth_ok',
        appUid: 'usr_pilot_1',
        role: 'athlete',
        status: 'approved',
        email: 'ok@test.com',
      },
    });
  });

  it('approves verified admins via claims.admin, claims.role, or user_roles.role even without a user_profiles doc', async () => {
    const byAdminClaim = createBridgeAuthenticator({
      verifyIdToken: async () => ({
        uid: 'adm1',
        email: 'adm1@test.com',
        claims: { admin: true },
      }),
      getUserProfileDoc: async () => null,
      getUserRoleDoc: async () => null,
    });
    expect(await byAdminClaim(makeRequest('Bearer tok'))).toEqual({
      ok: true,
      user: {
        authUid: 'adm1',
        appUid: 'usr_admin',
        role: 'admin',
        status: 'approved',
        email: 'adm1@test.com',
      },
    });

    const byRoleClaim = createBridgeAuthenticator({
      verifyIdToken: async () => ({
        uid: 'adm2',
        email: 'adm2@test.com',
        claims: { role: 'admin', appUid: 'usr_coach_2' },
      }),
      getUserProfileDoc: async () => null,
      getUserRoleDoc: async () => null,
    });
    expect(await byRoleClaim(makeRequest('Bearer tok'))).toEqual({
      ok: true,
      user: {
        authUid: 'adm2',
        appUid: 'usr_coach_2',
        role: 'admin',
        status: 'approved',
        email: 'adm2@test.com',
      },
    });

    const byRoleDoc = createBridgeAuthenticator({
      verifyIdToken: async () => ({
        uid: 'adm3',
        email: 'adm3@test.com',
        claims: {},
      }),
      getUserProfileDoc: async () => null,
      getUserRoleDoc: async () => ({ role: 'admin', appUid: 'usr_admin' }),
    });
    expect(await byRoleDoc(makeRequest('Bearer tok'))).toEqual({
      ok: true,
      user: {
        authUid: 'adm3',
        appUid: 'usr_admin',
        role: 'admin',
        status: 'approved',
        email: 'adm3@test.com',
      },
    });
  });

  it('respects server-side WRITE_GUARD_MODE precedence over NEXT_PUBLIC_WRITE_GUARD_MODE', () => {
    const prevServerMode = process.env.WRITE_GUARD_MODE;
    const prevPublicMode = process.env.NEXT_PUBLIC_WRITE_GUARD_MODE;
    const prevServerAllow = process.env.CLOUD_WRITE_ALLOWLIST;
    try {
      process.env.NEXT_PUBLIC_WRITE_GUARD_MODE = 'open';
      process.env.WRITE_GUARD_MODE = 'allowlist';
      process.env.CLOUD_WRITE_ALLOWLIST = 'usr_allowed_only';

      expect(() =>
        assertBridgeCloudWriteAllowed('usr_blocked', 'push-workout')
      ).toThrow(/Salt-Okunur/);
      expect(() =>
        assertBridgeCloudWriteAllowed('usr_allowed_only', 'push-workout')
      ).not.toThrow();
    } finally {
      if (prevServerMode === undefined) delete process.env.WRITE_GUARD_MODE;
      else process.env.WRITE_GUARD_MODE = prevServerMode;
      if (prevPublicMode === undefined) delete process.env.NEXT_PUBLIC_WRITE_GUARD_MODE;
      else process.env.NEXT_PUBLIC_WRITE_GUARD_MODE = prevPublicMode;
      if (prevServerAllow === undefined) delete process.env.CLOUD_WRITE_ALLOWLIST;
      else process.env.CLOUD_WRITE_ALLOWLIST = prevServerAllow;
    }
  });
});

describe('createDistributedPushLock', () => {
  it('serializes concurrent callers on the same lockKey strictly in order', async () => {
    let nowMs = 1_000_000;
    const store = createInMemoryLockStore(() => nowMs);
    const lock = createDistributedPushLock(store, {
      now: () => nowMs,
      pollIntervalMs: 5,
    });

    const events: string[] = [];
    let activeCount = 0;
    let maxConcurrent = 0;

    const runJob = (id: string, delayMs: number) =>
      lock.withLock('usr_1:tredict', async () => {
        activeCount += 1;
        maxConcurrent = Math.max(maxConcurrent, activeCount);
        events.push(`start:${id}`);
        await new Promise((r) => setTimeout(r, delayMs));
        events.push(`end:${id}`);
        activeCount -= 1;
        return id;
      });

    const [r1, r2, r3] = await Promise.all([
      runJob('A', 25),
      runJob('B', 15),
      runJob('C', 5),
    ]);

    expect([r1, r2, r3]).toEqual(['A', 'B', 'C']);
    expect(maxConcurrent).toBe(1);
    expect(events).toEqual([
      'start:A',
      'end:A',
      'start:B',
      'end:B',
      'start:C',
      'end:C',
    ]);
  });

  it('releases the lock even when fn() throws', async () => {
    const store = createInMemoryLockStore();
    const lock = createDistributedPushLock(store, { pollIntervalMs: 5 });

    await expect(
      lock.withLock('usr_2:tredict', async () => {
        throw new Error('Upstream failed');
      })
    ).rejects.toThrow('Upstream failed');

    const nextResult = await lock.withLock('usr_2:tredict', async () => 'recovered');
    expect(nextResult).toBe('recovered');
  });

  it('reclaims expired stale leases (expiresAt <= now) without deadlocking', async () => {
    let nowMs = 50_000;
    const store = createInMemoryLockStore(() => nowMs);
    const lock = createDistributedPushLock(store, {
      now: () => nowMs,
      pollIntervalMs: 5,
    });

    // Seed an already-expired stale lease held by a crashed instance.
    const acquiredStale = await store.tryAcquire('usr_3:tredict', 'dead-owner', 5_000);
    expect(acquiredStale).toBe(true);

    // Advance clock past lease expiry.
    nowMs += 5_001;

    const result = await lock.withLock(
      'usr_3:tredict',
      async () => 'reclaimed-ok',
      { ttlMs: 10_000, maxWaitMs: 500 }
    );
    expect(result).toBe('reclaimed-ok');
  });
});
