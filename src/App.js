const React = require("react");
const { useEffect, useState } = React;
const sdk = require("@farcaster/frame-sdk").default || require("@farcaster/frame-sdk");

function App() {
  const [activeTab, setActiveTab] = useState("nara");
  const [fcContext, setFcContext] = useState(null);
  const [isLoaded, setIsLoaded] = useState(false);

  useEffect(() => {
    async function initFarcasterSDK() {
      try {
        // Fetch user context from Warpcast/Farcaster host
        const ctx = await sdk.context;
        setFcContext(ctx);

        // Signal to Farcaster client that Mini App is ready to display
        await sdk.actions.ready();
        setIsLoaded(true);
      } catch (err) {
        console.warn("Farcaster SDK initialization fallback:", err);
        setIsLoaded(true);
      }
    }
    initFarcasterSDK();
  }, []);

  return (
    <main style={{ maxWidth: "800px", margin: "0 auto", padding: "20px", fontFamily: "monospace", color: "#e0e0e0" }}>
      {/* Top Banner: RCS Sentinel Node Status */}
      <div style={{ border: "1px solid #00f0ff", padding: "20px", background: "#141414", borderRadius: "8px", marginBottom: "20px" }}>
        <h2 style={{ color: "#00f0ff", marginTop: 0 }}>⚡ RCS Sentinel Node Active</h2>
        <p style={{ margin: "5px 0" }}>
          System status: <strong>Operational</strong> | Connected to <strong>Base Mainnet</strong> & Local MCP Bridge
        </p>
        {fcContext?.user && (
          <p style={{ fontSize: "12px", color: "#00f0ff" }}>
            Authenticated Farcaster User: @{fcContext.user.username || fcContext.user.fid} (FID: {fcContext.user.fid})
          </p>
        )}
      </div>

      {/* Navigation Tabs */}
      <div style={{ display: "flex", gap: "10px", marginBottom: "20px" }}>
        <button
          onClick={() => setActiveTab("nara")}
          style={{
            flex: 1,
            padding: "10px",
            background: activeTab === "nara" ? "#00f0ff" : "#222",
            color: activeTab === "nara" ? "#000" : "#fff",
            border: "1px solid #00f0ff",
            fontWeight: "bold",
            cursor: "pointer",
          }}
        >
          🏛️ NARA Archival Gateway
        </button>
        <button
          onClick={() => setActiveTab("storefront")}
          style={{
            flex: 1,
            padding: "10px",
            background: activeTab === "storefront" ? "#00f0ff" : "#222",
            color: activeTab === "storefront" ? "#000" : "#fff",
            border: "1px solid #00f0ff",
            fontWeight: "bold",
            cursor: "pointer",
          }}
        >
          🛒 Hardware & Storefront
        </button>
      </div>

      {/* Tab 1: NARA Archival Gateway */}
      {activeTab === "nara" && (
        <section style={{ border: "1px solid #333", padding: "20px", background: "#0a0a0a", borderRadius: "8px" }}>
          <h3 style={{ color: "#e5c07b", marginTop: 0 }}>🏛️ NARA Archival Gateway</h3>
          <p style={{ fontSize: "14px", color: "#aaa" }}>
            Access verified historical record indexers, sovereign ledger proofs, and archival data node integrations.
          </p>
          <div style={{ background: "#181818", padding: "15px", borderLeft: "3px solid #e5c07b", marginTop: "15px" }}>
            <code>Archival Status: Online | Indexed Records Syncing...</code>
          </div>
        </section>
      )}

      {/* Tab 2: Hardware & Storefront + HTTP 402 Gate */}
      {activeTab === "storefront" && (
        <section style={{ border: "1px solid #333", padding: "20px", background: "#0a0a0a", borderRadius: "8px" }}>
          <h3 style={{ color: "#00f0ff", marginTop: 0 }}>🛒 Hardware & Storefront</h3>
          <p style={{ fontSize: "14px", color: "#aaa" }}>
            Sovereign node hardware kits, RWA gold tokenization units, and Web3 connection modules.
          </p>

          <div style={{ border: "1px solid #ffb700", padding: "15px", background: "#1a1500", borderRadius: "6px", marginTop: "15px" }}>
            <h4 style={{ color: "#ffb700", margin: "0 0 10px 0" }}>⚡ HTTP 402 Sovereign Minting & Boost Gate</h4>
            <p style={{ fontSize: "12px", color: "#ccc" }}>
              Unlock micro-payments, Base L2 gas fulfillment, and RWA gold tokenization pass.
            </p>
            <button
              style={{
                width: "100%",
                padding: "12px",
                background: "#ffb700",
                color: "#000",
                border: "none",
                fontWeight: "bold",
                borderRadius: "4px",
                cursor: "pointer",
                marginTop: "10px",
              }}
            >
              UNLOCK MINTING PASS ($0.75 Micro-Fee)
            </button>
          </div>
        </section>
      )}
    </main>
  );
}

module.exports = App;
