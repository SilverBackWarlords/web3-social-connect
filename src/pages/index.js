const React = require("react");
const { useState } = React;
const { PayPalScriptProvider } = require("@paypal/react-paypal-js");
const App = require("../App");
const ClientOnly = require("../components/ClientOnly");
const MerchandiseStore = require("../components/MerchandiseStore").default || require("../components/MerchandiseStore");

function HomePage() {
  const [activeTab, setActiveTab] = useState("app");
  const [naraQuery, setNaraQuery] = useState("");
  const [naraResults, setNaraResults] = useState(null);
  const [loading, setLoading] = useState(false);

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
              🛍️ MERCHANDISE STORE
            </button>
            <button 
              onClick={() => setActiveTab("web3")}
              style={{ flex: 1, padding: "10px", background: activeTab === "web3" ? "#00f0ff" : "#1a1a1a", color: activeTab === "web3" ? "#000" : "#fff", border: "none", cursor: "pointer", fontWeight: "bold", fontSize: "11px" }}>
              📜 NARA & EAS ATTESTATIONS
            </button>
          </div>

          {/* Tab 1: Full RCS Sentinel Application */}
          {activeTab === "app" && <App />}

          {/* Tab 2: Sovereign Printful Merchandise Storefront */}
          {activeTab === "store" && (
            <main style={{ maxWidth: "960px", margin: "0 auto", padding: "20px" }}>
              <MerchandiseStore />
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
