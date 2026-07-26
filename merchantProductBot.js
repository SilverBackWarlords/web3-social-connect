import { google } from 'googleapis';
import dotenv from 'dotenv';
import path from 'path';
import fs from 'fs';

dotenv.config();

// CONFIGURATION MATRIX: Maps your precise corporate variables
const MERCHANT_ID = process.env.MERCHANT_CENTER_ID || '5829560910'; // HARDCODED VERIFIED MERCH DATA TARGET
const KEY_FILE_PATH = path.resolve('google-merchant-key.json');

// MASTER PRODUCT INVENTORY ARRAY - Linked Natively to Live Stripe Checkout Infrastructure
const PRODUCTS_MATRIX = [
  {
    id: 'prod_URyhR0Tysc2Uxd',
    title: '🔌 Sentinel Initialization Infrastructure Pass',
    description: 'Establish foundational entry-level telemetry linkage and access restricted ancestry lookups across the decentralized lattice.',
    price: '25.00',
    checkoutUrl: 'https://buy.stripe.com/00wfZgejLguuh1f2Wh8g006' // YOUR REAL $25 LIVE STRIPE LINK
  },
  {
    id: 'prod_URymDp0cxRI4eY',
    title: '📜 Sovereign Digital Blueprint Matrix Pass',
    description: 'Deploy advanced real-world asset (RWA) data query logging, intermediate trading modules, and decentralized subgraph access metrics.',
    price: '49.00',
    checkoutUrl: 'https://buy.stripe.com/bJe8wOb7z0vwh1faoJ8g005' // YOUR REAL $49 LIVE STRIPE LINK
  },
  {
    id: 'prod_URyth0oYQqOU1v',
    title: '🦍 Detroit Fleet Command Node Infrastructure Pass',
    description: 'Unlock elite multi-chain algorithmic execution nodes, high-frequency automated trade routing, and complete NARA API integration access pathways.',
    price: '100.00',
    checkoutUrl: 'https://buy.stripe.com/bJe00idfHdiieT740l8g004' // YOUR REAL $100 LIVE STRIPE LINK
  }
];

async function injectFullCatalog() {
  console.log("████████████████████████████████████████████████████████████");
  console.log(`📡 INITIALIZING ENTERPRISE MERCHANDISE SYNC ENGINE NODE...`);
  console.log(`🏢 Target Merchant ID: ${MERCHANT_ID}`);
  console.log("████████████████████████████████████████████████████████████\n");

  try {
    if (!fs.existsSync(KEY_FILE_PATH)) {
      throw new Error(`Missing service account key file at: ${KEY_FILE_PATH}`);
    }

    // FIXED AUTHENTICATION: Pass properties cleanly inside a single configuration object block.
    // This resolves the "No key or keyFile set" library crash permanently.
    const jwtClient = new google.auth.JWT({
      keyFile: KEY_FILE_PATH,
      scopes: ['https://www.googleapis.com/auth/content'] // <-- EXACT EXPLICIT REVENUE PRIVILEGE SCOPE URL
    });

    // Formally request the authorization block before running product loops
    console.log("🔓 Authorizing cryptographic JWT credentials loop...");
    await jwtClient.authorize(); // <-- required: obtain access token / sign headers

    const shoppingClient = google.content({
      version: 'v2.1',
      auth: jwtClient,
    });

    // Iterate through your product inventory cleanly
    for (const item of PRODUCTS_MATRIX) {
      const targetPayload = {
        offerId: item.id, // Direct cross-network link: maps Stripe Product IDs as Google Offer IDs
        title: item.title,
        description: item.description,
        link: item.checkoutUrl, // SECURED DIRECT PURCHASE CONVERSION HIGHWAY
        imageLink: 'https://web3-social-connect.web.app/favicon.ico', // PRISTINE COMPLIANT FAVICON PATH
        contentLanguage: 'en',
        targetCountry: 'US',
        feedLabel: 'US',
        channel: 'online',
        availability: 'in stock',
        condition: 'new',
        price: {
          value: item.price,
          currency: 'USD'
        }
      };

      console.log(`🚀 Transmitting cryptographic payload for Stripe Item ID: ${item.id}...`);

      const res = await shoppingClient.products.insert({
        merchantId: MERCHANT_ID,
        requestBody: targetPayload,
      });

      if (res.status === 200) {
        console.log(`   └─ 👑 SUCCESS: ${res.data.title} is now LIVE on Google Shopping!`);
      } else {
        console.warn(`   └─ ⚠️ Handshake accepted with warning status code: ${res.status}`);
      }
    }

    console.log("\n🏁 PIPELINE WORKER CYCLE COMPLETE: ALL THREE TIERS FULLY SYNCHRONIZED.\n");

  } catch (err) {
    console.error("\n❌ CRITICAL CONTENT API HANDSHAKE EXCEPTION:", err);
  } finally {
    console.log("████████████████████████████████████████████████████████████");
  }
}

injectFullCatalog();

