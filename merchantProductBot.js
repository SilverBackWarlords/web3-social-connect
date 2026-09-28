import { google } from 'googleapis';
import dotenv from 'dotenv';
import path from 'path';
import fs from 'fs';
import { sendEvent } from './sendGaEvent.js';

dotenv.config();

const MERCHANT_ID = process.env.MERCHANT_CENTER_ID || '5829560910';
const DATA_SOURCE_ID = process.env.MERCHANT_DATASOURCE_ID || 'default';
const KEY_FILE_PATH = path.resolve('google-merchant-key.json');

const PRODUCTS_MATRIX = [
  {
    id: 'prod_URyhR0Tysc2Uxd',
    title: '🔌 Sentinel Initialization Infrastructure Pass',
    description: 'Establish foundational entry-level telemetry linkage and access restricted ancestry lookups across the decentralized lattice.',
    price: '25.00',
    checkoutUrl: 'https://buy.stripe.com/00wfZgejLguuh1f2Wh8g006'
  },
  {
    id: 'prod_URymDp0cxRI4eY',
    title: '📜 Sovereign Digital Blueprint Matrix Pass',
    description: 'Deploy advanced real-world asset (RWA) data query logging, intermediate trading modules, and decentralized subgraph access metrics.',
    price: '49.00',
    checkoutUrl: 'https://buy.stripe.com/bJe8wOb7z0vwh1faoJ8g005'
  },
  {
    id: 'prod_URyth0oYQqOU1v',
    title: '🦍 Detroit Fleet Command Node Infrastructure Pass',
    description: 'Unlock elite multi-chain algorithmic execution nodes, high-frequency automated trade routing, and complete NARA API integration access pathways.',
    price: '100.00',
    checkoutUrl: 'https://buy.stripe.com/bJe00idfHdiieT740l8g004'
  }
];

async function syncLiveCatalog() {
  console.log("████████████████████████████████████████████████████████████");
  console.log("📡 INITIALIZING LIVE GOOGLE MERCHANT API v1 SYNC...");
  console.log(`🏢 Target Merchant ID: ${MERCHANT_ID}`);
  console.log("████████████████████████████████████████████████████████████\n");

  if (!fs.existsSync(KEY_FILE_PATH)) {
    console.error(`❌ CRITICAL ERROR: Key file missing at ${KEY_FILE_PATH}`);
    return;
  }

  try {
    const auth = new google.auth.GoogleAuth({
      keyFile: KEY_FILE_PATH,
      scopes: ['https://www.googleapis.com/auth/content']
    });

    console.log("🔓 Authorizing cryptographic JWT credentials loop...");
    const authClient = await auth.getClient();

    for (const item of PRODUCTS_MATRIX) {
      console.log(`🚀 Transmitting live v1 payload for Stripe Item ID: ${item.id} (${item.title})...`);

      const dataSourcePath = `accounts/${MERCHANT_ID}/dataSources/${DATA_SOURCE_ID}`;
      const url = `https://merchantapi.googleapis.com/products/v1/accounts/${MERCHANT_ID}/productInputs:insert?dataSource=${encodeURIComponent(dataSourcePath)}`;

      const res = await authClient.request({
        url: url,
        method: 'POST',
        data: {
          offerId: item.id,
          contentLanguage: 'en',
          feedLabel: 'US',
          productAttributes: {
            title: item.title,
            description: item.description,
            link: item.checkoutUrl,
            imageLink: 'https://web3-social-connect.web.app/favicon.ico',
            availability: 'IN_STOCK', // Updated to official v1 enum string
            condition: 'NEW',          // Also using uppercase enum standard for safety
            price: {
              amountMicros: Math.round(parseFloat(item.price) * 1000000).toString(),
              currencyCode: 'USD'
            }
          }
        }
      });

      console.log(`   └─ 👑 SUCCESS: ${item.title} synced live to Google Merchant Center v1!`);
    }

    await sendEvent('merchant_live_sync_success', { total_items: PRODUCTS_MATRIX.length });
    console.log("\n🏁 LIVE SYNC COMPLETE: ALL 3 TIERS LOCKED TO GOOGLE SHOPPING v1.\n");

  } catch (err) {
    console.error("❌ LIVE SYNC EXCEPTION:", err.message);
    if (err.response && err.response.data) {
      console.error("Details:", JSON.stringify(err.response.data, null, 2));
    }
    await sendEvent('merchant_live_sync_error', { error: err.message });
  }
}

syncLiveCatalog();
