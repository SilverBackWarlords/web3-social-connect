const TARGET_URL = 'http://localhost:3000/api/fulfill-mint';
const CONCURRENT_REQUESTS = 10;

async function fireRequest(id) {
  const payload = {
    recipientAddress: '0x370495330547A1DdA7AbaB280fc0d858Cda65E54',
    amountInEther: '0.0001',
    dryRun: true
  };

  const start = Date.now();
  try {
    const res = await fetch(TARGET_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    const data = await res.json();
    const duration = Date.now() - start;
    console.log(`[Req #${id}] Status: ${res.status} | Duration: ${duration}ms | Response:`, JSON.stringify(data));
  } catch (err) {
    console.error(`[Req #${id}] Error:`, err.message);
  }
}

async function runTest() {
  console.log(`🚀 Launching ${CONCURRENT_REQUESTS} concurrent dry-run requests against ${TARGET_URL}...`);
  const promises = [];
  for (let i = 1; i <= CONCURRENT_REQUESTS; i++) {
    promises.push(fireRequest(i));
  }
  await Promise.all(promises);
  console.log('✅ Dry-run concurrency test completed!');
}

runTest();
