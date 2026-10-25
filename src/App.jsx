import React from "react";
import { ConnectButton } from "@rainbow-me/rainbowkit";
import SovereignMiningCard from "./components/SovereignMiningCard";
import SovereignAncestryCard from "./components/SovereignAncestryCard";
import SovereignFeed from "./components/SovereignFeed";
import SovereignSettings from "./components/SovereignSettings";
import SupplyChainHub from "./components/SupplyChainHub";

export default function App() {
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
        
        {/* 🚀 Production Web3 Connect Button Rail */}
        <ConnectButton showBalance={false} chainStatus="icon" accountStatus="address" />
      </header>

      <main style={{ 
        display: "grid", 
        gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))", 
        gap: "16px", 
        width: "100%",
        boxSizing: "border-box",
        flex: "1"
      }}>
        <SovereignMiningCard />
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
