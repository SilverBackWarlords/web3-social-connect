import http from 'http';

const endpoints = [
  { path: '/health', method: 'GET' },
  { path: '/api/farcaster-webhook', method: 'POST', body: { event: 'frame_added', fid: '3342325' } },
  { path: '/api/verify-tx', method: 'POST', body: { txHash: '0x1234' } },
  { path: '/api/create-checkout-session', method: 'POST', body: { itemName: 'Sovereign Sentinel', amountInCents: 2500 } },
  { path: '/api/1inch/quote?from=ETH&to=USDC&amount=1000000000000000', method: 'GET' },
  { path: '/api/tap', method: 'POST', body: { fid: '3342325' } }
];

async function waitForServer(retries = 10) {
  for (let i = 0; i < retries; i++) {
    try {
      const res = await fetch('http://localhost:3000/health');
      if (res.ok) return true;
    } catch (e) {}
    await new Promise(r => setTimeout(r, 300));
  }
  return false;
}

async function runTests() {
  console.log("⏳ Waiting for native server daemon...");
  const ready = await waitForServer();
  if (!ready) {
    console.error("❌ Server did not start in time.");
    process.exit(1);
  }

  console.log("🧪 Running Upgraded Native Backend Smoke Tests...\n");
  for (const ep of endpoints) {
    try {
      const res = await fetch(`http://localhost:3000${ep.path}`, {
        method: ep.method,
        headers: { 'Content-Type': 'application/json' },
        body: ep.body ? JSON.stringify(ep.body) : undefined
      });
      const data = await res.json();
      console.log(`✅ [${ep.method}] ${ep.path.split('?')[0]} -> Status: ${res.status}`, data);
    } catch (err) {
      console.error(`❌ [${ep.method}] ${ep.path} -> Failed:`, err.message);
    }
  }
}
runTests();
