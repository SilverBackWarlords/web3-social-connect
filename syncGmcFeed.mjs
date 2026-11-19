import 'dotenv/config';
import SftpClient from 'ssh2-sftp-client';
import fs from 'fs/promises';
import path from 'path';

const API_BASE = process.env.VITE_API_BASE || 'https://web3-social-connect.onrender.com';
const STORE_URL = 'https://web3-social-connect.web.app';
const FEED_FILE = process.env.GMC_FEED_FILENAME || 'sovereign_merch_feed.tsv';

async function buildAndUploadFeed() {
  // 1. Fetch live products from your backend
  const res = await fetch(`${API_BASE}/api/merch/products`);
  if (!res.ok) throw new Error(`Failed to fetch products: ${res.status}`);
  const { products, shippingUsd } = await res.json();

  // 2. Build Google Merchant Center TSV headers
  const headers = [
    'id',
    'title',
    'description',
    'link',
    'image_link',
    'availability',
    'price',
    'condition',
    'brand',
    'shipping'
  ];

  const rows = [headers.join('\t')];

  for (const product of products) {
    const imageUrl = product.image?.startsWith('http')
      ? product.image
      : `${STORE_URL}${product.image}`;

    for (const variant of product.variants) {
      const cleanTitle = variant.name.replace(/\s+/g, ' ').trim();
      const row = [
        String(variant.id),
        cleanTitle,
        `${cleanTitle} - Official Sovereign Hub merchandise printed and shipped by Printful.`,
        STORE_URL,
        imageUrl,
        'in_stock',
        `${Number(variant.price).toFixed(2)} USD`,
        'new',
        'RCS Distribution and Retail, LLC',
        `:::${Number(shippingUsd || 5).toFixed(2)} USD`
      ];
      rows.push(row.join('\t'));
    }
  }

  const localPath = path.resolve('/tmp', FEED_FILE);
  await fs.writeFile(localPath, rows.join('\n'), 'utf8');
  console.log(`Generated feed with ${rows.length - 1} variants at ${localPath}`);

  // 3. Upload encrypted via SFTP to Google Merchant Center
  const sftp = new SftpClient();
  try {
    await sftp.connect({
      host: process.env.GMC_SFTP_HOST || 'partnerupload.google.com',
      port: Number(process.env.GMC_SFTP_PORT || 19321),
      username: process.env.GMC_SFTP_USER,
      password: process.env.GMC_SFTP_PASS
    });

    await sftp.put(localPath, `/${FEED_FILE}`);
    console.log(`Successfully uploaded ${FEED_FILE} to Google Merchant Center via SFTP.`);
  } finally {
    await sftp.end();
  }
}

buildAndUploadFeed().catch((err) => {
  console.error('GMC SFTP Sync Error:', err.message);
  process.exit(1);
});
