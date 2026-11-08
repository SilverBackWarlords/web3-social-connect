# Store Simplification Plan (for the Gemini CLI agent)

This replaces MISREPRESENTATION_FIX.md.

## Decision (confirmed by the owner)
- https://web3-social-connect.web.app becomes a simple online store that sells Printful print-on-demand merchandise only.
- No CJ items for now. No gold, no node or blueprint or fleet products, no Sovereign Access Pass, no Gold Points game in the store, no NARA or land patent features, no 1inch or swap features, no treasury or trading features, no price ticker.
- Keep: the 10 Printful products, `public/merch/<id>` product pages, the policy pages (`generate_policies.py`), the Merchant Center scripts (`fetch_printful.py`, `merchant_sync.py`), and a very small Farcaster mini app (one screen with a Shop button).
- Do not delete source files for removed features. Remove them from the UI, routes and scheduled jobs. They stay in git history.
- Why: Google flagged the account for Misrepresentation, and the owner wants a clear, honest, simple store.

## Business facts
RCS DISTRIBUTION AND RETAIL, LLC, 11619 Belle Terre St., Suite 101, Detroit, MI 48204. Email rcsoneshop@gmail.com. Phone +1 (248) 382-8317. Merchandise is made to order by Printful. The owner has no budget for a custom domain or paid platforms.

## Working rules (do not break these)
1. Work on a new branch named `feat/simple-store`. Commit in small steps. Never push, never merge to main, never run `firebase deploy`, `pm2` commands or anything that touches production. The owner deploys.
2. Do not open, print or copy `.env`, key files or anything in `~/secrets`. If a task needs a variable's value, ask the owner. Never put a secret in a variable that starts with `VITE_`.
3. Do not run on-chain scripts or send transactions. Do not use the Stripe CLI against the live account. Test mode only.
4. Before changing anything that handles money (Stripe sessions, webhooks, Printful order creation, price constants), show the owner a plan listing every file and line, and wait for approval.
5. Do not invent facts. If something is missing, ask. Never add fake reviews, ratings, badges, awards or "verified" seals.
6. After each task, summarize the diff and run `pnpm build`, then report any errors.
7. Keep every price identical across UI text, product pages, `products.json`, Stripe amounts and the Merchant Center feed.

## Wording rules for all copy, metadata and posts
- Describe only what is for sale: custom-printed merchandise made to order.
- No claims about gold, NARA, BIA, land patents, RWA, "verified", "certified", "guaranteed", governance or token value. No claim of affiliation with any government agency.
- Applies to page titles, meta descriptions, Open Graph and Twitter tags, the Farcaster embed meta, JSON-LD, images with text, and every automated post (Farcaster, Blogger, marketing jobs).

## Tasks (do them in order and stop after each for owner review)

### 1. Audit (read only, no edits)
List every component, route, API endpoint, environment variable name (names only), scheduled job and script related to: gold, the pass, node products, NARA and the knowledge base, 1inch or swaps, treasury, the tap game and Gold Points, the ticker, GoldVoucherMint, supply chain hub, social card, notifications. Output a table: item, file, used by the merch store (yes or no), proposed action (remove from UI, disable route, keep). Do not edit anything.

### 2. Strip the front end
- Build a minimal app: header with the business name, a Shop grid of the 10 products, links to each `/merch/<id>` page, and a footer with Terms, Privacy, Refund & Returns, Shipping, Contact and the business address, email and phone.
- Keep the call to `sdk.actions.ready()` so the Farcaster mini app still loads.
- If nothing in the store needs a wallet, propose removing the wallet providers (RainbowKit, wagmi) and ask before removing dependencies.
- Use a clean, professional design: plenty of white space, readable type, large product photos. No marquees, no neon, no animated tickers.

### 3. Checkout review
Read how the merchandise checkout works end to end (Stripe session creation, webhook, Printful order creation). Report how prices are determined and whether the server trusts any amount sent by the browser. Do not change checkout without approval. Plan a Stripe test-mode order with the owner.

### 4. Backend and jobs
Propose disabling the routes and jobs for gold, the pass, node products, swaps, NARA and treasury. List every change first, then apply after approval. Update the marketing job prompts so every automated post is about merchandise only and follows the wording rules.

### 5. Metadata and policies
- Rewrite `index.html` title, description, Open Graph, Twitter and Farcaster embed text for a merchandise store. Remove the gold Product and the WebApplication JSON-LD. Ask the owner for a new `splash.png` and `icon.png` if the current images contain gold or token wording.
- Edit `generate_policies.py` to remove the gold, pass, Gold Points and on-chain sections, keep merchandise and Printful shipping, then regenerate the pages. Ask the owner before finalizing the shipping text.

### 6. Farcaster mini app
One screen: the business name, a short line about the merchandise, and a Shop button. A Farcaster-only discount code is a later idea, not part of this task.

### 7. Before the Merchant Center review request
Build passes, links work, no audit terms remain, and the site matches the feed. Give the owner a checklist for submitting one review request in Setup and policy issues.
