import React, { useState } from "react";
import { PayPalScriptProvider, PayPalButtons } from "@paypal/react-paypal-js";

export default function HomePage() {
  const [activeTab, setActiveTab] = useState("store"); // 'store' or 'web3'
  const [selectedProduct, setSelectedProduct] = useState({
    name: "Binaural Bluetooth Headset (Black)",
    price: "13.84",
    sku: "EARBUD-BINAURAL-01",
  });

  // Product Catalog (Easily expandable via CJ Dropshipping API later)
  const catalog = [
    { id: 1, name: "Binaural Bluetooth Headset (Black)", price: "13.84", category: "Audio" },
    { id: 2, name: "Sentinel Access Node", price: "25.00", category: "Access Pass" },
    { id: 3, name: "Sovereign Digital Blueprint", price: "49.00", category: "Architecture" },
    { id: 4, name: "Fleet Command Pass", price: "100.00", category: "Clearance" },
  ];

  return (
    <PayPalScriptProvider options={{ "client-id": process.env.GATSBY_PAYPAL_CLIENT_ID || "test" }}>
      <main style={{ maxWidth: "800px", margin: "0 auto", padding: "20px", fontFamily: "monospace", color: "#e0e0e0", backgroundColor: "#0d0d0d" }}>
        
        {/* Navigation Tabs */}
        <div style={{ display: "flex", gap: "10px", marginBottom: "20px" }}>
          <button 
            onClick={() => setActiveTab("store")}
            style={{ flex: 1, padding: "12px", background: activeTab === "store" ? "#00f0ff" : "#1a1a1a", color: activeTab === "store" ? "#000" : "#fff", border: "none", cursor: "pointer", fontWeight: "bold" }}>
            🎧 HARDWARE & GEAR STORE
          </button>
          <button 
            onClick={() => setActiveTab("web3")}
            style={{ flex: 1, padding: "12px", background: activeTab === "web3" ? "#00f0ff" : "#1a1a1a", color: activeTab === "web3" ? "#000" : "#fff", border: "none", cursor: "pointer", fontWeight: "bold" }}>
            📜 SOVEREIGN WEB3 PORTAL
          </button>
        </div>

        {/* Tab 1: E-Commerce Storefront */}
        {activeTab === "store" && (
          <section>
            <h2>Product Catalog</h2>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "15px", marginBottom: "20px" }}>
              {catalog.map((item) => (
                <div key={item.id} style={{ border: "1px solid #333", padding: "15px", background: "#141414" }}>
                  <h3>{item.name}</h3>
                  <p style={{ color: "#00f0ff", fontSize: "1.2rem" }}>${item.price} USD</p>
                  <button 
                    onClick={() => setSelectedProduct(item)}
                    style={{ padding: "8px 12px", background: "#333", color: "#fff", border: "1px solid #00f0ff", cursor: "pointer" }}>
                    Select Item
                  </button>
                </div>
              ))}
            </div>

            {/* Dynamic Universal Checkout Card */}
            <div style={{ border: "2px solid #00f0ff", padding: "20px", background: "#1a1a1a" }}>
              <h3>Checkout Summary</h3>
              <p>Item: <strong>{selectedProduct.name}</strong></p>
              <p>Total: <strong>${selectedProduct.price} USD</strong></p>
              
              <PayPalButtons
                style={{ layout: "vertical" }}
                createOrder={(data, actions) => {
                  return actions.order.create({
                    purchase_units: [{
                      description: selectedProduct.name,
                      amount: { value: selectedProduct.price }
                    }]
                  });
                }}
                onApprove={(data, actions) => {
                  return actions.order.capture().then((details) => {
                    alert(`Transaction completed by ${details.payer.name.given_name}`);
                  });
                }}
              />
            </div>
          </section>
        )}

        {/* Tab 2: Web3 Portal & NARA Search */}
        {activeTab === "web3" && (
          <section style={{ border: "1px solid #333", padding: "20px", background: "#141414" }}>
            <h2>NARA Ancestral & Land Attestations</h2>
            <p>Search archives and mint on-chain proofs via Ethereum Attestation Service (EAS).</p>
            <input type="text" placeholder="Enter Surname or Patent ID..." style={{ width: "100%", padding: "10px", marginBottom: "10px" }} />
            <button style={{ padding: "10px 20px", background: "#00f0ff", color: "#000", border: "none", cursor: "pointer", fontWeight: "bold" }}>
              SEARCH ARCHIVES
            </button>
          </section>
        )}

      </main>
    </PayPalScriptProvider>
  );
}
