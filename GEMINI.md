# Sovereign Web3 Command Center & Commerce Blueprint

Operational reference for the **web3-social-connect** ecosystem (**RCS DISTRIBUTION AND RETAIL, LLC** — Inkster / Detroit, MI).

---

## Agent Execution Context & Scaling Guardrails
- **Primary AI Engine**: Gemini Enterprise / Gemini CLI paired with local `socialHubMcp` (`stdio` transport) and subgraph MCP bridges.
- **Host Environment**: Debian Linux (`penguin` container, 18 GB disk ceiling — keep free space above 2.5 GB).
- **Execution & Hygiene Rules**:
  - **Active Rails Only**: Support **Google Pay**, **PayPal Business**, and **Base L2 on-chain rails** across active pipelines; keep deprecated processors and archival proxies out.
  - **Env-Driven Identifiers**: Store operational identifiers and payout addresses (`DUNS_NUMBER`, `PAYEE_WALLET`, API keys, signers, and GA4 measurement credentials) in `.env`, GitHub Secrets, and Render—never hardcode or print secret values.
  - **Lightweight Container Discipline**: Exclude `node_modules`, `.git`, and `.venv` from broad searches; use targeted `grep`, `find` prunes, and stream inspection.
  - **Performance & Asset Integrity**: Normalize `-400w` image bases (`cleanBase`) in `MerchandiseStore.jsx` to avoid duplicate `-400w-400w.webp` requests, keep non-critical widgets (`SalesBotWidget`, secondary views/modals) behind `React.lazy` + `<Suspense>`, and defer `/health` checks until after `window` `load`.
  - **Build & Deploy Integrity**: After `npm run build` or `pnpm run build`, verify `public/.well-known/farcaster.json`, `public/icon.png`, `public/splash.png`, and standalone HTML pages (`refund.html`, `privacy.html`, `terms.html`, `shipping.html`, `success.html`, `cancel.html`) are present before `firebase deploy --only hosting` or CI/CD runs.

---

## Operational Workflow & Safe Side Effects
- **Inspect Before Editing**: Check `git status`, relevant logs (`cron_farcaster.log`, `drafts/latest-blogger-post.html`), and env key presence before changing code.
- **Session Notes**: Record recurring fixes, cache/disk checks (`~/clean-cache.sh`), and deploy notes in `notes/daily-fixes.md`.
- **Confirm External Side Effects**: Treat live Blogger posts (`serverless-blog.mjs`), Farcaster casts (`daily_farcaster_cron.mjs`), and production deploys as side-effecting actions—confirm scope before firing live broadcasts during debugging.

---

## Infrastructure & Contracts
- **Frontend**: `https://web3-social-connect.web.app` (Firebase Hosting; automated via `.github/workflows/gemini-loop.yml` on Node 22).
- **Backend API**: `https://web3-social-connect.onrender.com` (Express daemon `server.mjs`; local port `3000` via PM2).
- **Farcaster Mini App**: `FID 3342325` (`Gemini DApp Companion` / `RCS Sovereign Store` on Base Mainnet), backed by `public/.well-known/farcaster.json` and the `fc:miniapp` meta tag in `index.html`.
- **Base Mainnet Contracts**:
  - `RCS SOVEREIGN CONNECT` ERC-20: `0x9815Bf34061bd68f77fcf6E624F389b52DD30e7A`
  - `USDC`: `0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913`

---

## Core Features & Automation Pipelines
- **Storefront & Checkout (`MerchandiseStore.jsx`)**: Supports **Google Pay**, **PayPal Business**, and **Base L2** rails with regional shipping tiers (`$5.00` US, `$8.50` Canada, `$12.99` International), fulfillment address validation, and public crawler access to merchandise without requiring wallet connection.
- **Gameplay & Identity Isolation (`App.jsx`, `PuzzleModal.jsx`)**: Midday Cipher Quest (`+50.00 Sovereign Gold`), node fleet simulator, and tap-to-earn scoped per user by `resolvedFid` or `resolvedWallet`.
- **Publishing & Telemetry**:
  - CI/CD loop (`.github/workflows/gemini-loop.yml` at `0 13 * * *` and manual dispatch) builds the app, deploys Firebase Hosting, publishes via `serverless-blog.mjs` (`gemini-3-flash-preview` to `geminidappcompanion.blogspot.com`), sends GA4 `blogger_post_published` events via `sendGaEvent.js`, and posts daily casts via `daily_farcaster_cron.mjs`.
  - Local/scheduled scripts (`generate-posts.mjs`, `~/clean-cache.sh` at 3:30 AM, weekly PM2 log rotation Sunday 4:00 AM) handle cadence and container hygiene.

---

## Corporate Treasury Waterfall (70 / 15 / 15)
All incoming fiat checkout and on-chain liquidation proceeds for **RCS DISTRIBUTION AND RETAIL, LLC** (`DUNS_NUMBER` and `PAYEE_WALLET` configured via environment variables) allocate across three buckets:
- **70% — Operations & Inventory**: Fulfillment, wholesale stock, Render/Firebase hosting, API credits, and technical scaling.
- **15% — Facility & Quarters Reserve**: Physical workspace/quarters overhead, utilities, and baseline local obligations.
- **15% — Sovereign Asset Reserve**: Long-term physical gold accumulation, real estate equity, and treasury backing.

---

## Verified Milestones & Active Priorities
- **[DONE]** Standardized store checkout on **Google Pay**, **PayPal Business**, and **Base L2** rails, and enforced `resolvedFid` / `resolvedWallet` quest scoping.
- **[DONE]** Configured `fc:miniapp` metadata, `icon.png` / `splash.png`, `public/.well-known/farcaster.json`, Node 22 CI/CD workflow, Neynar Farcaster casts, and GA4 `blogger_post_published` tracking.
- **[DONE]** Achieved 100/100/100/100 Desktop PageSpeed scores by removing the unused Render `preconnect`, deferring `/health`, lazy-loading `SalesBotWidget`, and fixing `-400w` image paths.
- **[ACTIVE]** Finalize `accountAssociation.signature` in `public/.well-known/farcaster.json`, expand catalog SKUs and fulfillment webhooks, and grow Base L2 reward utility.
