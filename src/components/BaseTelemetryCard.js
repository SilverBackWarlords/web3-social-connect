import React, { useState, useEffect } from 'react';

export default function BaseTelemetryCard() {
  const [blockHeight, setBlockHeight] = useState('FETCHING...');
  const [latticeStatus, setLatticeStatus] = useState('CONNECTING');

  useEffect(() => {
    async function queryBaseNetworkNode() {
      // Direct connection to your insulated public endpoint
      const rpcEndpoint = "https://meowrpc.com";
      const queryPayload = { jsonrpc: "2.0", method: "eth_blockNumber", params: [], id: 1 };

      try {
        const response = await fetch(rpcEndpoint, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(queryPayload)
        });

        if (response.ok) {
          const resultData = await response.json();
          if (resultData.result) {
            const decimalHeight = parseInt(resultData.result, 16);
            setBlockHeight(decimalHeight.toLocaleString());
            setLatticeStatus('SECURE_LATTICE_ONLINE');
            return;
          }
        }
        setLatticeStatus('LATENCY_DEGRADED');
      } catch (error) {
        setLatticeStatus('CONNECTION_OFFLINE');
      }
    }

    // Initialize instantly on viewport compilation load
    queryBaseNetworkNode();

    // Loop query execution every 12 seconds to align with native block times
    const backgroundTimer = setInterval(queryBaseNetworkNode, 12000);
    return () => clearInterval(backgroundTimer);
  }, []);

  return (
    <div style={{
      background: '#0a0b0d',
      border: '1px solid #1e2229',
      borderRadius: '8px',
      padding: '24px',
      maxWidth: '400px',
      margin: '20px auto',
      fontFamily: 'monospace'
    }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
        <span style={{ color: '#848e9c', fontSize: '12px' }}>🛰️ TELEMETRY BROKER</span>
        <span style={{
          fontSize: '11px',
          fontWeight: 'bold',
          padding: '4px 8px',
          borderRadius: '4px',
          background: latticeStatus === 'SECURE_LATTICE_ONLINE' ? '#03a66d20' : '#e6494920',
          color: latticeStatus === 'SECURE_LATTICE_ONLINE' ? '#03a66d' : '#e64949'
        }}>{latticeStatus}</span>
      </div>
      
      <div style={{ marginBottom: '4px' }}>
        <span style={{ color: '#848e9c', fontSize: '12px' }}>BASE RPC BLOCK HEIGHT</span>
      </div>
      <div style={{ color: '#ffffff', fontSize: '32px', fontWeight: 'bold', letterSpacing: '-1px' }}>
        {blockHeight}
      </div>
    </div>
  );
}
