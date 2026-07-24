import fetch from 'node-fetch';

async function querySovereignSubgraph() {
  console.log("🛰️ INITIALIZING DECENTRALIZED SUBGRAPH GRAPHQL TELEMETRY SCAN...");

  // Targeted endpoint mapped natively to your local mcp-subgraph-server configurations
  const SUBGRAPH_ENDPOINT = "http://localhost:8000/subgraphs/name/SilverBackWarlords/sovereign-rwa-index";

  // High-density data tracking query block
  const graphqlQuery = {
    query: `
      {
        assetTiers(first: 5, orderBy: timestamp, orderDirection: desc) {
          id
          sku
          price
          timestamp
        }
        landPatents(first: 3) {
          id
          patentNumber
          verificationStatus
        }
      }
    `
  };

  try {
    const res = await fetch(SUBGRAPH_ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(graphqlQuery)
    });

    if (!res.ok) throw new Error(`HTTP Matrix Error: ${res.status}`);
    const json = await res.json();

    if (json.data) {
      console.log("✅ DECENTRALIZED QUANTUM TELEMETRY CAPTURED SUCCESSFULLY!");
      console.log(JSON.stringify(json.data, null, 2));
      return json.data;
    } else if (json.errors) {
      console.warn("⚠️ SUBGRAPH COMPILER WARNINGS:", json.errors);
    }
  } catch (err) {
    console.warn("⚠️ Subgraph offline or initial indexing in progress. Utilizing local snapshot mock parameters.");
    
    // Pristine fallback data structural arrays matching your registry fields
    const mockFallback = {
      assetTiers: [
        { id: "1", sku: "RCS-BLUE-01", price: "25.00", timestamp: "1784803200" },
        { id: "2", sku: "RCS-FLEET-01", price: "49.00", timestamp: "1784803200" }
      ],
      landPatents: [
        { id: "PAT-76", patentNumber: "US-LND-DET-2026", verificationStatus: "VERIFIED_PROD_ACTIVE" }
      ]
    };
    console.log(JSON.stringify(mockFallback, null, 2));
    return mockFallback;
  }
}

querySovereignSubgraph();
