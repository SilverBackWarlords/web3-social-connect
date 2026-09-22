const React = require("react");
const { useState, useEffect } = React;
const { PayPalScriptProvider, PayPalButtons } = require("@paypal/react-paypal-js");
const App = require("../App");
const ClientOnly = require("../components/ClientOnly");

function HomePage() {
  const [activeTab, setActiveTab] = useState("app");
  const [selectedProduct, setSelectedProduct] = useState({
    name: "Binaural Bluetooth Headset (Black)",
    price: "13.84",
    sku: "EARBUD-BINAURAL-01",
  });
  
  const [naraQuery, setNaraQuery] = useState("");
  const [naraResults, setNaraResults] = useState(null);
  const [loading, setLoading] = useState(false);

  // CJ Dropshipping Product Catalog state
  const [storeCatalog, setStoreCatalog] = useState([
    { id: 1, name: "Binaural Bluetooth Headset (Black)", price: "13.84", category: "Audio" },
    { id: 2, name: "Sentinel Access Node", price: "25.00", category: "Access Pass" },
    { id: 3, name: "Sovereign Digital Blueprint", price: "49.00", category: "Architecture" },
    { id: 4, name: "Fleet Command Pass", price: "100.00", category: "Clearance" },
  ]);
  const [productSearch, setProductSearch] = useState("");

  // Fetch dynamic catalog items from backend CJ integration
  const handleProductSearch = async (e) => {
    e.preventDefault();
    if (!productSearch) return;
    try {
      const res = await fetch(`/api/cj/products?q=${encodeURIComponent(productSearch)}`);
      const data = await res.json();
      if (data && data.items) {
        setStoreCatalog(data.items);
      }
    } catch (err) {
      console.error("CJ Store Search Error:", err);
    }
  };

  const handleNaraSearch = async () => {
    if (!naraQuery) return;
    setLoading(true);
    try {
      const fetchFn = window.x402Fetch || fetch;
      const res = await fetchFn(`/api/nara?q=${encodeURIComponent(naraQuery)}`);
      const data = await res.json();
      setNaraResults(data);
    } catch (err) {
      console.error("NARA Search Error:", err);
    } finally {
      setLoading(false);
    }
  };

  return (
    <ClientOnly>
      <PayPalScriptProvider options={{ "client-id": process.env.GATSBY_PAYPAL_CLIENT_ID || "test" }}>
        <div style={{ backgroundColor: "#000", minHeight: "100vh" }}>
          {/* Navigation Bar */}
          <div style={{ display: "flex", gap: "10px", padding: "10px", background: "#0a0a0a", borderBottom: "1px solid #00f0ff" }}>
            <button 
              onClick={() => setActiveTab("app")}
              style={{ flex: 1, padding: "10px", background: activeTab === "app" ? "#00f0ff" : "#1a1a1a", color: activeTab === "app" ? "#000" : "#fff", border: "none", cursor: "pointer", fontWeight: "bold", fontSize: "11px" }}>
              🛡️ RCS SENTINEL NODE
            </button>
            <button 
              onClick={() => setActiveTab("store")}
              style={{ flex: 1, padding: "10px", background: activeTab === "store" ? "#00f0ff" : "#1a1a1a", color: activeTab === "store" ? "#000" : "#fff", border: "none", cursor: "pointer", fontWeight: "bold", fontSize: "11px" }}>
              🎧 HARDWARE & STORE
            </button>
            <button 
              onClick={() => setActiveTab("web3")}
              style={{ flex: 1, padding: "10px", background: activeTab === "web3" ? "#00f0ff" : "#1a1a1a", color: activeTab === "web3" ? "#000" : "#fff", border: "none", cursor: "pointer", fontWeight: "bold", fontSize: "11px" }}>
              📜 NARA & EAS ATTESTATIONS
            </button>
          </div>

          {/* Tab 1: Full RCS Sentinel Application */}
          {activeTab === "app" && <App />}

          {/* Tab 2: PayPal Storefront & CJ Dropshipping Search */}
          {activeTab === "store" && (
            <main style={{ maxWidth: "800px", margin: "0 auto", padding: "20px", fontFamily: "monospace", color: "#e0e0e0" }}>
              <h2>Global Hardware & Dropship Catalog</h2>
              
              {/* CJ Search Bar */}
              <form onSubmit={handleProductSearch} style={{ display: "flex", gap: "10px", marginBottom: "20px" }}>
                <input 
                  type="text" 
                  value={productSearch}
                  onChange={(e) => setProductSearch(e.target.value)}
                  placeholder="Search global suppliers (e.g. smart watch, gadgets)..." 
                  style={{ flex: 1, padding: "10px", background: "#000", border: "1px solid #333", color: "#fff" }} 
                />
                <button type="submit" style={{ padding: "10px 20px", background: "#00f0ff", color: "#000", border: "none", cursor: "pointer", fontWeight: "bold" }}>
                  QUERY SUPPLIER
                </button>
              </form>

              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "15px", marginBottom: "20px" }}>
                {storeCatalog.map((item) => (
                  <div key={item.id || item.sku} style={{ border: "1px solid #333", padding: "15px", background: "#141414" }}>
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
            </main>
          )}

          {/* Tab 3: NARA Search Gateway */}
          {activeTab === "web3" && (
            <main style={{ maxWidth: "800px", margin: "0 auto", padding: "20px", fontFamily: "monospace", color: "#e0e0e0" }}>
              <section style={{ border: "1px solid #00f0ff", padding: "20px", background: "#141414" }}>
                <h2>NARA Ancestral & Land Attestations</h2>
                <p>Search national archives via local bridge proxy and mint EAS attestations.</p>
                <div style={{ display: "flex", gap: "10px", marginBottom: "15px" }}>
                  <input 
                    type="text" 
                    value={naraQuery}
                    onChange={(e) => setNaraQuery(e.target.value)}
                    placeholder="Enter Surname or Patent ID..." 
                    style={{ flex: 1, padding: "10px", background: "#000", border: "1px solid #333", color: "#fff" }} 
                  />
                  <button 
                    onClick={handleNaraSearch}
                    style={{ padding: "10px 20px", background: "#00f0ff", color: "#000", border: "none", cursor: "pointer", fontWeight: "bold" }}>
                    {loading ? "SEARCHING..." : "SEARCH ARCHIVES"}
                  </button>
                </div>

                {naraResults && (
                  <pre style={{ background: "#000", padding: "10px", border: "1px solid #333", overflowX: "auto", fontSize: "10px" }}>
                    {JSON.stringify(naraResults, null, 2)}
                  </pre>
                )}
              </section>
            </main>
          )}
        </div>
      </PayPalScriptProvider>
    </ClientOnly>
  );
}

module.exports = HomePage;
