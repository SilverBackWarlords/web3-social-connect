const fs = require('fs');
const crypto = require('crypto');

const KEY_FILE_PATH = './web3-social-bot-key.json';
const PROPERTY_ID = '546574823';

function base64UrlEncode(str) {
  return Buffer.from(str)
    .toString('base64')
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');
}

async function getAccessToken(keyFile) {
  const sa = JSON.parse(fs.readFileSync(keyFile, 'utf8'));
  const now = Math.floor(Date.now() / 1000);
  
  const header = { alg: 'RS256', typ: 'JWT' };
  const payload = {
    iss: sa.client_email,
    scope: 'https://www.googleapis.com/auth/analytics.readonly',
    aud: sa.token_uri,
    exp: now + 3600,
    iat: now
  };

  const unsignedToken = `${base64UrlEncode(JSON.stringify(header))}.${base64UrlEncode(JSON.stringify(payload))}`;
  
  const sign = crypto.createSign('RSA-SHA256');
  sign.update(unsignedToken);
  sign.end();
  const signature = sign.sign(sa.private_key, 'base64')
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');

  const jwt = `${unsignedToken}.${signature}`;

  const response = await fetch(sa.token_uri, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion: jwt
    })
  });

  const data = await response.json();
  if (!data.access_token) {
    throw new Error(`Failed to retrieve access token: ${JSON.stringify(data)}`);
  }
  return data.access_token;
}

async function runReport() {
  console.log('🛍️ === FETCHING GA4 CONVERSION TELEMETRY (KEY-BASED REST API) ===\n');

  try {
    const token = await getAccessToken(KEY_FILE_PATH);
    const url = `https://analyticsdata.googleapis.com/v1beta/properties/${PROPERTY_ID}:runReport`;

    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        dateRanges: [{ startDate: '7daysAgo', endDate: 'today' }],
        dimensions: [{ name: 'eventName' }],
        metrics: [{ name: 'eventCount' }, { name: 'totalUsers' }],
        orderBys: [{ metric: { metricName: 'eventCount' }, desc: true }],
        limit: 10
      })
    });

    if (!response.ok) {
      const errText = await response.text();
      console.error(`❌ API Error (${response.status}):`, errText);
      return;
    }

    const data = await response.json();

    console.log(`📊 Top Events for Property ${PROPERTY_ID} (Last 7 Days):\n`);
    
    if (!data.rows || data.rows.length === 0) {
      console.log('ℹ️ No event telemetry recorded yet.');
      return;
    }

    data.rows.forEach((row, index) => {
      const eventName = row.dimensionValues[0].value;
      const eventCount = row.metricValues[0].value;
      const totalUsers = row.metricValues[1].value;
      console.log(`  ${index + 1}. Event: [${eventName}] -> Count: ${eventCount} | Unique Users: ${totalUsers}`);
    });

  } catch (error) {
    console.error('❌ Error executing request:', error.message);
  }
}

runReport();
