const React = require("react");
const { useState, useEffect } = React;

function BaseTelemetryCard() {
  const [blockHeight, setBlockHeight] = useState("FETCHING...");
  const [latticeStatus, setLatticeStatus] = useState("CONNECTING");

  useEffect(() => {
    async function queryBaseNetworkNode() {
      // 🛰️ SWAPPED TO THE OFFICIAL INFRASTRUCTURE ROUTE FOR MAXIMUM STABILITY
      const rpcEndpoint = "https://base.org";
      const queryPayload = { jsonrpc: "2.0", method: "eth_blockNumber", params: [], id: 1 };

      try {
        const response = await fetch(rpcEndpoint, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(queryPayload)
        });

        if (response.ok) {
          const resultData = await response.json();
          if (resultData.result) {
            const decimalHeight = parseInt(resultData.result, 16);
            setBlockHeight(decimalHeight.toLocaleString());
            setLatticeStatus("SECURE_LATTICE_ONLINE");
            return;
          }
        }
        setLatticeStatus("LATENCY_DEGRADED");
      } catch (error) {
        setLatticeStatus("CONNECTION_OFFLINE");
      }
    }

    queryBaseNetworkNode();
    const backgroundTimer = setInterval(queryBaseNetworkNode, 12000);
    return () => clearInterval(backgroundTimer);
  }, []);

  return React.createElement(
    "div",
    {
      style: {
        background: "#0a0b0d",
        border: "1px solid #1e2229",
        borderRadius: "8px",
        padding: "24px",
        maxWidth: "400px",
        margin: "20px auto",
        fontFamily: "monospace"
      }
    },
    React.createElement(
      "div",
      { style: { display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "16px" } },
      React.createElement("span", { style: { color: "#848e9c", fontSize: "12px" } }, "🛰️ TELEMETRY BROKER"),
      React.createElement(
        "span",
        {
          style: {
            fontSize: "11px",
            fontWeight: "bold",
            padding: "4px 8px",
            borderRadius: "4px",
            background: latticeStatus === "SECURE_LATTICE_ONLINE" ? "#03a66d20" : "#e6494920",
            color: latticeStatus === "SECURE_LATTICE_ONLINE" ? "#03a66d" : "#e64949"
          }
        },
        latticeStatus
      )
    ),
    React.createElement(
      "div",
      { style: { marginBottom: "4px" } },
      React.createElement("span", { style: { color: "#848e9c", fontSize: "12px" } }, "BASE RPC BLOCK HEIGHT")
    ),
    React.createElement(
      "div",
      { style: { color: "#ffffff", fontSize: "32px", fontWeight: "bold", letterSpacing: "-1px" } },
      blockHeight
    )
  );
}

export default BaseTelemetryCard;
