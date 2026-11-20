# 🔱 Sovereign Web3 Command Center & Commerce Blueprint

This authoritative document tracks the verified application state, infrastructure configurations, Google Merchant Center (GMC) compliance architectures, agentic scaling guardrails, and treasury protocols of the **web3-social-connect** ecosystem (**RCS DISTRIBUTION AND RETAIL, LLC** — Inkster, MI).

---

## 🤖 Agent Execution Context & Scaling Guardrails
- **Primary AI Engine**: Gemini Enterprise Integration (`gemini-3-flash-preview`).
- **Container / Host Environment**: Debian Linux (`penguin` container, 18GB disk ceiling — keep free space > 2.5GB).
- **Zero-Bloat Scaling & Execution Rules**:
  - **Deprecations Enforced**: **Stripe** and the **NARA API** are permanently removed from both backend (`server.mjs`) and frontend (`src/`). Never generate, import, or re-add Stripe SDKs/webhooks or NARA archival endpoints.
  - **Active Checkout Rails Only**: All e-commerce checkout and settlement logic must route exclusively through **Google Pay**, **PayPal Business**, and **Base L2 on-chain rails**.
  - **Lightweight Container Discipline**: Offload heavy data indexing and subgraph queries to MCP bridges (`mcp-subgraph-server`). Use targeted `grep` and stream-based inspection rather than scanning `node_modules` or `.cache`.
  - **Build & Deploy Integrity**: After running `npm run build`, always ensure `public/.well-known/farcaster.json`, `public/icon.png`, `public/splash.png`, and standalone policy HTML files (`refund.html`, `privacy.html`, `terms.html`, `shipping.html`, `success.html`, `cancel.html`) are synced into `dist/` before running `firebase deploy --only hosting`.

---

## 📡 Active Deployment Matrix & Infrastructure
- **Frontend Production URL**: `https://web3-social-connect.web.app` (Firebase Hosting / CDN Tier)
- **Backend API Endpoint**: `https://web3-social-connect.onrender.com` (Express daemon `server.mjs` / local port `3000` via PM2)
- **Farcaster Mini App Registration**: `FID 3342325` (`Gemini DApp Companion` / `RCS Sovereign Store` on Base Mainnet)
- **Manifest & Embed Standards**:
  - `public/.well-known/farcaster.json` (`miniapp` block + verified `accountAssociation` domain signature for `web3-social-connect.web.app`)
  - `index.html` (`fc:miniapp` JSON meta tag with structured `button` object and `launch_miniapp` action)
- **Solidity Smart Contract Address**: `0x9815Bf34061bd68f77fcf6E624F389b52DD30e7A` (`RCS SOVEREIGN CONNECT` on Base Mainnet)
- **Operational Signer Hot Wallet**: `0x95685cc5134F04b4C7eF7372E85D52416b89e5dC` (Gas-buffered operational account)

---

## 🛠️ Integrated App Features & Scaling Engines

1. **🛍️ Direct-to-Consumer Storefront & Google Pay / PayPal Checkout (`MerchandiseStore.jsx`)**:
   - Instant, frictionless checkout supporting **Google Pay** and **PayPal Business** with regional shipping tiers (US `$5.00`, Canada `$8.50`, International `$12.99`) and mandatory fulfillment address validation.
   - **Google Merchant Center (GMC) Compliance Architecture**: Strict isolation of Web3 wallet/minting components from public crawler access. Standard merchandise and apparel storefronts remain 100% accessible to anonymous visitors and crawlers without requiring wallet connections.

2. **🧩 Identity-Bound Gameplay, Midday Cipher Quest & Gold Points Engine**:
   - Interactive daily **Midday Cipher Quest** (`+50.00 Sovereign Gold` reward), node fleet simulator, and tap-to-earn participation.
   - **Anti-Collision Identity Resolution**: Daily quest claims and persistent balances are strictly scoped per user via Farcaster `fid` (`resolvedFid`) or connected Wagmi wallet address (`resolvedWallet`) to prevent duplicate or global claim collisions.

3. **🤖 Automated Marketing & Publishing Pipelines (`generate-posts.mjs` & `bloggerPublisher.js`)**:
   - Automated 3x daily Farcaster broadcasts via Neynar API (`FARCASTER_NEYNAR_API_KEY`, `NEYNAR_SIGNER_UUID`) and real-time Blogger feed syncs (`geminidappcompanion.blogspot.com`).
   - Scheduled cron routines: Morning Thesis (8:00 AM), Midday Cipher/Puzzle (1:00 PM), Evening Store Drop (7:00 PM), daily cache/build cleanup (`~/clean-cache.sh` at 3:30 AM), and weekly PM2 log rotation (Sun 4:00 AM).

---

## ⚖️ Corporate Financial Architecture & Treasury Waterfall
- **Corporate Entity**: RCS DISTRIBUTION AND RETAIL, LLC (100% Beneficiary Verified — Inkster / Detroit, MI).
- **Corporate D-U-N-S Key**: `064164611`
- **Active Merchant & Fiat Gateways**:
  - **Google Pay**: Primary express digital wallet checkout for web and mobile shoppers.
  - **PayPal Business Gateway**: `RCS Distribution PayPal` (Direct fiat checkout, invoicing, and merchant settlement).
  - **Base L2 On-Chain Settlement**: `x402` HTTP micropayments and ERC-20 ecosystem utility (`RCS SOVEREIGN CONNECT`).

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
- **[COMPLETED]** Decommissioned **Stripe** payment routes and removed **NARA API** endpoints from backend and frontend; standardized store checkout on **Google Pay** and **PayPal Business**.
- **[COMPLETED]** Enforced per-user daily quest claims using `resolvedFid` / `resolvedWallet` in `App.jsx` and `PuzzleModal.jsx`.
- **[COMPLETED]** Configured `fc:miniapp` structured `button` metadata in `index.html`, local `icon.png` / `splash.png` assets, and `public/.well-known/farcaster.json` manifest.
- **[COMPLETED]** Secured Neynar Farcaster API keys in `.env` and configured automated cron publishing and cache-pruning pipelines.
- **[ACTIVE NEXT]** Finalize `accountAssociation.signature` in `public/.well-known/farcaster.json` and scale catalog SKUs, automated order fulfillment webhooks, and Base L2 reward utility.
