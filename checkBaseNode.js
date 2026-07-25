import fetch from 'node-fetch';

async function queryBaseMainnetRPC() {
  console.log("🛰️ CONNECTING TO PUBLIC BASE MAINNET RPC NODE PATHWAYS...");

  // CORRECT STRINGS: Complete, sub-domain API endpoints that return real JSON-RPC
  const rpcEndpoints = [
    "https://base-mainnet.public.blastapi.io",
    "https://base.meowrpc.com",
    "https://mainnet.base.org"
  ];

  const rpcPayload = {
    jsonrpc: "2.0",
    method: "eth_blockNumber",
    params: [],
    id: 1
  };

  for (const endpoint of rpcEndpoints) {
    try {
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(rpcPayload),
        timeout: 10000
      });

      if (!res.ok) {
        console.warn(`⛔ ${endpoint} returned HTTP Status ${res.status}`);
        continue;
      }

      // Check Content-Type to filter out any HTML error landing pages safely
      const contentType = res.headers.get('content-type') || '';
      if (!contentType.includes('application/json')) {
        console.warn(`⛔ ${endpoint} responded with non-JSON format string: ${contentType}`);
        const text = await res.text();
        if (!text.trim().startsWith('{')) continue;
      }

      const json = await res.json();
      if (json && json.result) {
        const currentBlockDecimal = parseInt(json.result, 16);
        console.log("\n████████████████████████████████████████████████");
        console.log(`✅ BASE NODE ONLINE: TERMINAL BOUND VIA: ${new URL(endpoint).hostname}`);
        console.log(`⛓️ Current Verified Base Block Number: ${currentBlockDecimal}`);
        console.log("████████████████████████████████████████████████\n");
        return currentBlockDecimal;
      }
    } catch (err) {
      console.warn(`❗ Latency detected on endpoint: ${new URL(endpoint).hostname}`);
    }
  }

  console.error("❌ ALL PUBLIC BASE RPC GATEWAYS TEMPORARILY RESPONDING WITH LATENCY BUFFER SECTORS.");
  return null;
}

queryBaseMainnetRPC();
