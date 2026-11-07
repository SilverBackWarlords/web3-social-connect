// =============================================================
// RCS DISTRIBUTION AND RETAIL, LLC (DUNS: 064164611)
// Printful Storefront Catalog Synchronizer
// =============================================================
import dotenv from 'dotenv';
import fs from 'fs';
import path from 'path';
import fetch from 'node-fetch';

dotenv.config();

const PRINTFUL_TOKEN = process.env.PRINTFUL_TOKEN?.trim().replace(/^["']|["']$/g, '');
const STORE_ID = process.env.PRINTFUL_STORE_ID?.trim().replace(/^["']|["']$/g, '') || '';

async function syncPrintfulCatalog() {
  if (!PRINTFUL_TOKEN) {
    console.error('❌ PRINTFUL_TOKEN is missing in your .env file!');
    return;
  }

  console.log('🔄 Connecting to Printful API to fetch store products...');

  try {
    const response = await fetch('https://api.printful.com/store/products', {
      method: 'GET',
      headers: {
        'Authorization': `Bearer ${PRINTFUL_TOKEN}`,
        'Content-Type': 'application/json'
      }
    });

    if (!response.ok) {
      throw new Error(`Printful API responded with status ${response.status}: ${response.statusText}`);
    }

    const data = await response.json();
    const products = data.result || [];

    console.log(`✅ Successfully fetched ${products.length} products from Printful!`);

    // Save catalog locally so the frontend UI can render the 10 merchandise items
    const outputPath = path.resolve(process.cwd(), 'src/data/printful-catalog.json');
    fs.mkdirSync(path.dirname(outputPath), { recursive: true });
    fs.writeFileSync(outputPath, JSON.stringify(products, null, 2), 'utf8');

    console.log(`📁 Catalog saved to ${outputPath}`);
  } catch (err) {
    console.error('❌ Printful Sync Error:', err.message);
  }
}

syncPrintfulCatalog();
