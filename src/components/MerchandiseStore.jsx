import React, { useState } from 'react';
import productsData from '../../products.json'; // Loads your 10 products with their sync variant IDs & prices
import cjCatalog from '../data/cj-products.json';

export default function MerchandiseStore() {
  const [loadingId, setLoadingId] = useState(null);
  const cjProducts = Array.isArray(cjCatalog) ? cjCatalog : [];

  // Function to trigger backend PayPal order creation directly via Render and redirect to PayPal checkout
  const handlePayPalCheckout = async (item) => {
    try {
      setLoadingId(item.id);
      
      const response = await fetch('https://web3-social-connect.onrender.com/api/create-paypal-order', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          productKey: item.id || item.sync_variant_id || item.sku, // Maps to Printful sync variant ID
          itemName: item.title,
          price: item.price
        })
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Failed to initialize PayPal checkout.');
      }

      if (data.url) {
        // Seamlessly redirect user to PayPal checkout window
        window.location.href = data.url;
      } else {
        alert('Could not retrieve PayPal redirect URL.');
        setLoadingId(null);
      }
    } catch (err) {
      console.error('Checkout Error:', err);
      alert('Checkout error: ' + err.message);
      setLoadingId(null);
    }
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "32px" }}>
      {/* 🛍️ Section 1: Official Merchandise Catalog with Automated PayPal & Printful Backend */}
      <div style={{ background: "rgba(15, 23, 42, 0.9)", padding: "28px", borderRadius: "14px", border: "1px solid rgba(56, 189, 248, 0.3)" }}>
        <div style={{ marginBottom: "24px", textAlign: "center" }}>
          <h2 style={{ color: "#38bdf8", margin: "0 0 6px 0", fontSize: "1.5rem" }}>🛍️ Sovereign Merchandise &amp; Apparel</h2>
          <p style={{ color: "#94a3b8", fontSize: "13px", margin: 0 }}>
            Automated print-on-demand store. Pay securely via PayPal to trigger instant Printful fulfillment.
          </p>
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(240px, 1fr))", gap: "20px" }}>
          {productsData.map((item) => (
            <div 
              key={item.id} 
              style={{ 
                background: "#090d16", 
                border: "1px solid rgba(30, 41, 59, 0.8)", 
                borderRadius: "12px", 
                overflow: "hidden", 
                display: "flex", 
                flexDirection: "column", 
                justifyContent: "space-between" 
              }}
            >
              <div>
                <div style={{ height: "180px", background: "#1e293b", display: "flex", alignItems: "center", justifyContent: "center", overflow: "hidden", padding: "12px" }}>
                  <img 
                    src={item.image} 
                    alt={item.title} 
                    style={{ maxHeight: "100%", maxWidth: "100%", objectFit: "contain" }} 
                  />
                </div>
                <div style={{ padding: "16px" }}>
                  <h4 style={{ color: "#f8fafc", margin: "0 0 8px 0", fontSize: "14px", fontWeight: "600", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }} title={item.title}>
                    {item.title}
                  </h4>
                  <p style={{ color: "#38bdf8", margin: 0, fontSize: "15px", fontWeight: "bold" }}>
                    ${Number(item.price).toFixed(2)} USD
                  </p>
                </div>
              </div>
              <div style={{ padding: "0 16px 16px 16px", display: "flex", flexDirection: "column", gap: "8px" }}>
                {/* 🚀 Direct PayPal Checkout Button */}
                <button 
                  onClick={() => handlePayPalCheckout(item)}
                  disabled={loadingId === item.id}
                  style={{ 
                    width: "100%", 
                    background: loadingId === item.id ? "#475569" : "linear-gradient(135deg, #0284c7, #0369a1)", 
                    color: "#fff", 
                    border: "none",
                    cursor: loadingId === item.id ? "not-allowed" : "pointer",
                    padding: "10px", 
                    borderRadius: "8px", 
                    fontWeight: "bold", 
                    fontSize: "13px" 
                  }}
                >
                  {loadingId === item.id ? "Connecting to PayPal..." : "Buy Now with PayPal 💳"}
                </button>

                <a 
                  href={item.link}
                  target="_blank"
                  rel="noopener noreferrer"
                  style={{ 
                    display: "block",
                    textAlign: "center",
                    color: "#94a3b8", 
                    textDecoration: "none",
                    fontSize: "11px" 
                  }}
                >
                  View Static Page ↗
                </a>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* 🌐 Section 2: CJ Affiliate Partner Deals */}
      <div style={{ background: "rgba(15, 23, 42, 0.9)", padding: "28px", borderRadius: "14px", border: "1px solid rgba(251, 191, 36, 0.3)" }}>
        <div style={{ marginBottom: "24px", textAlign: "center" }}>
          <h2 style={{ color: "#fbbf24", margin: "0 0 6px 0", fontSize: "1.5rem" }}>🌐 Featured Sovereign Partner Deals</h2>
          <p style={{ color: "#94a3b8", fontSize: "13px", margin: 0 }}>
            Curated hardware, tech, and physical assets auto-discovered via CJ Affiliate network.
          </p>
        </div>

        {cjProducts.length === 0 ? (
          <p style={{ color: "#94a3b8", textAlign: "center", fontSize: "14px" }}>
            No partner deals loaded. Run <code style={{ color: "#fbbf24" }}>node auto-discover-products.js</code> to refresh partner feeds.
          </p>
        ) : (
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(280px, 1fr))", gap: "20px" }}>
            {cjProducts.map((item, idx) => (
              <div 
                key={item.id || idx} 
                style={{ 
                  background: "#090d16", 
                  border: "1px solid rgba(251, 191, 36, 0.2)", 
                  borderRadius: "12px", 
                  overflow: "hidden", 
                  display: "flex", 
                  flexDirection: "column", 
                  justifyContent: "space-between" 
                }}
              >
                <div>
                  <div style={{ height: "160px", background: "#1e293b", display: "flex", alignItems: "center", justifyContent: "center", padding: "12px", overflow: "hidden" }}>
                    <img 
                      src={item.imageUrl || "https://via.placeholder.com/300"} 
                      alt={item.title} 
                      style={{ maxHeight: "100%", maxWidth: "100%", objectFit: "cover" }} 
                    />
                  </div>
                  <div style={{ padding: "16px" }}>
                    <h4 style={{ color: "#f8fafc", margin: "0 0 6px 0", fontSize: "14px", fontWeight: "600" }}>
                      {item.title}
                    </h4>
                    <p style={{ color: "#94a3b8", fontSize: "12px", margin: "0 0 10px 0", display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden" }}>
                      {item.description}
                    </p>
                    <p style={{ color: "#fbbf24", margin: 0, fontSize: "15px", fontWeight: "bold" }}>
                      ${item.price?.amount || "N/A"} {item.price?.currency || "USD"}
                    </p>
                  </div>
                </div>
                <div style={{ padding: "0 16px 16px 16px" }}>
                  <a 
                    href={item.clickUrl} 
                    target="_blank" 
                    rel="noopener noreferrer"
                    style={{ 
                      display: "block", 
                      textAlign: "center", 
                      background: "linear-gradient(135deg, #d97706, #b45309)", 
                      color: "#fff", 
                      textDecoration: "none", 
                      padding: "10px", 
                      borderRadius: "8px", 
                      fontWeight: "bold", 
                      fontSize: "13px" 
                    }}
                  >
                    View Partner Deal ↗
                  </a>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
