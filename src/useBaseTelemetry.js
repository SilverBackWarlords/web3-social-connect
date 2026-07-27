import { useState, useEffect } from 'react';

/**
 * CUSTOM FRONTEND HOOK: Streams live Base blockchain height data straight into your UI layout grid
 */
export function useBaseTelemetry() {
  const [blockHeight, setBlockHeight] = useState('FETCHING...');
  const [networkStatus, setNetworkStatus] = useState('CONNECTING');

  useEffect(() => {
    async function getLatestBlock() {
      const endpoint = "https://meowrpc.com";
      const payload = { jsonrpc: "2.0", method: "eth_blockNumber", params: [], id: 1 };

      try {
        const res = await fetch(endpoint, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload)
        });

        if (res.ok) {
          const json = await res.json();
          if (json.result) {
            const decimalHeight = parseInt(json.result, 16);
            setBlockHeight(decimalHeight.toLocaleString());
            setNetworkStatus('SECURE_LATTICE_ONLINE');
            return;
          }
        }
        setNetworkStatus('LATENCY_DEGRADED');
      } catch (err) {
        setNetworkStatus('CONNECTION_OFFLINE');
      }
    }

    // Warm up the telemetry hook instantly on page load
    getLatestBlock();

    // Query your public developer node every 12 seconds to match live blocks
    const interval = setInterval(getLatestBlock, 12000);
    return () => clearInterval(interval);
  }, []);

  return { blockHeight, networkStatus };
}
