import React from 'react';
import catalog from '../data/printful-catalog.json';
import cjCatalog from '../data/cj-products.json';
import { Web3Backend } from '../api-client';

export default function MerchandiseStore() {
  // Parse products from both synced catalogs
  const printfulProducts = Array.isArray(catalog) ? catalog : catalog.result || [];
  const cjProducts = Array.isArray(cjCatalog) ? cjCatalog : [];

  const handleMerchandiseCheckout = async (item) => {
    try {
      const variant = item.variants?.[0] || {};
      const priceString = variant.retail_price || "29.99";
      const amountInCents = Math.round(parseFloat(priceString) * 100);
      const itemName = item.name || "Sovereign Merchandise Item";

      alert(`Redirecting to Stripe Secure Checkout for: ${itemName} ($${priceString})`);
      
      // Trigger Stripe checkout session via backend client
      await Web3Backend.createGoldCheckout(itemName, amountInCents);
    } catch (err) {
      console.error("Merchandise checkout error:", err);
      alert("Failed to initialize checkout: " + err.message);
    }
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "32px" }}>
      {/* 🛍️ Section 1: Printful Merchandise */}
      <div style={{ background: "rgba(15, 23, 42, 0.9)", padding: "28px", borderRadius: "14px", border: "1px solid rgba(56, 189, 248, 0.3)" }}>
        <div style={{ marginBottom: "24px", textAlign: "center" }}>
          <h2 style={{ color: "#38bdf8", margin: "0 0 6px 0", fontSize: "1.5rem" }}>🛍️ Sovereign Merchandise &amp; Apparel</h2>
          <p style={{ color: "#94a3b8", fontSize: "13px", margin: 0 }}>
            Official Printful automated fulfillment catalog. Ready for holiday delivery across all sizes, apparel, and accessories.
          </p>
        </div>

        {printfulProducts.length === 0 ? (
          <p style={{ color: "#94a3b8", textAlign: "center", fontSize: "14px" }}>
            No Printful merchandise items found. Run <code style={{ color: "#38bdf8" }}>node sync-printful.js</code> to populate catalog.
          </p>
        ) : (
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(240px, 1fr))", gap: "20px" }}>
            {printfulProducts.map((item) => {
              const thumbnail = item.thumbnail_url || item.image || "https://via.placeholder.com/300";
              const variant = item.variants?.[0] || {};
              const price = variant.retail_price || "29.99";
              const currency = variant.currency || "USD";

              return (
                <div 
                  key={item.id} 
                  style={{ 
                    background: "#090d16", 
                    border: "1px solid rgba(30, 41, 59, 0.8)", 
                    borderRadius: "12px", 
                    overflow: "hidden", 
                    display: "flex", 
                    flexDirection: "column", 
                    justifyContent: "space-between",
                    transition: "border-color 0.2s ease"
                  }}
                >
                  <div>
                    <div style={{ height: "180px", background: "#1e293b", display: "flex", alignItems: "center", justifyContent: "center", overflow: "hidden", padding: "12px" }}>
                      <img 
                        src={thumbnail} 
                        alt={item.name} 
                        style={{ maxHeight: "100%", maxWidth: "100%", objectFit: "contain" }} 
                      />
                    </div>
                    <div style={{ padding: "16px" }}>
                      <h4 style={{ color: "#f8fafc", margin: "0 0 8px 0", fontSize: "14px", fontWeight: "600", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }} title={item.name}>
                        {item.name}
                      </h4>
                      <p style={{ color: "#38bdf8", margin: 0, fontSize: "15px", fontWeight: "bold" }}>
                        ${price} {currency}
                      </p>
                    </div>
                  </div>
                  <div style={{ padding: "0 16px 16px 16px" }}>
                    <button 
                      onClick={() => handleMerchandiseCheckout(item)}
                      style={{ 
                        width: "100%", 
                        background: "linear-gradient(135deg, #0284c7, #0369a1)", 
                        color: "#fff", 
                        border: "none", 
                        padding: "10px", 
                        borderRadius: "8px", 
                        fontWeight: "bold", 
                        cursor: "pointer", 
                        fontSize: "13px" 
                      }}
                    >
                      Buy Now &bull; Stripe Secure
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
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
