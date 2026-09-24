import React, { useState } from "react";

export default function SupplyChainHub() {
  const [loading, setLoading] = useState(false);
  const contractAddress = import.meta.env.VITE_GOLD_CONTRACT_ADDRESS || "0x9815...30e7A";

  const handleBuyDropshipItem = async (itemName, amountInCents, cjProductId) => {
    setLoading(true);
    try {
      const res = await fetch("/api/stripe/create-checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ itemName, amountInCents, cjProductId })
      });
      const data = await res.json();
      if (data.url) {
        window.location.href = data.url; // Redirect to Stripe payment
      } else {
        alert("Failed to create Stripe session.");
      }
    } catch (err) {
      console.error("Checkout error:", err);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{
      padding: "20px",
      background: "#0e121a",
      borderRadius: "8px",
      border: "1px solid #39ff14",
      color: "#fff",
      display: "flex",
      flexDirection: "column",
      boxSizing: "border-box"
    }}>
      <h3 style={{ margin: "0 0 10px 0", color: "#39ff14", fontSize: "1.2rem" }}>
        🌐 Decentralized Supply Chain & CJ Dropshipping
      </h3>
      <p style={{ fontSize: "0.85rem", color: "#aaa", margin: "0 0 15px 0" }}>
        RWA assets and CJ Dropshipping products with Stripe automated fulfillment.
      </p>

      {/* Featured Dropship Product */}
      <div style={{ padding: "12px", background: "#05070a", borderRadius: "6px", border: "1px solid #1a2332", marginBottom: "15px" }}>
        <div style={{ fontSize: "0.9rem", fontWeight: "bold", color: "#fff" }}>Sovereign Gold Authenticated Bar (1g)</div>
        <div style={{ color: "#39ff14", fontSize: "1.1rem", fontWeight: "bold", margin: "5px 0" }}>$75.00 USD</div>
        <button
          onClick={() => handleBuyDropshipItem("1g Gold Bar", 7500, "CJ-GOLD-1G-001")}
          disabled={loading}
          style={{
            width: "100%",
            padding: "8px",
            background: "#39ff14",
            color: "#000",
            fontWeight: "bold",
            border: "none",
            borderRadius: "4px",
            cursor: "pointer"
          }}
        >
          {loading ? "Redirecting..." : "Buy via Stripe"}
        </button>
      </div>

      <div style={{ fontSize: "0.75rem", color: "#666" }}>
        Contract: <span style={{ color: "#00f0ff" }}>{contractAddress}</span>
      </div>
    </div>
  );
}
