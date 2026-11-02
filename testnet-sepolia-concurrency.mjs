import dotenv from 'dotenv';
dotenv.config();

const TARGET_URL = 'http://localhost:3000/api/fulfill-mint';
const CONCURRENT_REQUESTS = 20;

// Use your throwaway Sepolia test wallet or faucet address
const RECIPIENT_ADDRESS = process.env.TEST_RECIPIENT_ADDRESS || "0x370495330547A1DdA7AbaB280fc0d858Cda65E54";
const API_KEY = process.env.MCP_API_KEY || process.env.INTERNAL_API_KEY || "";

async function fireRequest(id) {
  const payload = {
    recipientAddress: RECIPIENT_ADDRESS,
    amountInEther: '0.00001' // Tiny Sepolia ETH amount
  };

  const start = Date.now();
  try {
    const res = await fetch(TARGET_URL, {
      method: 'POST',
      headers: { 
        'Content-Type': 'application/json',
        'x-api-key': API_KEY
      },
      body: JSON.stringify(payload)
    });
    const data = await res.json();
    const duration = Date.now() - start;
    console.log(`[Req #${id}] Status: ${res.status} | Duration: ${duration}ms | Response:`, JSON.stringify(data));
  } catch (err) {
    console.error(`[Req #${id}] Error:`, err.message);
  }
}

async function run() {
  console.log(`🚀 Launching ${CONCURRENT_REQUESTS} concurrent REAL Sepolia transactions against ${TARGET_URL}...`);
  const promises = [];
  for (let i = 1; i <= CONCURRENT_REQUESTS; i++) {
    promises.push(fireRequest(i));
  }
  await Promise.all(promises);
  console.log('✅ Sepolia concurrency test dispatch completed!');
}

run();
