import express from 'express';
import cors from 'cors';
import path from 'path';
import { fileURLToPath } from 'url';
import 'dotenv/config';
import { storeRouter, storeWebhook } from './store.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());

// 1. Stripe webhook must use raw body before express.json()
app.post('/api/store/webhook', storeWebhook);

// 2. JSON parser
app.use(express.json());

// 3. Mount store router under /api/store
app.use('/api/store', storeRouter);

// 4. Health check
app.get('/api/health', (_req, res) => res.json({ status: 'ok' }));

// Well-known ARD manifest for AI discoverability
app.get("/.well-known/ard.json", (_req, res) => {
  res.type("application/json").sendFile(path.join(__dirname, "../public/.well-known/ard.json"));
});

// 5. Serve frontend static files from dist/
app.use(express.static(path.join(__dirname, '../dist')));

// 6. Express 5 compatible SPA fallback catch-all
app.get('/{*splat}', (_req, res) => {
  res.sendFile(path.join(__dirname, '../dist/index.html'));
});

app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});
