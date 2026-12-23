# Sovereign Web3 Command Center & Commerce Blueprint

Operational reference for **web3-social-connect** (**RCS DISTRIBUTION AND RETAIL, LLC** — Inkster / Detroit, MI).

---

## 1. Security & Leak Prevention (Non-Negotiable)
- **Zero-Secret Context**: Never write, paste, echo, or commit raw API keys, private keys, seed phrases, SFTP passwords, webhook secrets, or `DUNS_NUMBER` / `PAYEE_WALLET` values into prompts, docs, logs, or tracked files.
- **Env & CI Hygiene**: Keep runtime credentials in untracked `.env`, GitHub Actions Secrets, and Render env vars. Verify `.gitignore` covers `.env*`, `*.pem`, `*.key`, `secrets/`, and local dumps before staging.
- **Output & Log Redaction**: Strip `Authorization`, `Bearer`, `Cookie`, `X-Api-Key`, and SFTP credentials from terminal pastes, `curl` traces, and `notes/daily-fixes.md`.
- **Side-Effect Gate**: Require explicit confirmation before live Blogger broadcasts (`serverless-blog.mjs`), Farcaster casts (`daily_farcaster_cron.mjs`), SFTP feed overwrites, or production deploys.
- **Dependency Safety**: Never edit files inside `node_modules/`. Audit lockfile/package changes before adding MCP servers or scripts.

---

## 2. Environment & Execution Guardrails
- **Agent Stack**: Gemini CLI / Enterprise with local `socialHubMcp` (`stdio`) and subgraph MCP bridges.
- **Host**: Debian Linux (`penguin`, 18 GB ceiling — keep `>= 2.5 GB` free; run `~/clean-cache.sh` at 03:30 and weekly PM2 log rotation Sunday 04:00).
- **Search Discipline**: Always prune `node_modules`, `.git`, `.venv`, and `dist/` in `rg`/`grep`/`find` commands.
- **Active Payment Rails**: **Google Pay**, **PayPal Business**, and **Base L2** only; exclude deprecated processors and archival proxies.
- **Frontend & Asset Rules**:
  - Normalize `-400w` bases (`cleanBase`) in `MerchandiseStore.jsx` to prevent duplicate `-400w-400w.webp` requests.
  - Keep non-critical UI (`SalesBotWidget`, secondary modals) behind `React.lazy` + `<Suspense>`; defer `/health` until after `window` `load`.
  - After build, confirm `public/.well-known/farcaster.json`, `icon.png`, `splash.png`, `digital.html`, `refund.html`, `privacy.html`, `terms.html`, `shipping.html`, `success.html`, and `cancel.html` contain no stale `web3-social-connect.web.app` links.

---

## 3. Infrastructure & Contracts
- **Primary Frontend**: `https://silverbackwarlords.github.io` (GitHub Pages; verified for GMC `5829560910` and Google Pay Business Profile; support URL: `https://silverbackwarlords.github.io/refund.html`).
- **Deprecated Frontend**: `https://web3-social-connect.web.app` (Firebase Hosting — legacy only; do not add to feeds, checkout, or compliance docs).
- **Merchant Feed (SFTP)**: `partnerupload.google.com:19321` (`mc-sftp-5829560910`, `sovereign_merch_feed.tsv` strictly on `silverbackwarlords.github.io/merch/...`).
- **Backend API**: `https://web3-social-connect.onrender.com` (Express `server.mjs`, local port `3000` via PM2).
- **Farcaster Mini App**: `FID 3342325` (`Gemini DApp Companion` / `RCS Sovereign Store`, Base Mainnet, `fc:miniapp` meta + `.well-known/farcaster.json`).
- **Base Mainnet Contracts**:
  - `RCS SOVEREIGN CONNECT` (ERC-20): `0x9815Bf34061bd68f77fcf6E624F389b52DD30e7A`
  - `USDC`: `0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913`

---

## 4. Pipelines & Treasury (70 / 15 / 15)
- **Commerce (`MerchandiseStore.jsx`)**: Public catalog crawlability without wallet gate; regional shipping (`$5.00` US, `$8.50` CA, `$12.99` Intl) + address validation.
- **Gameplay (`App.jsx`, `PuzzleModal.jsx`)**: Midday Cipher Quest (`+50.00 Sovereign Gold`), fleet simulator, and tap-to-earn isolated by `resolvedFid` / `resolvedWallet`.
- **Automation (`.github/workflows/gemini-loop.yml`, `0 13 * * *`)**: Build, deploy, publish via `serverless-blog.mjs` (`gemini-3-flash-preview` -> `geminidappcompanion.blogspot.com`), emit GA4 `blogger_post_published`, and cast via `daily_farcaster_cron.mjs`.
- **Treasury Split**: **70%** Operations & Inventory · **15%** Facility & Quarters Reserve · **15%** Sovereign Asset Reserve.

---

## 5. Status & Next Actions
- **Done**: Checkout rails & quest scoping; Farcaster metadata/CI/GA4; 100/100/100/100 Desktop PageSpeed; migration to `silverbackwarlords.github.io`; `digital.html` checkout fixes; clean 10-row `sovereign_merch_feed.tsv` SFTP upload; Google Pay Business Profile URL update.
- **Active**: Resubmit Google Pay API review after Business Profile approval; monitor GMC (`5829560910`) 24–72h mismatch clearance; finalize `accountAssociation.signature`; expand SKUs, fulfillment webhooks, and Base L2 utility.
- **Runbook**: Log recurring fixes and disk checks in `notes/daily-fixes.md`.
