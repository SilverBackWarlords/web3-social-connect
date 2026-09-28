import React, { useState, useEffect } from "react";
import SovereignAncestryCard from "./components/SovereignAncestryCard";
import SovereignFeed from "./components/SovereignFeed";
import SovereignSettings from "./components/SovereignSettings";
import SupplyChainHub from "./components/SupplyChainHub";

export default function App() {
  const [account, setAccount] = useState("");
  const [isConnecting, setIsConnecting] = useState(false);

  useEffect(() => {
    if (window.ethereum && window.ethereum.selectedAddress) {
      setAccount(window.ethereum.selectedAddress);
    }
  }, []);

  const connectWallet = async () => {
    if (!window.ethereum) {
      alert("MetaMask or Web3 wallet browser extension is missing!");
      return;
    }
    setIsConnecting(true);
    try {
      const accounts = await window.ethereum.request({ method: "eth_requestAccounts" });
      if (accounts.length > 0) {
        setAccount(accounts[0]);
      }
    } catch (err) {
      console.error("Wallet connection failed:", err);
    } finally {
      setIsConnecting(false);
    }
  };

  const formatAddress = (addr) => `${addr.substring(0, 6)}...${addr.substring(addr.length - 4)}`;

  return (
    <div style={{ background: "#05070a", minHeight: "100vh", padding: "16px", color: "#fff", fontFamily: "sans-serif", boxSizing: "border-box", width: "100%", overflowX: "hidden", display: "flex", flexDirection: "column" }}>
      <header style={{ 
        display: "flex", 
        justifyContent: "space-between", 
        alignItems: "center", 
        flexWrap: "wrap", 
        gap: "12px", 
        borderBottom: "1px solid #1e293b", 
        paddingBottom: "15px", 
        marginBottom: "20px" 
      }}>
        <h1 style={{ color: "#00f0ff", margin: 0, fontSize: "clamp(1.1rem, 4vw, 1.5rem)", fontWeight: "bold" }}>⚡ Web3 Social Connect Dashboard</h1>
        
        <button
          onClick={connectWallet}
          disabled={isConnecting}
          style={{
            background: account ? "#0e2a1f" : "#00f0ff",
            color: account ? "#39ff14" : "#000",
            border: account ? "1px solid #39ff14" : "none",
            padding: "8px 16px",
            borderRadius: "6px",
            fontWeight: "bold",
            cursor: "pointer",
            transition: "all 0.2s ease",
            fontSize: "0.9rem"
          }}
        >
          {isConnecting ? "Connecting..." : account ? `🟢 ${formatAddress(account)}` : "🔗 Connect Wallet"}
        </button>
      </header>

      <main style={{ 
        display: "grid", 
        gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))", 
        gap: "16px", 
        width: "100%",
        boxSizing: "border-box",
        flex: "1"
      }}>
        <SovereignAncestryCard />
        <SupplyChainHub />
        <SovereignFeed />
        <SovereignSettings />
      </main>

      <footer style={{ 
        textAlign: "center", 
        padding: "24px 0", 
        marginTop: "40px", 
        borderTop: "1px solid #1e293b", 
        fontSize: "13px", 
        color: "#94a3b8" 
      }}>
        <p style={{ margin: "0 0 8px 0" }}>&copy; 2026 RCS DISTRIBUTION AND RETAIL, LLC. All rights reserved.</p>
        <p style={{ margin: "0 0 12px 0" }}>Detroit, Michigan | Support & Operations</p>
        <nav>
          <a href="/privacy.html" style={{ color: "#00f0ff", textDecoration: "none", margin: "0 8px" }}>Privacy Policy</a> | 
          <a href="/terms.html" style={{ color: "#00f0ff", textDecoration: "none", margin: "0 8px" }}>Terms of Service</a> | 
          <a href="/refund.html" style={{ color: "#00f0ff", textDecoration: "none", margin: "0 8px" }}>Refund Policy</a>
        </nav>
      </footer>
    </div>
  );
}
