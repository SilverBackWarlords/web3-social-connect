import rateLimit from 'express-rate-limit';

// Routes that have their own dedicated limiter in server.mjs. Without this skip, the global
// 100-requests-per-15-minutes budget would also apply to them and starve normal use
// (e.g. a client invoice page polling every 20s, or a player tapping once a second).
const HAS_OWN_LIMITER = ['/api/invoices/public/', '/api/tap'];
const hasOwnLimiter = (req) => HAS_OWN_LIMITER.some((p) => req.originalUrl.startsWith(p));

// Global API Rate Limiter: Allows 100 requests per 15 minutes per IP
export const globalLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15-minute window
  max: 100, // Limit each IP to 100 requests per windowMs
  standardHeaders: true, // Return rate limit info in `RateLimit-*` headers
  legacyHeaders: false, // Disable `X-RateLimit-*` headers
  skip: hasOwnLimiter,
  message: {
    status: 429,
    error: 'Too many requests from this IP, please try again after 15 minutes.'
  }
});

// Strict Limiter for Sensitive Operations (Webhooks, Auth, Web3 RPCs)
export const strictLimiter = rateLimit({
  windowMs: 1 * 60 * 1000, // 1-minute window
  max: 10, // Limit each IP to 10 requests per minute
  standardHeaders: true, // Return rate limit info in `RateLimit-*` headers
  legacyHeaders: false, // Disable `X-RateLimit-*` headers
  message: {
    status: 429,
    error: 'Rate limit exceeded for sensitive operations. Please wait a moment.'
  }
});
