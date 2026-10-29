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
    const col = db.collection('farcaster_tokens');
    if (Array.isArray(fids) && fids.length) {
      const clean = [...new Set(fids.map(Number).filter((n) => Number.isInteger(n) && n > 0))].slice(0, maxRecipients);
      const snaps = await db.getAll(...clean.map((fid) => col.doc(String(fid))));
      return { docs: snaps.filter((s) => s.exists), nextCursor: null };
    }
    if (all === true) {
      let q = col.orderBy('__name__').limit(maxRecipients);
      if (typeof cursor === 'string' && /^\d{1,12}$/.test(cursor)) q = q.startAfter(cursor);
      const snap = await q.get();
      const docs = snap.docs;
      return { docs, nextCursor: docs.length === maxRecipients ? docs[docs.length - 1].id : null };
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
    return { successful: arr(j.successfulTokens), invalid: arr(j.invalidTokens), rateLimited: arr(j.rateLimitedTokens) };
  }

  async function notify({ fids, all, cursor, title, body, path, notificationId }) {
    const problem = validate({ title, body, path, notificationId });
    if (problem) throw Object.assign(new Error(problem), { status: 400, expose: true });
    const db = getDb();
    if (!db) throw Object.assign(new Error('Storage unavailable'), { status: 503, expose: true });

    const targetUrl = `${appOrigin.origin}${path}`; // same domain as the Mini App, built server-side
    const { docs, nextCursor } = await loadRecipients({ fids, all, cursor });

    const result = { requested: docs.length, sent: 0, invalidRemoved: 0, rateLimited: 0, skipped: 0, failedBatches: 0, nextCursor };

    // Group by delivery URL; remember which doc owns which token.
    const groups = new Map();
    for (const d of docs) {
      const data = d.data();
      if (!data?.token || !deliveryUrlOk(data.url)) { result.skipped++; continue; }
      if (!groups.has(data.url)) groups.set(data.url, []);
      groups.get(data.url).push({ id: d.id, token: data.token });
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
              await db.collection('farcaster_tokens').doc(e.id).delete().catch(() => {});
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
