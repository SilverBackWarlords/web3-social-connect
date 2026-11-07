// =============================================================
// RCS DISTRIBUTION AND RETAIL, LLC (DUNS: 064164611)
// Automated CJ Affiliate Data & Link Synchronizer
// =============================================================
import dotenv from 'dotenv';
import fetch from 'node-fetch';
import fs from 'fs';
import path from 'path';

dotenv.config();

const CJ_API_KEY = process.env.CJ_API_KEY?.trim().replace(/^["']|["']$/g, '');
const PUBLISHER_ID = (process.env.CJ_PUBLISHER_ID || process.env.CJ_COMPANY_ID || '1967650').replace(/^CJ/i, '');

const FALLBACK_PRODUCTS = [
  {
    "id": "cj-gold-01",
    "title": "Certified 1oz Sovereign Gold Bar (RWA Backed)",
    "description": "High-purity physical gold bullion verified on-chain via NARA provenance.",
    "price": { "amount": "2650.00", "currency": "USD" },
    "clickUrl": "https://www.cj.com",
    "imageUrl": "https://images.unsplash.com/photo-1610375461246-83df859d849d?w=300"
  },
  {
    "id": "cj-tech-02",
    "title": "Sovereign Linux Node Server Rig",
    "description": "Pre-configured hardware node for decentralized Web3 mesh hosting.",
    "price": { "amount": "499.00", "currency": "USD" },
    "clickUrl": "https://www.cj.com",
    "imageUrl": "https://images.unsplash.com/photo-1526374965328-7f61d4dc18c5?w=300"
  }
];

async function fetchCJAffiliateProducts() {
  const outputPath = path.resolve(process.cwd(), 'src/data/cj-products.json');
  fs.mkdirSync(path.dirname(outputPath), { recursive: true });

  if (!CJ_API_KEY) {
    console.warn('⚠️ CJ_API_KEY missing in .env. Writing fallback catalog.');
    fs.writeFileSync(outputPath, JSON.stringify(FALLBACK_PRODUCTS, null, 2), 'utf8');
    return;
  }

  console.log(`🔄 Querying CJ Publisher API on api.cj.com for Website ID: ${PUBLISHER_ID}...`);

  // Active CJ REST Product Search Endpoint
  const endpoint = `https://api.cj.com/v2/product-search?website-id=${PUBLISHER_ID}&keywords=gold+tech&records-per-page=10`;

  try {
    const response = await fetch(endpoint, {
      method: 'GET',
      headers: {
        'Authorization': `Bearer ${CJ_API_KEY}`,
        'Accept': 'application/json'
      }
    });

    if (!response.ok) {
      const errText = await response.text();
      console.warn(`⚠️ CJ API status ${response.status}: ${errText.slice(0, 150)}. Using fallback catalog.`);
      fs.writeFileSync(outputPath, JSON.stringify(FALLBACK_PRODUCTS, null, 2), 'utf8');
      console.log(`📁 Fallback CJ deals saved to ${outputPath}`);
      return;
    }

    const data = await response.json();
    const rawProducts = data['cj-api']?.products?.product || [];
    const products = Array.isArray(rawProducts) ? rawProducts : [rawProducts];

    const finalCatalog = products.length > 0 ? products : FALLBACK_PRODUCTS;
    console.log(`✅ Loaded ${finalCatalog.length} CJ affiliate deals!`);

    fs.writeFileSync(outputPath, JSON.stringify(finalCatalog, null, 2), 'utf8');
    console.log(`📁 Saved CJ products to ${outputPath}`);

  } catch (err) {
    console.warn(`⚠️ Network query failed (${err.message}). Using fallback catalog.`);
    fs.writeFileSync(outputPath, JSON.stringify(FALLBACK_PRODUCTS, null, 2), 'utf8');
    console.log(`📁 Saved fallback CJ deals to ${outputPath}`);
  }
}

fetchCJAffiliateProducts();
