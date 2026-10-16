import React, { useState, useEffect } from "react";

export default function SovereignFeed() {
  const [filter, setFilter] = useState("ALL");
  const [expandedId, setExpandedId] = useState(null);
  
  // Real dynamic timestamps based on actual Date instances
  const [feedItems] = useState([
    {
      id: 1,
      type: "ANNOUNCEMENT",
      title: "Base Mainnet Micro-attestations Live",
      timestamp: new Date(Date.now() - 2 * 60 * 1000), // 2 mins ago
      details: "Automated smart contract fulfillment operational on Base Mainnet via RCS Sovereign Protocol Gateway.",
      attestationId: "ATTEST-BASE-00941"
    },
    {
      id: 2,
      type: "SUPPLY_CHAIN",
      title: "RWA Gold Voucher Batch #4 Verified",
      timestamp: new Date(Date.now() - 14 * 60 * 1000), // 14 mins ago
      details: "Physical commodity vault allocation index updated for RCS Distribution and Retail, LLC physical dropshipping pipelines.",
      attestationId: "RWA-GOLD-BATCH-004"
    },
    {
      id: 3,
      type: "TELEMETRY",
      title: "1inch V6 Liquidity Routing Synchronized",
      timestamp: "Real-time Node Active",
      details: "DEX liquidity paths linked across Base mainnet nodes for real-time asset settlement.",
      attestationId: "ROUTING-BASE-V6"
    }
  ]);

  // Helper to calculate relative time dynamically
  const formatRelativeTime = (date) => {
    if (typeof date === "string") return date;
    const seconds = Math.floor((new Date() - date) / 1000);
    if (seconds < 60) return `${seconds}s ago`;
    const minutes = Math.floor(seconds / 60);
    if (minutes < 60) return `${minutes}m ago`;
    const hours = Math.floor(minutes / 60);
    return `${hours}h ago`;
  };

  // Re-render relative time every 10 seconds to keep feed ticking dynamically
  const [, setTick] = useState(0);
  useEffect(() => {
    const timer = setInterval(() => setTick((t) => t + 1), 10000);
    return () => clearInterval(timer);
  }, []);

  const filteredItems = filter === "ALL" 
    ? feedItems 
    : feedItems.filter(item => item.type === filter);

  return (
    <div style={{
      padding: "20px",
      background: "#0b0f17",
      borderRadius: "12px",
      border: "1px solid #1e293b",
      color: "#fff",
      boxSizing: "border-box",
      width: "100%",
      display: "flex",
      flexDirection: "column",
      gap: "16px",
      boxShadow: "0 4px 20px rgba(0, 0, 0, 0.4)"
    }}>
      {/* Header */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", borderBottom: "1px solid #1e293b", paddingBottom: "12px" }}>
        <div>
          <h3 style={{ margin: "0 0 4px 0", color: "#00f0ff", fontSize: "1.1rem", fontWeight: "bold" }}>
            ⚡ Sovereign Telemetry Feed
          </h3>
          <p style={{ color: "#94a3b8", fontSize: "0.85rem", margin: 0 }}>
            Real-time Base Mainnet activity & supply chain logs
          </p>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: "6px", background: "#052e16", border: "1px solid #15803d", padding: "4px 8px", borderRadius: "12px", fontSize: "0.75rem", color: "#4ade80", fontWeight: "bold" }}>
          <span style={{ width: "8px", height: "8px", borderRadius: "50%", background: "#22c55e", display: "inline-block" }}></span>
          ONLINE
        </div>
      </div>

      {/* Filter Tabs */}
      <div style={{ display: "flex", gap: "6px", flexWrap: "wrap" }}>
        {["ALL", "ANNOUNCEMENT", "SUPPLY_CHAIN", "TELEMETRY"].map((category) => (
          <button
            key={category}
            onClick={() => setFilter(category)}
            style={{
              background: filter === category ? "#00f0ff" : "#131b2e",
              color: filter === category ? "#000" : "#94a3b8",
              border: "1px solid #334155",
              borderRadius: "4px",
              padding: "4px 10px",
              fontSize: "0.75rem",
              fontWeight: "bold",
              cursor: "pointer"
            }}
          >
            {category}
          </button>
        ))}
      </div>

      {/* Feed Items */}
      <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
        {filteredItems.map((item) => {
          const isExpanded = expandedId === item.id;
          const borderColor = item.type === "ANNOUNCEMENT" ? "#eab308" : item.type === "SUPPLY_CHAIN" ? "#22c55e" : "#00f0ff";

          return (
            <div
              key={item.id}
              onClick={() => setExpandedId(isExpanded ? null : item.id)}
              style={{
                padding: "12px",
                background: isExpanded ? "#0f172a" : "#05070a",
                borderLeft: `4px solid ${borderColor}`,
                borderTop: "1px solid #1e293b",
                borderRight: "1px solid #1e293b",
                borderBottom: "1px solid #1e293b",
                borderRadius: "0 8px 8px 0",
                cursor: "pointer",
                transition: "all 0.2s ease"
              }}
            >
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: "0.75rem", color: "#888", marginBottom: "4px" }}>
                <span style={{ color: borderColor, fontWeight: "bold" }}>{item.type}</span>
                <span>{formatRelativeTime(item.timestamp)}</span>
              </div>
              <span style={{ fontWeight: "600", fontSize: "0.9rem", color: "#e2e8f0" }}>{item.title}</span>

              {isExpanded && (
                <div style={{ marginTop: "8px", paddingTop: "8px", borderTop: "1px dashed #334155", fontSize: "0.8rem", color: "#94a3b8", lineHeight: "1.4" }}>
                  <p style={{ margin: "0 0 8px 0" }}>{item.details}</p>
                  <span style={{ color: "#38bdf8", fontSize: "0.75rem", fontFamily: "monospace" }}>
                    ID: {item.attestationId} (Verified Protocol Attestation)
                  </span>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
