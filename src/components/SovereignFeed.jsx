import React, { useState } from "react";

export default function SovereignFeed() {
  const [feedItems] = useState([
    { id: 1, type: "ANNOUNCEMENT", title: "Base Mainnet Micro-attestations Live", timestamp: "Just now" },
    { id: 2, type: "SUPPLY_CHAIN", title: "RWA Gold Voucher Batch #4 Verified", timestamp: "12m ago" },
    { id: 3, type: "TELEMETRY", title: "1inch V6 Liquidity Routing Synchronized", timestamp: "1h ago" },
  ]);

  return (
    <div style={{
      padding: "20px",
      background: "#0e121a",
      borderRadius: "8px",
      border: "1px solid #00f0ff",
      color: "#fff",
      boxSizing: "border-box"
    }}>
      <h3 style={{ margin: "0 0 15px 0", color: "#00f0ff", fontSize: "1.2rem" }}>⚡ Sovereign Telemetry Feed</h3>
      <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
        {feedItems.map((item) => (
          <div key={item.id} style={{ padding: "12px", background: "#05070a", borderLeft: "3px solid #00f0ff", borderRadius: "0 4px 4px 0" }}>
            <span style={{ fontSize: "0.75rem", color: "#888", display: "block", marginBottom: "4px" }}>
              {item.type} • {item.timestamp}
            </span>
            <span style={{ fontWeight: "500", fontSize: "0.9rem", color: "#e2e8f0" }}>{item.title}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
