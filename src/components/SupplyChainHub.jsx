import React, { useState } from "react";
import { Web3Backend } from "../api-client";

export default function SupplyChainHub() {
  const [loadingProduct, setLoadingProduct] = useState(null);
  const contractAddress = "0x9815Bf34061bd68f77fcf6E624F389b52DD30e7A";

  const handleCheckout = async (itemName, amountInCents, productIdentifier) => {
    setLoadingProduct(productIdentifier);
    try {
      // Use your native backend api-client wrapper for absolute reliability
      await Web3Backend.createGoldCheckout(itemName, amountInCents);
    } catch (err) {
      console.error("Stripe Checkout Error:", err);
      alert(`Stripe Checkout Error: ${err.message}`);
    } finally {
      setLoadingProduct(null);
    }
  };

  return (
    <div style={{
      padding: "20px",
      background: "#0b0f17",
      borderRadius: "12px",
      border: "1px solid #1e293b",
      color: "#fff",
      display: "flex",
      flexDirection: "column",
      boxSizing: "border-box",
      gap: "16px",
      width: "100%",
      boxShadow: "0 4px 20px rgba(0, 0, 0, 0.4)"
    }}>
      <div style={{ borderBottom: "1px solid #1e293b", paddingBottom: "12px" }}>
        <h3 style={{ margin: "0 0 4px 0", color: "#39ff14", fontSize: "1.1rem", fontWeight: "bold" }}>
          🌐 Sovereign Catalog &amp; Supply Chain
        </h3>
        <p style={{ fontSize: "0.85rem", color: "#94a3b8", margin: 0 }}>
          Core Web3 digital assets and physical RWA dropshipping with automated Stripe fulfillment.
        </p>
      </div>

      {/* Product 1: Sentinel Init */}
      <div style={{ padding: "12px", background: "#05070a", borderRadius: "8px", border: "1px solid #1e293b" }}>
        <div style={{ fontSize: "0.9rem", fontWeight: "bold", color: "#fff" }}>Sentinel Init</div>
        <div style={{ color: "#39ff14", fontSize: "0.95rem", fontWeight: "bold", margin: "4px 0" }}>$25.00 USD</div>
        <button
          onClick={() => handleCheckout("Sentinel Init", 2500, "sentinel")}
          disabled={loadingProduct === "sentinel"}
          style={{
            width: "100%",
            padding: "10px",
            background: "#39ff14",
            color: "#000",
            fontWeight: "bold",
            border: "none",
            borderRadius: "6px",
            cursor: loadingProduct === "sentinel" ? "wait" : "pointer",
            opacity: loadingProduct === "sentinel" ? 0.7 : 1,
            boxSizing: "border-box"
          }}
        >
          {loadingProduct === "sentinel" ? "Processing Checkout..." : "Purchase Sentinel Init"}
        </button>
      </div>

      {/* Product 2: Digital Blueprint */}
      <div style={{ padding: "12px", background: "#05070a", borderRadius: "8px", border: "1px solid #1e293b" }}>
        <div style={{ fontSize: "0.9rem", fontWeight: "bold", color: "#fff" }}>Digital Blueprint</div>
        <div style={{ color: "#39ff14", fontSize: "0.95rem", fontWeight: "bold", margin: "4px 0" }}>$49.00 USD</div>
        <button
          onClick={() => handleCheckout("Digital Blueprint", 1500, "blueprint")}
          disabled={loadingProduct === "blueprint"}
          style={{
            width: "100%",
            padding: "10px",
            background: "#39ff14",
            color: "#000",
            fontWeight: "bold",
            border: "none",
            borderRadius: "6px",
            cursor: loadingProduct === "blueprint" ? "wait" : "pointer",
            opacity: loadingProduct === "blueprint" ? 0.7 : 1,
            boxSizing: "border-box"
          }}
        >
          {loadingProduct === "blueprint" ? "Processing Checkout..." : "Purchase Digital Blueprint"}
        </button>
      </div>

      {/* Product 3: Fleet Node */}
      <div style={{ padding: "12px", background: "#05070a", borderRadius: "8px", border: "1px solid #1e293b" }}>
        <div style={{ fontSize: "0.9rem", fontWeight: "bold", color: "#fff" }}>Fleet Node</div>
        <div style={{ color: "#39ff14", fontSize: "0.95rem", fontWeight: "bold", margin: "4px 0" }}>$100.00 USD</div>
        <button
          onClick={() => handleCheckout("Fleet Node", 5000, "fleet")}
          disabled={loadingProduct === "fleet"}
          style={{
            width: "100%",
            padding: "10px",
            background: "#39ff14",
            color: "#000",
            fontWeight: "bold",
            border: "none",
            borderRadius: "6px",
            cursor: loadingProduct === "fleet" ? "wait" : "pointer",
            opacity: loadingProduct === "fleet" ? 0.7 : 1,
            boxSizing: "border-box"
          }}
        >
          {loadingProduct === "fleet" ? "Processing Checkout..." : "Purchase Fleet Node"}
        </button>
      </div>

      {/* Product 4: Sovereign Gold Bar */}
      <div style={{ padding: "12px", background: "#05070a", borderRadius: "8px", border: "1px solid #39ff14" }}>
        <div style={{ fontSize: "0.9rem", fontWeight: "bold", color: "#fff" }}>Sovereign Gold Authenticated Bar (1g)</div>
        <div style={{ color: "#39ff14", fontSize: "1.05rem", fontWeight: "bold", margin: "4px 0" }}>$75.00 USD</div>
        <button
          onClick={() => handleCheckout("Certified Pure Physical Gold Bullion (1 Gram)", 7500, "gold")}
          disabled={loadingProduct === "gold"}
          style={{
            width: "100%",
            padding: "10px",
            background: "#00f0ff",
            color: "#000",
            fontWeight: "bold",
            border: "none",
            borderRadius: "6px",
            cursor: loadingProduct === "gold" ? "wait" : "pointer",
            opacity: loadingProduct === "gold" ? 0.7 : 1,
            boxSizing: "border-box"
          }}
        >
          {loadingProduct === "gold" ? "Redirecting to Stripe..." : "Buy Gold via Stripe Checkout"}
        </button>
      </div>

      <div style={{ fontSize: "0.75rem", color: "#64748b", wordBreak: "break-all" }}>
        Contract: <span style={{ color: "#00f0ff" }}>{contractAddress}</span>
      </div>
    </div>
  );
}
