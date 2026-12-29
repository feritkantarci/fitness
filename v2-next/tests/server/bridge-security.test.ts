import { describe, it, expect, vi } from 'vitest';
import type { Firestore } from 'firebase-admin/firestore';
import { maskGatewayErrorText } from '@/server/bridge/error-mask';
import {
  createBridgeAuthenticator,
  assertBridgeCloudWriteAllowed,
} from '@/server/bridge/server-auth';
import {
  createDistributedPushLock,
  createFirestoreLockStore,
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
    expect(maskGatewayErrorText('monkey=1')).toBe('monkey=1');
  });

  it('redacts underscore-prefixed secret params and specific bridge/OAuth keys', () => {
    const raw =
      'tredict_token=td_123 intervals_token=iv_456 refresh_token=rf_789 client_secret=cs_000 gemini_api_key=gk_111 custom_secret=sec_222';
    const masked = maskGatewayErrorText(raw);

    expect(masked).not.toContain('td_123');
    expect(masked).not.toContain('iv_456');
    expect(masked).not.toContain('rf_789');
    expect(masked).not.toContain('cs_000');
    expect(masked).not.toContain('gk_111');
    expect(masked).not.toContain('sec_222');
    expect(masked).toContain('tredict_token=[GİZLİ]');
    expect(masked).toContain('intervals_token=[GİZLİ]');
    expect(masked).toContain('refresh_token=[GİZLİ]');
    expect(masked).toContain('client_secret=[GİZLİ]');
    expect(masked).toContain('gemini_api_key=[GİZLİ]');
    expect(masked).toContain('custom_secret=[GİZLİ]');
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

  it('rejects invalid or expired Firebase ID token codes with 401', async () => {
    for (const code of [
      'auth/id-token-expired',
      'auth/argument-error',
      'auth/invalid-id-token',
    ]) {
      const verify = createBridgeAuthenticator({
        verifyIdToken: async () => {
          const err = new Error('Token error') as Error & { code: string };
          err.code = code;
          throw err;
        },
        getUserProfileDoc: async () => null,
        getUserRoleDoc: async () => null,
      });

      const result = await verify(makeRequest('Bearer bad-token'));
      expect(result).toMatchObject({ ok: false, status: 401 });
    }
  });

  it('returns 503 when verifyIdToken fails due to Admin credential, internal, or network errors', async () => {
    const infraErrors: Array<Error & { code?: string }> = [
      Object.assign(new Error('Credential failed'), { code: 'app/invalid-credential' }),
      Object.assign(new Error('Internal auth error'), { code: 'auth/internal-error' }),
      Object.assign(new Error('connect ECONNREFUSED 127.0.0.1:9099'), { code: 'ECONNREFUSED' }),
    ];

    for (const infraErr of infraErrors) {
      const verify = createBridgeAuthenticator({
        verifyIdToken: async () => {
          throw infraErr;
        },
        getUserProfileDoc: async () => null,
        getUserRoleDoc: async () => null,
      });

      const result = await verify(makeRequest('Bearer valid-looking-token'));
      expect(result).toMatchObject({ ok: false, status: 503 });
    }
  });

  it('returns 503 when Firestore user profile or role lookup fails', async () => {
    const verifyProfileFail = createBridgeAuthenticator({
      verifyIdToken: async () => ({ uid: 'auth1', email: 'a@b.com', claims: {} }),
      getUserProfileDoc: async () => {
        throw new Error('Firestore unavailable');
      },
      getUserRoleDoc: async () => null,
    });
    expect(await verifyProfileFail(makeRequest('Bearer valid-token'))).toMatchObject({
      ok: false,
      status: 503,
    });

    const verifyRoleFail = createBridgeAuthenticator({
      verifyIdToken: async () => ({ uid: 'auth1', email: 'a@b.com', claims: {} }),
      getUserProfileDoc: async () => ({ id: 'usr_1', status: 'approved' }),
      getUserRoleDoc: async () => {
        throw new Error('DEADLINE_EXCEEDED');
      },
    });
    expect(await verifyRoleFail(makeRequest('Bearer valid-token'))).toMatchObject({
      ok: false,
      status: 503,
    });
  });

  it('returns 503 from verifyBridgeAuthContext when Firebase Admin init fails (even without Bearer header)', async () => {
    const prevEmail = process.env.FIREBASE_ADMIN_CLIENT_EMAIL;
    const prevKey = process.env.FIREBASE_ADMIN_PRIVATE_KEY;

    vi.resetModules();
    try {
      process.env.FIREBASE_ADMIN_CLIENT_EMAIL = 'bad@test.iam.gserviceaccount.com';
      process.env.FIREBASE_ADMIN_PRIVATE_KEY = 'not-a-valid-pem-private-key';

      const freshMod = await import('@/server/bridge/server-auth');
      const unauthReq = makeRequest();
      const authReq = makeRequest('Bearer some-token');

      expect(await freshMod.verifyBridgeAuthContext(unauthReq)).toMatchObject({
        ok: false,
        status: 503,
      });
      expect(await freshMod.verifyBridgeAuthContext(authReq)).toMatchObject({
        ok: false,
        status: 503,
      });
    } finally {
      vi.resetModules();
      if (prevEmail === undefined) delete process.env.FIREBASE_ADMIN_CLIENT_EMAIL;
      else process.env.FIREBASE_ADMIN_CLIENT_EMAIL = prevEmail;
      if (prevKey === undefined) delete process.env.FIREBASE_ADMIN_PRIVATE_KEY;
      else process.env.FIREBASE_ADMIN_PRIVATE_KEY = prevKey;
    }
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

  it('enforces owner-checked release so stale owner A cannot delete reclaimed lease of owner B', async () => {
    let nowMs = 10_000;
    const store = createInMemoryLockStore(() => nowMs);
    const lockA = createDistributedPushLock(store, { now: () => nowMs, pollIntervalMs: 5 });
    const lockB = createDistributedPushLock(store, { now: () => nowMs, pollIntervalMs: 5 });

    let releaseA!: () => void;
    const gateA = new Promise<void>((resolve) => {
      releaseA = resolve;
    });
    let aEntered = false;

    const jobA = lockA.withLock(
      'usr_owner_test',
      async () => {
        aEntered = true;
        await gateA;
        return 'A';
      },
      { ttlMs: 1_000, maxWaitMs: 500 }
    );

    await vi.waitFor(() => expect(aEntered).toBe(true));

    // Expire A's lease while A is still running.
    nowMs += 1_001;

    let releaseB!: () => void;
    const gateB = new Promise<void>((resolve) => {
      releaseB = resolve;
    });
    let bEntered = false;

    // Separate instance B reclaims the expired lease.
    const jobB = lockB.withLock(
      'usr_owner_test',
      async () => {
        bEntered = true;
        await gateB;
        return 'B';
      },
      { ttlMs: 5_000, maxWaitMs: 500 }
    );

    await vi.waitFor(() => expect(bEntered).toBe(true));

    // Now A finishes and calls store.release(key, ownerA). B's lease MUST stay intact!
    releaseA();
    expect(await jobA).toBe('A');

    // Caller C must still be blocked while B holds the reclaimed lease.
    const cAcquired = await store.tryAcquire('usr_owner_test', 'caller-C', 5_000);
    expect(cAcquired).toBe(false);

    releaseB();
    expect(await jobB).toBe('B');

    // After B finishes and releases, C can acquire cleanly.
    const cAcquiredAfterB = await store.tryAcquire('usr_owner_test', 'caller-C', 5_000);
    expect(cAcquiredAfterB).toBe(true);
  });

  it('throws cleanly on maxWaitMs timeout for both store contention and in-process queue wait', async () => {
    const store = createInMemoryLockStore();
    const lock = createDistributedPushLock(store, { pollIntervalMs: 10 });

    // 1. Store contention timeout (another instance holds lease).
    await store.tryAcquire('usr_timeout_store', 'remote-owner', 60_000);
    const fnNeverCalled = vi.fn(async () => 'never');

    await expect(
      lock.withLock('usr_timeout_store', fnNeverCalled, { maxWaitMs: 55 })
    ).rejects.toThrow(/zaman aşımına uğradı/);
    expect(fnNeverCalled).not.toHaveBeenCalled();

    // 2. In-process queue wait timeout (deadline computed before awaiting prevTail).
    let releaseHolder!: () => void;
    const holderGate = new Promise<void>((resolve) => {
      releaseHolder = resolve;
    });
    let holderEntered = false;
    const holder = lock.withLock('usr_timeout_queue', async () => {
      holderEntered = true;
      await holderGate;
      return 'holder-done';
    });

    await vi.waitFor(() => expect(holderEntered).toBe(true));

    const queuedFn = vi.fn(async () => 'queued-never');
    await expect(
      lock.withLock('usr_timeout_queue', queuedFn, { maxWaitMs: 55 })
    ).rejects.toThrow(/zaman aşımına uğradı/);
    expect(queuedFn).not.toHaveBeenCalled();

    releaseHolder();
    expect(await holder).toBe('holder-done');

    // Subsequent caller after holder finishes still works cleanly.
    const afterTimeout = await lock.withLock('usr_timeout_queue', async () => 'ok-after');
    expect(afterTimeout).toBe('ok-after');
  });
});

describe('createFirestoreLockStore', () => {
  it('uses atomic runTransaction on app_system/push_lock_<hash> with TTL reclaim and owner-checked delete', async () => {
    let nowMs = 20_000;
    const docs = new Map<string, Record<string, unknown>>();
    const setMock = vi.fn();
    const deleteMock = vi.fn();

    const makeDocRef = (path: string) => ({ path });

    const mockDb = {
      collection(colName: string) {
        return {
          doc(docId: string) {
            return makeDocRef(`${colName}/${docId}`);
          },
        };
      },
      async runTransaction<T>(fn: (tx: {
        get: (ref: { path: string }) => Promise<{ exists: boolean; data: () => Record<string, unknown> | undefined }>;
        set: (ref: { path: string }, data: Record<string, unknown>) => void;
        delete: (ref: { path: string }) => void;
      }) => Promise<T>): Promise<T> {
        const tx = {
          async get(ref: { path: string }) {
            const data = docs.get(ref.path);
            return {
              exists: data !== undefined,
              data: () => data,
            };
          },
          set(ref: { path: string }, data: Record<string, unknown>) {
            setMock(ref.path, data);
            docs.set(ref.path, data);
          },
          delete(ref: { path: string }) {
            deleteMock(ref.path);
            docs.delete(ref.path);
          },
        };
        return fn(tx);
      },
    } as unknown as Firestore;

    const store = createFirestoreLockStore(mockDb, () => nowMs);

    // Owner A acquires lock.
    expect(await store.tryAcquire('usr_fs:tredict', 'owner-A', 5_000)).toBe(true);
    expect(setMock).toHaveBeenCalledTimes(1);
    const [docPath, written] = setMock.mock.calls[0] as [string, Record<string, unknown>];
    expect(docPath).toMatch(/^app_system\/push_lock_[a-f0-9]{32}$/);
    expect(written).toMatchObject({ ownerId: 'owner-A', acquiredAt: 20_000, expiresAt: 25_000 });

    // Owner B is blocked while lease is active.
    expect(await store.tryAcquire('usr_fs:tredict', 'owner-B', 5_000)).toBe(false);

    // Wrong owner cannot delete A's lease.
    await store.release('usr_fs:tredict', 'owner-B');
    expect(deleteMock).not.toHaveBeenCalled();

    // Advance past TTL -> Owner B reclaims.
    nowMs += 5_001;
    expect(await store.tryAcquire('usr_fs:tredict', 'owner-B', 5_000)).toBe(true);

    // Stale owner A release does NOT delete B's lease.
    await store.release('usr_fs:tredict', 'owner-A');
    expect(deleteMock).not.toHaveBeenCalled();

    // Matching owner B releases cleanly.
    await store.release('usr_fs:tredict', 'owner-B');
    expect(deleteMock).toHaveBeenCalledWith(docPath);
    expect(docs.has(docPath)).toBe(false);
  });
});
