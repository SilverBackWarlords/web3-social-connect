// firestoreLock.js — Distributed hot-wallet lock using Firestore (ESM)
import crypto from 'crypto';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export function createLock(db) {
  return async function withWalletLock(resourceName, fn, opts = {}) {
    const ttlMs = opts.ttlMs || 60000;
    const acquireTimeoutMs = opts.acquireTimeoutMs || 30000;
    const safetyMarginMs = opts.safetyMarginMs ?? 5000; // refuse to sign if lock is about to expire
    const lockRef = db.collection('locks').doc(resourceName);
    const ownerId = crypto.randomUUID();
    const deadline = Date.now() + acquireTimeoutMs;

    // Returns the lock's expiry (ms) if acquired, otherwise null.
    const tryAcquire = () =>
      db.runTransaction(async (t) => {
        const doc = await t.get(lockRef);
        const now = Date.now();
        if (doc.exists && doc.data().expiresAt > now) return null; // held by someone else
        const expiresAt = now + ttlMs;
        t.set(lockRef, { ownerId, expiresAt, acquiredAt: now });
        return expiresAt;
      });

    // --- Phase 1: acquire. Only acquisition errors are retried here. ---
    let acquired = false;
    while (Date.now() < deadline) {
      try {
        acquired = (await tryAcquire()) !== null;
      } catch (err) {
        console.warn('[lock] acquire attempt failed:', err.message);
      }
      if (acquired) break;
      await sleep(250 + Math.random() * 500); // jittered poll
    }
    if (!acquired) {
      const timeoutErr = new Error('Lock timeout');
      timeoutErr.name = 'LockTimeoutError';
      throw timeoutErr;
    }

    // --- Phase 2: run fn exactly once. Its errors propagate; they are never retried. ---
    try {
      return await fn({
        assertOwner: async () => {
          const doc = await lockRef.get();
          const d = doc.exists ? doc.data() : null;
          if (!d || d.ownerId !== ownerId) throw new Error('Lock lost');
          if (d.expiresAt - Date.now() < safetyMarginMs) throw new Error('Lock about to expire');
        }
      });
    } finally {
      // Release atomically so we can never delete a lock another worker has since taken.
      await db
        .runTransaction(async (t) => {
          const doc = await t.get(lockRef);
          if (doc.exists && doc.data().ownerId === ownerId) t.delete(lockRef);
        })
        .catch(() => {});
    }
  };
}
