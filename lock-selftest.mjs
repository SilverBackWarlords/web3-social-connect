import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { createLock, LockLostError, LockTimeoutError } from './firestoreLock.js';

// ---- minimal in-memory Firestore stand-in with serialized transactions ----
function fakeDb() {
  const store = new Map(); let chain = Promise.resolve();
  const snap = (k) => ({ exists: store.has(k), data: () => (store.has(k) ? { ...store.get(k) } : undefined) });
  const ref = (c, id) => ({ _k: `${c}/${id}`, get: async () => snap(`${c}/${id}`) });
  return {
    store,
    collection: (c) => ({ doc: (id) => ref(c, id) }),
    runTransaction(fn) {
      const run = chain.then(async () => {
        const writes = [];
        const t = { get: async (r) => snap(r._k), set: (r, d) => writes.push(['set', r._k, d]), update: (r, d) => writes.push(['upd', r._k, d]), delete: (r) => writes.push(['del', r._k]) };
        const out = await fn(t);
        for (const [op, k, d] of writes) { if (op === 'set') store.set(k, { ...d }); else if (op === 'upd') store.set(k, { ...store.get(k), ...d }); else store.delete(k); }
        return out;
      });
      chain = run.catch(() => {});
      return run;
    }
  };
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const quiet = { warn() {}, error() {} };

// 1. Mutual exclusion: 4 workers x 50 acquisitions
{
  const db = fakeDb(); const withLock = createLock(db, { log: quiet });
  const spans = [];
  const worker = async (id) => { for (let i = 0; i < 50; i++) await withLock('hot-wallet', async () => { const s = Date.now(); await sleep(1 + Math.random() * 3); spans.push([s, Date.now(), id]); }, { ttlMs: 2000, acquireTimeoutMs: 60000, backoffMs: 5 }); };
  await Promise.all([0, 1, 2, 3].map(worker));
  assert.equal(spans.length, 200);
  spans.sort((a, b) => a[0] - b[0]);
  for (let i = 1; i < spans.length; i++) assert.ok(spans[i][0] >= spans[i - 1][1], `overlap at ${i}`);
  assert.equal(db.store.size, 0, 'lock doc should be released');
  console.log('1 PASS  200 acquisitions, 0 overlapping holds');
}

// 2. Task that throws runs exactly once and the error propagates
{
  const db = fakeDb(); const withLock = createLock(db, { log: quiet }); let runs = 0;
  await assert.rejects(() => withLock('k', async () => { runs++; throw new Error('boom'); }, { backoffMs: 5 }), /boom/);
  assert.equal(runs, 1); assert.equal(db.store.size, 0);
  console.log('2 PASS  throwing task ran once, lock released');
}

// 3. Renewal keeps exclusivity past the TTL
{
  const db = fakeDb(); const withLock = createLock(db, { log: quiet }); let inside = 0, maxInside = 0;
  const hold = () => withLock('k', async () => { inside++; maxInside = Math.max(maxInside, inside); await sleep(900); inside--; }, { ttlMs: 300, acquireTimeoutMs: 10000, backoffMs: 20, minRemainingMs: 50 });
  await Promise.all([hold(), hold()]);
  assert.equal(maxInside, 1);
  console.log('3 PASS  holder kept lease 3x past TTL via renewal; no overlap');
}

// 4. Without renewal, lease expires; second worker enters; first fails assertOwner (no send)
{
  const db = fakeDb(); const withLock = createLock(db, { log: quiet }); let firstSent = false, secondEntered = false;
  const first = withLock('k', async ({ assertOwner }) => { await sleep(700); await assertOwner(); firstSent = true; }, { ttlMs: 300, renew: false, minRemainingMs: 50 });
  await sleep(50);
  const second = withLock('k', async () => { secondEntered = true; await sleep(10); }, { ttlMs: 2000, acquireTimeoutMs: 5000, backoffMs: 20 });
  await assert.rejects(() => first, LockLostError);
  await second;
  assert.equal(firstSent, false); assert.equal(secondEntered, true);
  console.log('4 PASS  expired holder blocked by assertOwner before its irreversible step');
}

// 5. Crash without release: lease expires, next worker proceeds
{
  const db = fakeDb(); const withLock = createLock(db, { log: quiet });
  db.store.set('distributed_locks/k', { ownerToken: 'dead-worker', expiresAt: Date.now() + 300 });
  const t0 = Date.now(); await withLock('k', async () => {}, { ttlMs: 1000, acquireTimeoutMs: 5000, backoffMs: 20 });
  const waited = Date.now() - t0; assert.ok(waited >= 250 && waited < 2000, `waited ${waited}`);
  console.log(`5 PASS  recovered from crashed holder after ~${waited}ms`);
}

// 6. Acquire timeout
{
  const db = fakeDb(); const withLock = createLock(db, { log: quiet });
  db.store.set('distributed_locks/k', { ownerToken: 'other', expiresAt: Date.now() + 60000 });
  await assert.rejects(() => withLock('k', async () => {}, { acquireTimeoutMs: 200, backoffMs: 20 }), LockTimeoutError);
  console.log('6 PASS  LockTimeoutError when lease stays held');
}
console.log('ALL_SELFTESTS_PASSED');
