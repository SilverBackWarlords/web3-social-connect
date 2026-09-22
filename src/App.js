const React = require("react");

function App() {
  return (
    <main style={{ maxWidth: "800px", margin: "0 auto", padding: "20px", fontFamily: "monospace", color: "#e0e0e0" }}>
      <div style={{ border: "1px solid #00f0ff", padding: "20px", background: "#141414" }}>
        <h2 style={{ color: "#00f0ff" }}>RCS Sentinel Node Active</h2>
        <p>System status: Operational. Connected to Base Mainnet & Local MCP Bridge.</p>
        <p style={{ fontSize: "12px", color: "#888", marginTop: "15px" }}>
          Use the tabs above to switch between the Hardware & Storefront or NARA Archival Gateway.
        </p>
      </div>
    </main>
  );
}

module.exports = App;
