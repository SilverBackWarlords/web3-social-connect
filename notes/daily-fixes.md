# Daily Fixes & Scaling Log

## 2026-11-21
- **Sync Status**: `GEMINI.md` and `mcp-server.mjs` are synced on `main`.
- **MCP Server**: Running via PM2 on port `3001`.
- **Environment Verified**: `PAYEE_WALLET`, `GA4_MEASUREMENT_ID` (`G-PST8JY6FDT`), and `DUNS_NUMBER` (`064164611`) verified in `.env`.

## 📋 Active Todo List (Queued for Next Session)
- [ ] **Fix `web3-connect` PM2 Restart Loop (`Error: write EPIPE`)**: Inspect `server.mjs` around line 208 (`pm2 logs web3-connect --lines 30 --nostream`) and add stream error handling / guard broken stdout/stderr pipes so `web3-connect` stops restarting.
- [ ] **Implement Google Consent Mode v2 (EEA & UK Compliance)**:
  - [ ] Integrate a Google-certified CMP (e.g., Cookiebot, Usercentrics, or OneTrust) on `web3-social-connect.web.app` passing all 4 required signals (`ad_storage`, `analytics_storage`, `ad_user_data`, `ad_personalization`).
  - [ ] Verify Consent Mode v2 signals in **GA4** (*Admin → Data streams → RCS Web3 Social Connect Production → Consent settings*) and confirm active status in **Google Ads** & **Google Merchant Center** for European shipping/remarketing.
  - [ ] Test denied → granted signal transitions using Google Tag Assistant before deploying to Firebase Hosting.
- [ ] **Farcaster Manifest**: Finalize `accountAssociation.signature` in `public/.well-known/farcaster.json`.
