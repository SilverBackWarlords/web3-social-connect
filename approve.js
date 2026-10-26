const http = require('https');
require('dotenv').config();

const apiKey = process.env.NEYNAR_API_KEY || "A4751BF9-87C2-4AB5-8D14-B0F7C4B53D2A";
const signerUuid = process.env.FARCASTER_SIGNER_UUID || "47fd4a09-c015-47a8-8f0f-9242a3faed32";

const options = {
  hostname: 'api.neynar.com',
  path: `/v2/farcaster/signer?signer_uuid=${signerUuid}`,
  method: 'GET',
  headers: {
    'x-api-key': apiKey
  }
};

const req = http.request(options, (res) => {
  let data = '';
  res.on('data', (chunk) => { data += chunk; });
  res.on('end', () => {
    try {
      const parsed = JSON.parse(data);
      console.log("\n==========================================");
      console.log("Signer UUID:", parsed.signer_uuid);
      console.log("Status:", parsed.status);
      if (parsed.signer_approval_url) {
        console.log("\n👉 Warpcast Approval URL:\n", parsed.signer_approval_url);
      }
      console.log("==========================================\n");
    } catch (e) {
      console.log("Raw Response:", data);
    }
  });
});

req.on('error', (e) => console.error("Request Error:", e));
req.end();
