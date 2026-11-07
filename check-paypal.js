// =============================================================
// RCS DISTRIBUTION AND RETAIL, LLC (DUNS: 064164611)
// PayPal Balance & Account Inspector
// =============================================================
import dotenv from 'dotenv';
import fetch from 'node-fetch';

dotenv.config();

const CLIENT_ID = process.env.VITE_PAYPAL_CLIENT_ID || process.env.PAYPAL_CLIENT_ID;
const CLIENT_SECRET = process.env.PAYPAL_CLIENT_SECRET;
// Use live endpoint (switch to sandbox if testing)
const PAYPAL_BASE = 'https://api-m.paypal.com'; 

async function checkPayPalBalance() {
  if (!CLIENT_ID || !CLIENT_SECRET) {
    console.log('⚠️ PayPal credentials not fully configured in .env');
    return;
  }

  console.log('🔍 Authenticating with PayPal API...');

  try {
    // 1. Get Access Token
    const authResponse = await fetch(`${PAYPAL_BASE}/v1/oauth2/token`, {
      method: 'POST',
      headers: {
        'Accept': 'application/json',
        'Accept-Language': 'en_US',
        'Authorization': `Basic ${Buffer.from(`${CLIENT_ID}:${CLIENT_SECRET}`).toString('base64')}`,
        'Content-Type': 'application/x-www-form-urlencoded'
      },
      body: 'grant_type=client_credentials'
    });

    const authData = await authResponse.json();
    if (!authData.access_token) {
      throw new Error('Failed to retrieve PayPal access token. Check credentials.');
    }

    console.log('✅ PayPal Authentication Successful!');

    // 2. Fetch Reporting / Balances (or account details)
    // Note: Reporting APIs require appropriate permissions on the PayPal App credentials.
    console.log('📊 Querying PayPal balance and transaction channels...');
    
    // Let's check billing agreements or recent orders as a baseline check
    const txResponse = await fetch(`${PAYPAL_BASE}/v1/reporting/balances?currency_code=USD`, {
      method: 'GET',
      headers: {
        'Authorization': `Bearer ${authData.access_token}`,
        'Content-Type': 'application/json'
      }
    });

    if (txResponse.ok) {
      const balanceData = await txResponse.json();
      console.log('💰 PayPal Balance Data:', JSON.stringify(balanceData, null, 2));
    } else {
      console.log('⚠️ Balance reporting API returned status:', txResponse.status);
      console.log('   (Note: Ensure "Reports" or "Invoicing" permission is enabled on your PayPal Developer App)');
    }

  } catch (err) {
    console.error('❌ PayPal API Error:', err.message);
  }
}

checkPayPalBalance();
