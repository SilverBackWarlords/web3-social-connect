# 🔱 Sovereign Web3 Command Center & Commerce Blueprint

This authoritative document tracks the verified application state, infrastructure configurations, Google Merchant Center (GMC) compliance architectures, agentic scaling guardrails, daily operational workflows, and treasury protocols of the **web3-social-connect** ecosystem (**RCS DISTRIBUTION AND RETAIL, LLC** — Inkster / Detroit, MI).

---

## 🤖 Agent Execution Context & Scaling Guardrails
- **Primary AI Engine**: Gemini Enterprise Integration (`gemini-3-flash-preview`), paired with Gemini CLI and local `socialHubMcp` (`stdio` transport).
- **Container / Host Environment**: Debian Linux (`penguin` container, 18GB disk ceiling — keep free space greater than 2.5GB).
- **Zero-Bloat Scaling & Execution Rules**:
  - **Clean Stack Enforced**: Only use active checkout rails (**Google Pay**, **PayPal Business**, and **Base L2 on-chain rails**) and active pipelines. Never re-introduce deprecated payment processors or archival proxies.
  - **Env-Driven Configuration**: Keep operational addresses and identifiers (such as `PAYEE_WALLET` and `DUNS_NUMBER`) in `.env` and Render environment variables rather than hardcoding sensitive or account-specific values in source files.
  - **Lightweight Container Discipline**: Offload heavy data indexing, diagnostics, and status checks to MCP tools (`socialHubMcp` and subgraph bridges). Use targeted `grep` and stream-based inspection rather than scanning `node_modules` or `.cache`.
  - **Build & Deploy Integrity**: After running `pnpm run build` (or `npm run build`), always ensure `public/.well-known/farcaster.json`, `public/icon.png`, `public/splash.png`, and standalone policy HTML files (`refund.html`, `privacy.html`, `terms.html`, `shipping.html`, `success.html`, `cancel.html`) are synced into `dist/` before deploying to Firebase Hosting (`firebase deploy --only hosting` or `.github/workflows/gemini-loop.yml`).
  - **Secret & Key Hygiene**: Never store recovery seed phrases or raw private keys in `.env`, GitHub Secrets, Render, or MCP environment blocks. Use delegated Neynar signers (`NEYNAR_API_KEY` + `FARCASTER_SIGNER_UUID`), service accounts, OAuth tokens, and GA4 measurement credentials (`GA4_MEASUREMENT_ID`, `GOOGLE_MEASUREMENT_API_KEY`, `GA4_PROPERTY_ID`).

---

## 🧩 MCP & Daily Operational Execution Protocol
When working in Gemini CLI with `socialHubMcp` connected:
- **Diagnose Before Patching**: Inspect repo status, recent logs (`cron_farcaster.log`, `drafts/latest-blogger-post.html`), and environment presence (without ever printing secret values) before editing files.
- **Daily Life Fixes & Scaling Log**: Maintain concise operational notes in `notes/daily-fixes.md` to track recurring fixes, container disk/cache checks, GA4/Blogger/Farcaster health, and scaling steps across sessions.
- **Safe External Broadcasts & Deploys**: Treat live Blogger posts (`serverless-blog.mjs`), Farcaster casts (`daily_farcaster_cron.mjs`), and production deployments as side-effecting actions—verify inputs and confirm intent before firing live external broadcasts during debugging.

---

## 📡 Active Deployment Matrix & Infrastructure
- **Frontend Production URL**: `https://web3-social-connect.web.app` (Firebase Hosting / CDN Tier; automated via `.github/workflows/gemini-loop.yml` using `actions/checkout@v5`, `pnpm/action-setup@v6`, and `actions/setup-node@v5` on Node 22)
- **Backend API Endpoint**: `https://web3-social-connect.onrender.com` (Express daemon `server.mjs` / local port `3000` via PM2)
- **Farcaster Mini App Registration**: `FID 3342325` (`Gemini DApp Companion` / `RCS Sovereign Store` on Base Mainnet)
- **Manifest & Embed Standards**:
  - `public/.well-known/farcaster.json` (`miniapp` block + verified `accountAssociation` domain signature for `web3-social-connect.web.app`)
  - `index.html` (`fc:miniapp` JSON meta tag with structured `button` object and `launch_miniapp` action)
- **Solidity Smart Contract Address**: `0x9815Bf34061bd68f77fcf6E624F389b52DD30e7A` (`RCS SOVEREIGN CONNECT` on Base Mainnet)
- **Base Mainnet USDC Contract**: `0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913` (EIP-712 / EIP-3009 `TransferWithAuthorization` supported)

---

## 🛠️ Integrated App Features & Scaling Engines

1. **🛍️ Direct-to-Consumer Storefront & Google Pay / PayPal Checkout (`MerchandiseStore.jsx`)**:
   - Instant, frictionless checkout supporting **Google Pay** and **PayPal Business** with regional shipping tiers (US `$5.00`, Canada `$8.50`, International `$12.99`) and mandatory fulfillment address validation.
   - **Google Merchant Center (GMC) Compliance Architecture**: Strict isolation of Web3 wallet/minting components from public crawler access. Standard merchandise and apparel storefronts remain 100% accessible to anonymous visitors and crawlers without requiring wallet connections.

2. **🧩 Identity-Bound Gameplay, Midday Cipher Quest & Gold Points Engine**:
   - Interactive daily **Midday Cipher Quest** (`+50.00 Sovereign Gold` reward), node fleet simulator, and tap-to-earn participation.
   - **Anti-Collision Identity Resolution**: Daily quest claims and persistent balances are strictly scoped per user via Farcaster `fid` (`resolvedFid`) or connected Wagmi wallet address (`resolvedWallet`) to prevent duplicate or global claim collisions.

3. **🤖 Automated Marketing, Telemetry & Publishing Pipelines (`serverless-blog.mjs`, `bloggerPublisher.js`, `sendGaEvent.js`, `daily_farcaster_cron.mjs`, `generate-posts.mjs`)**:
   - Automated daily and scheduled broadcasts:
     - **CI/CD Loop (`.github/workflows/gemini-loop.yml`)**: Runs daily at `0 13 * * *` and on `workflow_dispatch` to build with `pnpm`, deploy to Firebase Hosting, publish AI dispatches via `serverless-blog.mjs` (`gemini-3-flash-preview` to `geminidappcompanion.blogspot.com`), emit GA4 `blogger_post_published` events via `sendGaEvent.js`, and publish daily Farcaster casts via `daily_farcaster_cron.mjs` (Neynar SDK).
     - **Local / Scheduled Routines (`generate-posts.mjs` & cron)**: Morning Thesis (8:00 AM), Midday Cipher/Puzzle (1:00 PM), Evening Store Drop (7:00 PM), daily cache/build cleanup (`~/clean-cache.sh` at 3:30 AM), and weekly PM2 log rotation (Sun 4:00 AM).

---

## ⚖️ Corporate Financial Architecture & Treasury Waterfall
- **Corporate Entity**: `RCS DISTRIBUTION AND RETAIL, LLC` (Inkster / Detroit, MI).
- **D-U-N-S Identifier**: Configured in `.env` and Render via `DUNS_NUMBER` (`064164611`).
- **Payee & Settlement Wallet**: Configured in `.env` and Render via `PAYEE_WALLET`.
- **Active Merchant & Fiat Gateways**:
  - **Google Pay**: Primary express digital wallet checkout for web and mobile shoppers.
  - **PayPal Business Gateway**: `RCS Distribution PayPal` (Direct fiat checkout, invoicing, and merchant settlement).
  - **Base L2 On-Chain Settlement**: `x402` HTTP micropayments and ERC-20 ecosystem utility (`RCS SOVEREIGN CONNECT` at `0x9815Bf34061bd68f77fcf6E624F389b52DD30e7A`).

### 💰 Corporate Revenue Allocation (70 / 15 / 15 Split)
All incoming fiat sales (**Google Pay** / **PayPal Business**) and on-chain liquidations are programmatically partitioned:

1. **70% — Operational Spend & Commercial Inventory**:
   - E-commerce fulfillment, wholesale inventory pipelines, cloud/node hosting (Render/Firebase), API credits, and technical scaling.
2. **15% — Business & Living Quarters Allocation**:
   - Dedicated treasury reserve allocated for physical facility lease, operational studio/living quarters overhead, utilities, and baseline municipal expenses.
3. **15% — Sovereign Real Estate & Asset Reserve**:
   - Capital preservation pool dedicated to long-term physical gold accumulation, real estate equity, and sovereign treasury backing.

---

## 👑 VERIFIED MILESTONES & ACTIVE ROADMAP
- **[COMPLETED]** Standardized store checkout on **Google Pay**, **PayPal Business**, and **Base L2 on-chain rails**.
- **[COMPLETED]** Enforced per-user daily quest claims using `resolvedFid` / `resolvedWallet` in `App.jsx` and `PuzzleModal.jsx`.
- **[COMPLETED]** Configured `fc:miniapp` structured `button` metadata in `index.html`, local `icon.png` / `splash.png` assets, and `public/.well-known/farcaster.json` manifest.
- **[COMPLETED]** Migrated `.github/workflows/gemini-loop.yml` to `@v5`/`@v6` actions on Node 22, wired `daily_farcaster_cron.mjs` via Neynar delegated signer, and verified `blogger_post_published` GA4 Measurement Protocol events using `GA4_MEASUREMENT_ID` and `GOOGLE_MEASUREMENT_API_KEY`.
- **[ACTIVE NEXT]** Add `DUNS_NUMBER` to `.env` and Render, finalize `accountAssociation.signature` in `public/.well-known/farcaster.json`, and scale catalog SKUs, automated order fulfillment webhooks, and Base L2 reward utility.
