import fs from 'fs';
import crypto from 'crypto';

if (fs.existsSync('.env')) {
  const envConfig = fs.readFileSync('.env', 'utf8');
  envConfig.split('\n').forEach(line => {
    const trimmed = line.trim();
    if (trimmed && !trimmed.startsWith('#')) {
      const firstEq = trimmed.indexOf('=');
      if (firstEq !== -1) {
        const key = trimmed.substring(0, firstEq).trim();
        let val = trimmed.substring(firstEq + 1).trim();
        if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
          val = val.slice(1, -1);
        }
        if (!process.env[key]) {
          process.env[key] = val;
        }
      }
    }
  });
}

function base64url(str) {
  return Buffer.from(str)
    .toString('base64')
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');
}

async function getAccessToken() {
  let clientEmail = process.env.GOOGLE_CLIENT_EMAIL;
  let privateKey = process.env.GOOGLE_PRIVATE_KEY;

  const keyFilePath = process.env.GOOGLE_APPLICATION_CREDENTIALS || './service-account.json';
  if (fs.existsSync(keyFilePath)) {
    const serviceAccount = JSON.parse(fs.readFileSync(keyFilePath, 'utf8'));
    clientEmail = serviceAccount.client_email;
    privateKey = serviceAccount.private_key;
  }

  if (!clientEmail || !privateKey) {
    throw new Error('Service Account credentials missing in .env or key file.');
  }

  privateKey = privateKey.replace(/\\n/g, '\n');

  const now = Math.floor(Date.now() / 1000);
  const header = { alg: 'RS256', typ: 'JWT' };
  const claimSet = {
    iss: clientEmail,
    scope: 'https://www.googleapis.com/auth/analytics.readonly',
    aud: 'https://oauth2.googleapis.com/token',
    exp: now + 3600,
    iat: now
  };

  const encodedHeader = base64url(JSON.stringify(header));
  const encodedClaim = base64url(JSON.stringify(claimSet));
  const signatureInput = `${encodedHeader}.${encodedClaim}`;

  const signer = crypto.createSign('RSA-SHA256');
  signer.update(signatureInput);
  const signature = base64url(signer.sign(privateKey));

  const jwt = `${signatureInput}.${signature}`;

  const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion: jwt
    })
  });

  const tokenData = await tokenRes.json();
  if (tokenData.error) {
    throw new Error(`Token Auth Failed: ${tokenData.error_description || tokenData.error}`);
  }

  return tokenData.access_token;
}

async function getRealtimeTelemetry() {
  try {
    const accessToken = await getAccessToken();
    const propertyId = process.env.GA4_PROPERTY_ID || '546574823';

    const response = await fetch(
      `https://analyticsdata.googleapis.com/v1beta/properties/${propertyId}:runRealtimeReport`,
      {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          dimensions: [
            { name: 'unifiedScreenName' },
            { name: 'deviceCategory' },
            { name: 'country' }
          ],
          metrics: [
            { name: 'activeUsers' }
          ]
        })
      }
    );

    const data = await response.json();

    if (data.error) {
      console.error('❌ GA4 API Error:', data.error.message);
      return;
    }

    console.log('\n📊 === LIVE GA4 INBOUND VIEWER TELEMETRY ===');
    if (!data.rows || data.rows.length === 0) {
      console.log('ℹ️ No active inbound viewers detected in the last 30 minutes.');
      return;
    }

    data.rows.forEach(row => {
      const page = row.dimensionValues[0].value;
      const device = row.dimensionValues[1].value;
      const country = row.dimensionValues[2].value;
      const activeCount = row.metricValues[0].value;
      console.log(`🟢 Active Viewers: ${activeCount} | Page: [${page}] | Device: ${device} | Location: ${country}`);
    });

  } catch (err) {
    console.error('❌ Telemetry Execution Exception:', err.message);
  }
}

getRealtimeTelemetry();
