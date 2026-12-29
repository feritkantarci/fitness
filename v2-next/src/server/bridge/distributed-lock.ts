import { createHash, randomUUID } from 'node:crypto';
import type { Firestore } from 'firebase-admin/firestore';

export interface DistributedLockStore {
  tryAcquire(lockKey: string, ownerId: string, ttlMs: number): Promise<boolean>;
  release(lockKey: string, ownerId: string): Promise<void>;
}

export interface DistributedPushLockOptions {
  now?: () => number;
  defaultTtlMs?: number;
  defaultMaxWaitMs?: number;
  pollIntervalMs?: number;
}

export interface WithLockOptions {
  ttlMs?: number;
  maxWaitMs?: number;
}

function hashLockKey(lockKey: string): string {
  return createHash('sha256').update(lockKey).digest('hex').slice(0, 32);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function waitWithDeadline(promise: Promise<void>, remainingMs: number): Promise<boolean> {
  if (remainingMs <= 0) return false;
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      promise.then(
        () => true,
        () => true
      ),
      new Promise<boolean>((resolve) => {
        timer = setTimeout(() => resolve(false), remainingMs);
      }),
    ]);
  } finally {
    if (timer !== undefined) {
      clearTimeout(timer);
    }
  }
}

/**
 * Deterministic in-memory TTL lease store for tests and non-Firestore local environments.
 */
export function createInMemoryLockStore(
  now: () => number = () => Date.now()
): DistributedLockStore {
  const leases = new Map<string, { ownerId: string; expiresAt: number }>();

  return {
    async tryAcquire(lockKey: string, ownerId: string, ttlMs: number): Promise<boolean> {
      const currentMs = now();
      const existing = leases.get(lockKey);
      if (existing && existing.expiresAt > currentMs) {
        return false;
      }
      leases.set(lockKey, { ownerId, expiresAt: currentMs + ttlMs });
      return true;
    },
    async release(lockKey: string, ownerId: string): Promise<void> {
      const existing = leases.get(lockKey);
      if (existing && existing.ownerId === ownerId) {
        leases.delete(lockKey);
      }
    },
  };
}

/**
 * Firestore atomic transaction TTL lease store (`app_system/push_lock_<hash>`).
 * Reclaims expired stale leases automatically so crashed instances cannot deadlock.
 */
export function createFirestoreLockStore(
  db: Firestore,
  now: () => number = () => Date.now()
): DistributedLockStore {
  return {
    async tryAcquire(lockKey: string, ownerId: string, ttlMs: number): Promise<boolean> {
      const docId = `push_lock_${hashLockKey(lockKey)}`;
      const docRef = db.collection('app_system').doc(docId);

      return db.runTransaction(async (tx) => {
        const snap = await tx.get(docRef);
        const currentMs = now();
        if (snap.exists) {
          const data = snap.data() as { expiresAt?: unknown } | undefined;
          const expiresAt = typeof data?.expiresAt === 'number' ? data.expiresAt : 0;
          if (expiresAt > currentMs) {
            return false;
          }
        }

        tx.set(docRef, {
          lockKeyHash: hashLockKey(lockKey),
          ownerId,
          acquiredAt: currentMs,
          expiresAt: currentMs + ttlMs,
        });
        return true;
      });
    },

    async release(lockKey: string, ownerId: string): Promise<void> {
      const docId = `push_lock_${hashLockKey(lockKey)}`;
      const docRef = db.collection('app_system').doc(docId);

      await db.runTransaction(async (tx) => {
        const snap = await tx.get(docRef);
        if (!snap.exists) return;
        const data = snap.data() as { ownerId?: unknown } | undefined;
        if (data?.ownerId === ownerId) {
          tx.delete(docRef);
        }
      });
    },
  };
}

/**
 * Creates a distributed push lock combining local per-key FIFO queueing (zero intra-process races)
 * with distributed TTL leases across serverless instances.
 */
export function createDistributedPushLock(
  store: DistributedLockStore = createInMemoryLockStore(),
  options: DistributedPushLockOptions = {}
) {
  const now = options.now ?? (() => Date.now());
  const defaultTtlMs = options.defaultTtlMs ?? 30_000;
  const defaultMaxWaitMs = options.defaultMaxWaitMs ?? 15_000;
  const pollIntervalMs = options.pollIntervalMs ?? 50;

  const localTailMap = new Map<string, Promise<void>>();

  async function withLock<T>(
    lockKey: string,
    fn: () => Promise<T>,
    lockOptions?: WithLockOptions
  ): Promise<T> {
    const cleanKey = String(lockKey || '').trim() || 'default';
    const ttlMs = Math.max(500, lockOptions?.ttlMs ?? defaultTtlMs);
    const maxWaitMs = Math.max(50, lockOptions?.maxWaitMs ?? defaultMaxWaitMs);
    const deadline = now() + maxWaitMs;

    const prevTail = localTailMap.get(cleanKey) ?? Promise.resolve();
    let releaseLocal!: () => void;
    const currentTail = new Promise<void>((resolve) => {
      releaseLocal = resolve;
    });
    const chainedTail = prevTail.then(() => currentTail, () => currentTail);
    localTailMap.set(cleanKey, chainedTail);

    try {
      const turnReady = await waitWithDeadline(prevTail, deadline - now());
      if (!turnReady) {
        throw new Error(
          'Eşzamanlı saat gönderimi kilidi zaman aşımına uğradı. Lütfen tekrar deneyin.'
        );
      }

      const ownerId = randomUUID();
      let acquired = false;

      while (true) {
        acquired = await store.tryAcquire(cleanKey, ownerId, ttlMs);
        if (acquired) break;
        if (now() >= deadline) {
          throw new Error(
            'Eşzamanlı saat gönderimi kilidi zaman aşımına uğradı. Lütfen tekrar deneyin.'
          );
        }
        await sleep(pollIntervalMs);
      }

      try {
        return await fn();
      } finally {
        await store.release(cleanKey, ownerId).catch(() => {});
      }
    } finally {
      releaseLocal();
      if (localTailMap.get(cleanKey) === chainedTail) {
        localTailMap.delete(cleanKey);
      }
    }
  }

  return { withLock };
}
