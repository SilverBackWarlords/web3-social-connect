// firestoreLock.js — distributed lease lock for Firestore (ESM)
import crypto from 'node:crypto';

export class LockTimeoutError extends Error {
  constructor(key) { super(`Could not acquire lock "${key}" before the acquire timeout`); this.name = 'LockTimeoutError'; }
}
export class LockLostError extends Error {
  constructor(key) { super(`Lease for lock "${key}" was lost or is about to expire`); this.name = 'LockLostError'; }
}

const KEY_RE = /^[A-Za-z0-9_-]{1,100}$/;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export function createLock(db, { collection = 'distributed_locks', now = Date.now, log = console } = {}) {
  async function tryAcquire(ref, owner, ttlMs) {
    return db.runTransaction(async (t) => {
      const snap = await t.get(ref);
      const t0 = now();
      if (snap.exists && snap.data().expiresAt > t0) return false; 
      t.set(ref, { ownerToken: owner, acquiredAt: t0, expiresAt: t0 + ttlMs, pid: process.pid });
      return true;
    });
  }

  async function renewLease(ref, owner, ttlMs) {
    return db.runTransaction(async (t) => {
      const snap = await t.get(ref);
      if (!snap.exists || snap.data().ownerToken !== owner) return false; 
      t.update(ref, { expiresAt: now() + ttlMs });
      return true;
    });
  }

  async function release(ref, owner) {
    await db.runTransaction(async (t) => {
      const snap = await t.get(ref);
      if (snap.exists && snap.data().ownerToken === owner) t.delete(ref);
    });
  }

  return async function withLock(key, taskFn, opts = {}) {
    if (!KEY_RE.test(key)) throw new Error('Invalid lock key');
    const { ttlMs = 45000, acquireTimeoutMs = 30000, backoffMs = 200, renew = true, minRemainingMs = 5000 } = opts;
    const ref = db.collection(collection).doc(key);
    const owner = crypto.randomUUID();

    const deadline = now() + acquireTimeoutMs;
    let attempt = 0;
    for (;;) {
      let got = false;
      try {
        got = await tryAcquire(ref, owner, ttlMs);
      } catch (err) {
        log.warn?.(`[lock] acquire error for "${key}": ${err.message}`);
      }
      if (got) break;
      if (now() >= deadline) throw new LockTimeoutError(key);
      await sleep(Math.min(backoffMs * 1.4 ** attempt++, 2000) + Math.random() * 100);
    }

    let lost = false;
    let timer = null;
    if (renew) {
      timer = setInterval(async () => {
        try {
          if (!(await renewLease(ref, owner, ttlMs))) lost = true;
        } catch (err) {
          log.warn?.(`[lock] renew error for "${key}": ${err.message}`);
        }
      }, Math.max(50, Math.floor(ttlMs / 3)));
      timer.unref?.();
    }

    const assertOwner = async () => {
      if (lost) throw new LockLostError(key);
      const snap = await ref.get();
      const d = snap.exists ? snap.data() : null;
      if (!d || d.ownerToken !== owner || d.expiresAt - now() < Math.min(minRemainingMs, ttlMs / 2)) {
        lost = true;
        throw new LockLostError(key);
      }
    };

    try {
      return await taskFn({ assertOwner, ownerToken: owner });
    } finally {
      if (timer) clearInterval(timer);
      await release(ref, owner).catch((err) => log.error?.(`[lock] release failed for "${key}": ${err.message}`));
    }
  };
}
