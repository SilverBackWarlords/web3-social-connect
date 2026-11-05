import express from 'express';
import cors from 'cors';
import 'dotenv/config';
import { storeRouter, storeWebhook } from './store.js';

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());

// 1. Stripe raw webhook MUST be mounted BEFORE express.json()
app.post('/api/store/webhook', storeWebhook);

// 2. JSON Body parser
app.use(express.json());

// 3. Store API routes
app.use('/api/store', storeRouter);

// 4. Health check endpoint
app.get('/api/health', (_req, res) => res.json({ status: 'ok' }));

// 5. Start Server
app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});
