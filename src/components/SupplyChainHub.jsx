import React, { useState } from "react";
import { Web3Backend } from "../api-client";

const PRODUCTS = [
  { key: "sentinel",  name: "Sentinel Init",      price: "$25.00 USD",  label: "Purchase Sentinel Init" },
  { key: "blueprint", name: "Digital Blueprint", price: "$49.00 USD",  label: "Purchase Digital Blueprint" },
  { key: "fleet",     name: "Fleet Node",         price: "$100.00 USD", label: "Purchase Fleet Node" },
];

export default function SupplyChainHub() {
  const [loadingProduct, setLoadingProduct] = useState(null);
  const contractAddress = "0x9815Bf34061bd68f77fcf6E624F389b52DD30e7A";

  const handleCheckout = async (productKey) => {
    setLoadingProduct(productKey);
    try {
      await Web3Backend.createProductCheckout(productKey);
    } catch (err) {
      console.error("Checkout Error:", err);
      alert(`Checkout Error: ${err.message}`);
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
      color: "#ffffff",
      display: "flex",
      flexDirection: "column",
      boxSizing: "border-box",
      gap: "16px",
      width: "100%",
      boxShadow: "0 4px 20px rgba(0, 0, 0, 0.4)"
    }}>
      <div style={{ borderBottom: "1px solid #1e293b", paddingBottom: "12px" }}>
        <h2 style={{ margin: "0 0 4px 0", color: "#4ade80", fontSize: "1.1rem", fontWeight: "bold" }}>
          🌐 Sovereign Catalog &amp; Supply Chain
        </h2>
        <p style={{ fontSize: "0.85rem", color: "#cbd5e1", margin: 0 }}>
          Core Web3 digital assets and physical RWA dropshipping with Google Pay, PayPal Business, and Base L2 fulfillment.
        </p>
      </div>

      {PRODUCTS.map((p) => (
        <div
          key={p.key}
          style={{ padding: "12px", background: "#05070a", borderRadius: "8px", border: "1px solid #1e293b" }}
        >
          <h3 style={{ fontSize: "0.95rem", fontWeight: "bold", color: "#ffffff", margin: "0 0 4px 0" }}>{p.name}</h3>
          <div style={{ color: "#4ade80", fontSize: "0.95rem", fontWeight: "bold", marginBottom: "8px" }}>{p.price}</div>
          <button
            onClick={() => handleCheckout(p.key)}
            disabled={loadingProduct === p.key}
            aria-label={`Buy ${p.name} for ${p.price}`}
            style={{
              width: "100%",
              padding: "10px",
              background: "#4ade80",
              color: "#000000",
              fontWeight: "bold",
              border: "none",
              borderRadius: "6px",
              cursor: loadingProduct === p.key ? "wait" : "pointer",
              opacity: loadingProduct === p.key ? 0.7 : 1,
              boxSizing: "border-box"
            }}
          >
            {loadingProduct === p.key ? "Processing Checkout..." : p.label}
          </button>
        </div>
      ))}

      <div style={{ fontSize: "0.8rem", color: "#cbd5e1", wordBreak: "break-all" }}>
        Contract: <span style={{ color: "#38bdf8", fontFamily: "monospace" }}>{contractAddress}</span>
      </div>
    </div>
  );
}
