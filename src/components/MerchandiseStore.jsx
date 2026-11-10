import React, { useState } from 'react';
import productsData from '../../products.json';
import cjCatalog from '../data/cj-products.json';

export default function MerchandiseStore() {
  const [loadingId, setLoadingId] = useState(null);
  const cjProducts = Array.isArray(cjCatalog) ? cjCatalog : [];

  const handlePayPalCheckout = async (item) => {
    try {
      setLoadingId(item.id);
      
      const response = await fetch('https://web3-social-connect.onrender.com/api/create-paypal-order', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          productKey: item.id || item.sync_variant_id || item.sku,
          itemName: item.title,
          price: item.price
        })
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Failed to initialize PayPal checkout.');
      }

      if (data.url) {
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
    <div style={{ display: "flex", flexDirection: "column", gap: "40px", paddingBottom: "40px" }}>
      {/* 🛍️ Section 1: Official Merchandise Catalog */}
      <div style={{ 
        background: "linear-gradient(145deg, rgba(15, 23, 42, 0.95), rgba(9, 13, 22, 0.98))", 
        padding: "36px", 
        borderRadius: "20px", 
        border: "1px solid rgba(56, 189, 248, 0.2)",
        boxShadow: "0 20px 40px rgba(0, 0, 0, 0.4)"
      }}>
        <div style={{ marginBottom: "32px", textAlign: "center" }}>
          <span style={{ background: "rgba(56, 189, 248, 0.1)", color: "#38bdf8", padding: "6px 14px", borderRadius: "20px", fontSize: "12px", fontWeight: "600", textTransform: "uppercase", letterSpacing: "1px" }}>
            Automated Fulfillment
          </span>
          <h2 style={{ color: "#f8fafc", margin: "14px 0 8px 0", fontSize: "2rem", fontWeight: "700", letterSpacing: "-0.5px" }}>
            Sovereign Merchandise &amp; Apparel
          </h2>
          <p style={{ color: "#94a3b8", fontSize: "14px", margin: "0 auto", maxWidth: "600px" }}>
            Secure checkout powered by PayPal. Orders route instantly to Printful for automated printing and global delivery.
          </p>
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(260px, 1fr))", gap: "24px" }}>
          {productsData.map((item) => (
            <div 
              key={item.id} 
              style={{ 
                background: "#0d1322", 
                border: "1px solid rgba(56, 189, 248, 0.12)", 
                borderRadius: "16px", 
                overflow: "hidden", 
                display: "flex", 
                flexDirection: "column", 
                justifyContent: "space-between",
                transition: "transform 0.2s ease, border-color 0.2s ease",
                boxShadow: "0 4px 12px rgba(0, 0, 0, 0.3)"
              }}
            >
              <div>
                <div style={{ height: "200px", background: "#131b2e", display: "flex", alignItems: "center", justifyContent: "center", overflow: "hidden", padding: "16px", position: "relative" }}>
                  <img 
                    src={item.image} 
                    alt={item.title} 
                    style={{ maxHeight: "100%", maxWidth: "100%", objectFit: "contain", filter: "drop-shadow(0 8px 16px rgba(0,0,0,0.4))" }} 
                  />
                </div>
                <div style={{ padding: "20px 20px 12px 20px" }}>
                  <h4 style={{ color: "#f8fafc", margin: "0 0 10px 0", fontSize: "15px", fontWeight: "600", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }} title={item.title}>
                    {item.title}
                  </h4>
                  <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between" }}>
                    <span style={{ color: "#38bdf8", fontSize: "18px", fontWeight: "700" }}>
                      ${Number(item.price).toFixed(2)} <span style={{ fontSize: "12px", fontWeight: "500", color: "#94a3b8" }}>USD</span>
                    </span>
                    <span style={{ fontSize: "11px", color: "#10b981", background: "rgba(16, 185, 129, 0.1)", padding: "2px 8px", borderRadius: "6px" }}>
                      In Stock
                    </span>
                  </div>
                </div>
              </div>
              <div style={{ padding: "0 20px 20px 20px", display: "flex", flexDirection: "column", gap: "10px" }}>
                <button 
                  onClick={() => handlePayPalCheckout(item)}
                  disabled={loadingId === item.id}
                  style={{ 
                    width: "100%", 
                    background: loadingId === item.id ? "#334155" : "linear-gradient(135deg, #0ea5e9, #0284c7)", 
                    color: "#fff", 
                    border: "none",
                    cursor: loadingId === item.id ? "not-allowed" : "pointer",
                    padding: "12px", 
                    borderRadius: "10px", 
                    fontWeight: "600", 
                    fontSize: "14px",
                    boxShadow: "0 4px 12px rgba(14, 165, 233, 0.3)",
                    transition: "opacity 0.2s"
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
                    fontSize: "12px",
                    padding: "4px 0",
                    transition: "color 0.2s"
                  }}
                >
                  View Product Spec ↗
                </a>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* 🌐 Section 2: Partner Deals */}
      <div style={{ 
        background: "linear-gradient(145deg, rgba(15, 23, 42, 0.95), rgba(9, 13, 22, 0.98))", 
        padding: "36px", 
        borderRadius: "20px", 
        border: "1px solid rgba(251, 191, 36, 0.2)",
        boxShadow: "0 20px 40px rgba(0, 0, 0, 0.4)"
      }}>
        <div style={{ marginBottom: "32px", textAlign: "center" }}>
          <span style={{ background: "rgba(251, 191, 36, 0.1)", color: "#fbbf24", padding: "6px 14px", borderRadius: "20px", fontSize: "12px", fontWeight: "600", textTransform: "uppercase", letterSpacing: "1px" }}>
            Curated Network
          </span>
          <h2 style={{ color: "#f8fafc", margin: "14px 0 8px 0", fontSize: "2rem", fontWeight: "700", letterSpacing: "-0.5px" }}>
            Featured Sovereign Partner Deals
          </h2>
          <p style={{ color: "#94a3b8", fontSize: "14px", margin: "0 auto", maxWidth: "600px" }}>
            Hardware, tech, and physical infrastructure auto-indexed via affiliate network feeds.
          </p>
        </div>

        {cjProducts.length === 0 ? (
          <p style={{ color: "#94a3b8", textAlign: "center", fontSize: "14px", padding: "20px" }}>
            No partner deals loaded. Run <code style={{ color: "#fbbf24" }}>node auto-discover-products.js</code> in your terminal to refresh feeds.
          </p>
        ) : (
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(280px, 1fr))", gap: "24px" }}>
            {cjProducts.map((item, idx) => (
              <div 
                key={item.id || idx} 
                style={{ 
                  background: "#0d1322", 
                  border: "1px solid rgba(251, 191, 36, 0.15)", 
                  borderRadius: "16px", 
                  overflow: "hidden", 
                  display: "flex", 
                  flexDirection: "column", 
                  justifyContent: "space-between",
                  boxShadow: "0 4px 12px rgba(0, 0, 0, 0.3)"
                }}
              >
                <div>
                  <div style={{ height: "180px", background: "#131b2e", display: "flex", alignItems: "center", justifyContent: "center", padding: "16px", overflow: "hidden" }}>
                    <img 
                      src={item.imageUrl || "https://via.placeholder.com/300"} 
                      alt={item.title} 
                      style={{ maxHeight: "100%", maxWidth: "100%", objectFit: "cover", borderRadius: "8px" }} 
                    />
                  </div>
                  <div style={{ padding: "20px" }}>
                    <h4 style={{ color: "#f8fafc", margin: "0 0 8px 0", fontSize: "15px", fontWeight: "600" }}>
                      {item.title}
                    </h4>
                    <p style={{ color: "#94a3b8", fontSize: "13px", margin: "0 0 14px 0", display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden", lineHeight: "1.4" }}>
                      {item.description}
                    </p>
                    <p style={{ color: "#fbbf24", margin: 0, fontSize: "17px", fontWeight: "700" }}>
                      ${item.price?.amount || "N/A"} <span style={{ fontSize: "12px", fontWeight: "500", color: "#94a3b8" }}>{item.price?.currency || "USD"}</span>
                    </p>
                  </div>
                </div>
                <div style={{ padding: "0 20px 20px 20px" }}>
                  <a 
                    href={item.clickUrl} 
                    target="_blank" 
                    rel="noopener noreferrer"
                    style={{ 
                      display: "block", 
                      textAlign: "center", 
                      background: "linear-gradient(135deg, #f59e0b, #d97706)", 
                      color: "#fff", 
                      textDecoration: "none", 
                      padding: "12px", 
                      borderRadius: "10px", 
                      fontWeight: "600", 
                      fontSize: "14px",
                      boxShadow: "0 4px 12px rgba(245, 158, 11, 0.3)"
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
