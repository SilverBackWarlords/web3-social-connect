// notifications.js — Farcaster Mini App notification sender (ESM)
//
// Mount in server.js, AFTER `app.use(farcasterBridgeRouter);`:
//   import { createNotificationsRouter } from './notifications.js';
//   app.use('/api/notify', createNotificationsRouter({ getDb: () => db, requireApiKey, frontendUrl: FRONTEND_URL }));
//
// Call (server-to-server, needs Authorization: Bearer <MCP_API_KEY>):
//   POST /api/notify
//   { "fids": [123, 456],            // or "all": true (optionally with "cursor")
//     "title": "Mint settled",       // max 32 chars
//     "body": "Your pass is ready",  // max 128 chars
//     "path": "/?tab=wallet",        // must start with "/", built onto your own domain
//     "notificationId": "mint-0xabc" // stable per logical alert; retries within 24h are de-duplicated by the host
//   }
//
// Env (optional): NOTIFY_ALLOWED_HOSTS (comma list, default api.farcaster.xyz), NOTIFY_MAX_RECIPIENTS (default 500)

import express from 'express';
import rateLimit from 'express-rate-limit';

const TITLE_MAX = 32;
const BODY_MAX = 128;
const ID_MAX = 128;
const BATCH_SIZE = 100; // host limit: max 100 tokens per request
const ID_RE = /^[\w:.-]{1,128}$/;
const PATH_RE = /^\/(?!\/)[\w\-./?=&%#:@+~]{0,200}$/;
const PRIMARY_COLLECTION = 'farcaster_tokens';
const FALLBACK_COLLECTION = 'farcaster_notifications';

const arr = (v) => (Array.isArray(v) ? v.filter((x) => typeof x === 'string') : []);

export function createNotifier({
  getDb,
  frontendUrl,
  allowedHosts = (process.env.NOTIFY_ALLOWED_HOSTS || 'api.farcaster.xyz').split(','),
  maxRecipients = Number(process.env.NOTIFY_MAX_RECIPIENTS || 500),
  fetchImpl = fetch
}) {
  const hosts = new Set(allowedHosts.map((h) => h.trim().toLowerCase()).filter(Boolean));
  const appOrigin = new URL(frontendUrl);

  // Only ever POST to https delivery URLs on an allowlisted host (prevents SSRF from stored data).
  function deliveryUrlOk(raw) {
    try {
      const u = new URL(raw);
      return u.protocol === 'https:' && hosts.has(u.hostname.toLowerCase());
    } catch {
      return false;
    }
  }

  function validate({ title, body, path, notificationId }) {
    if (typeof title !== 'string' || !title.trim() || title.length > TITLE_MAX) return `title must be 1-${TITLE_MAX} chars`;
    if (typeof body !== 'string' || !body.trim() || body.length > BODY_MAX) return `body must be 1-${BODY_MAX} chars`;
    if (typeof notificationId !== 'string' || !ID_RE.test(notificationId) || notificationId.length > ID_MAX) {
      return 'notificationId must be a stable id (letters, digits, _ : . -), max 128 chars';
    }
    if (typeof path !== 'string' || !PATH_RE.test(path)) return 'path must start with a single "/"';
    return null;
  }

  async function loadRecipients({ fids, all, cursor }) {
    const db = getDb();
    const primaryCol = db.collection(PRIMARY_COLLECTION);
    const fallbackCol = db.collection(FALLBACK_COLLECTION);

    if (Array.isArray(fids) && fids.length) {
      const clean = [...new Set(fids.map(Number).filter((n) => Number.isInteger(n) && n > 0))].slice(0, maxRecipients);
      const primarySnaps = await db.getAll(...clean.map((fid) => primaryCol.doc(String(fid))));
      const docs = [];
      const missing = [];

      primarySnaps.forEach((snap, idx) => {
        if (snap.exists) {
          docs.push({ doc: snap, collection: PRIMARY_COLLECTION });
        } else {
          missing.push(clean[idx]);
        }
      });

      if (missing.length) {
        const fallbackSnaps = await db.getAll(...missing.map((fid) => fallbackCol.doc(String(fid))));
        fallbackSnaps.forEach((snap) => {
          if (snap.exists) docs.push({ doc: snap, collection: FALLBACK_COLLECTION });
        });
      }

      return { docs, nextCursor: null };
    }

    if (all === true) {
      let q = primaryCol.orderBy('__name__').limit(maxRecipients);
      if (typeof cursor === 'string' && /^\d{1,12}$/.test(cursor)) q = q.startAfter(cursor);
      const primarySnap = await q.get();
      if (!primarySnap.empty) {
        const docs = primarySnap.docs.map((doc) => ({ doc, collection: PRIMARY_COLLECTION }));
        return { docs, nextCursor: docs.length === maxRecipients ? docs[docs.length - 1].doc.id : null };
      }

      let fq = fallbackCol.orderBy('__name__').limit(maxRecipients);
      if (typeof cursor === 'string' && /^\d{1,12}$/.test(cursor)) fq = fq.startAfter(cursor);
      const fallbackSnap = await fq.get();
      const docs = fallbackSnap.docs.map((doc) => ({ doc, collection: FALLBACK_COLLECTION }));
      return { docs, nextCursor: docs.length === maxRecipients ? docs[docs.length - 1].doc.id : null };
    }

    return { docs: [], nextCursor: null };
  }

  async function postBatch(url, payload) {
    const res = await fetchImpl(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(10000)
    });
    if (!res.ok) throw new Error(`host responded ${res.status}`);
    const j = await res.json();
    const data = j?.result && typeof j.result === "object" ? j.result : j;
    return { successful: arr(data.successfulTokens), invalid: arr(data.invalidTokens), rateLimited: arr(data.rateLimitedTokens) };
  }

  async function notify({ fids, all, cursor, title, body, path, notificationId }) {
    const problem = validate({ title, body, path, notificationId });
    if (problem) throw Object.assign(new Error(problem), { status: 400, expose: true });
    const db = getDb();
    if (!db) throw Object.assign(new Error('Storage unavailable'), { status: 503, expose: true });

    const targetUrl = `${appOrigin.origin}${path}`; // same domain as the Mini App, built server-side
    const { docs, nextCursor } = await loadRecipients({ fids, all, cursor });

    const result = { requested: docs.length, sent: 0, invalidRemoved: 0, rateLimited: 0, skipped: 0, failedBatches: 0, nextCursor };

    // Group by delivery URL; remember which doc/collection owns which token.
    const groups = new Map();
    for (const item of docs) {
      const d = item.doc;
      const data = d.data();
      if (!data?.token || !deliveryUrlOk(data.url)) { result.skipped++; continue; }
      if (!groups.has(data.url)) groups.set(data.url, []);
      groups.get(data.url).push({ id: d.id, collection: item.collection, token: data.token });
    }

    for (const [url, entries] of groups) {
      for (let i = 0; i < entries.length; i += BATCH_SIZE) {
        const chunk = entries.slice(i, i + BATCH_SIZE);
        try {
          const out = await postBatch(url, { notificationId, title, body, targetUrl, tokens: chunk.map((e) => e.token) });
          result.sent += out.successful.length;
          result.rateLimited += out.rateLimited.length;
          const bad = new Set(out.invalid);
          for (const e of chunk) {
            if (bad.has(e.token)) {
              await db.collection(e.collection).doc(e.id).delete().catch(() => {});
              result.invalidRemoved++;
            }
          }
        } catch (err) {
          result.failedBatches++;
          console.error('[notify] batch failed:', err.message); // never log tokens
        }
      }
    }
    return result;
  }

  return { notify };
}

export function createNotificationsRouter({ getDb, requireApiKey, frontendUrl }) {
  const router = express.Router();
  const notifier = createNotifier({ getDb, frontendUrl });
  const limiter = rateLimit({ windowMs: 60 * 1000, max: 10, standardHeaders: true, legacyHeaders: false });

  router.post('/', limiter, requireApiKey, express.json({ limit: '20kb' }), async (req, res) => {
    try {
      const out = await notifier.notify(req.body || {});
      return res.json({ success: true, ...out });
    } catch (err) {
      if (err.expose) return res.status(err.status || 400).json({ success: false, error: err.message });
      console.error('[notify] error:', err.message);
      return res.status(500).json({ success: false, error: 'Notification failed' });
    }
  });

  return router;
}
