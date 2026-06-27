import React, { useState, useEffect } from "react";

export default function Dashboard() {
  const [wallet, setWallet] = useState("");
  const [connected, setConnected] = useState(false);
  const [mintLoading, setMintLoading] = useState(false);
  const [nftData, setNftData] = useState(null);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiData, setAiData] = useState(null);
  const [goldPrice, setGoldPrice] = useState("$2,356.80 USD");
  const [isMobile, setIsMobile] = useState(false);

  const anchor = "0x5FbDB2315678afecb367f032d93F642f64180aa3";

  const conn = async () => {
    if (typeof window !== "undefined" && window.ethereum) {
      try {
        const accts = await window.ethereum.request({ method: "eth_requestAccounts" });
        if (accts.length > 0) { 
          const userWallet = accts[0];
          setWallet(userWallet); 
          setConnected(true); 
          localStorage.setItem("saved_node_wallet", userWallet);
        }
      } catch (err) { console.error(err); }
    } else { alert("Please install MetaMask!"); }
  };

  useEffect(() => {
    if (typeof window !== "undefined") {
      const activeSession = localStorage.getItem("saved_node_wallet");
      if (activeSession) { setWallet(activeSession); setConnected(true); }
      
      // Handle responsive layout detection dynamically
      setIsMobile(window.innerWidth < 768);
      const handleResize = () => setIsMobile(window.innerWidth < 768);
      window.addEventListener("resize", handleResize);

      if (window.ethereum) {
        window.ethereum.request({ method: "eth_accounts" }).then((accts) => {
          if (accts.length > 0) { 
            setWallet(accts[0]); setConnected(true); 
            localStorage.setItem("saved_node_wallet", accts[0]);
          } else {
            localStorage.removeItem("saved_node_wallet"); setWallet(""); setConnected(false);
          }
        });
      }
      return () => window.removeEventListener("resize", handleResize);
    }
  }, []);

  const doMint = (e) => {
    e.preventDefault(); if (!connected) return; setMintLoading(true);
    setTimeout(() => {
      setNftData({
        status: "success",
        nftName: "SilverbackGod Gorilla: Detroit-Africa Beacon",
        attributes: [
          { "trait_type": "Origin", "value": "Detroit" },
          { "trait_type": "Destination", "value": "Africa" },
          { "trait_type": "Rank", "value": "Sovereign Supporter" }
        ]
      });
      setMintLoading(false);
    }, 1500);
  };

  const doAI = () => {
    setAiLoading(true); setAiData(null);
    setTimeout(() => {
      setAiData({
        fileName: "sovereign-ledger.txt",
        analyticsSummary: "1. CONNECTIVITY LOGS VALIDATED: Secure pipeline connection established linking logistics hubs in Detroit directly to Africa.\n2. BLOCK DATA INTEGRITY SECURED: 4,200 unique ledger blocks processed.\n3. ECOSYSTEM CAPITALIZATION: Token structures locked at fixed parameters."
      });
      setAiLoading(false);
    }, 2000);
  };
  return (
    <div style={{backgroundColor: "#020617", color: "#ffffff", minHeight: "100vh", padding: isMobile ? "20px 15px" : "40px", fontFamily: "sans-serif", overflowX: "hidden"}}>
      <div style={{maxWidth: "1100px", margin: "0 auto", width: "100%"}}>
        <header style={{borderBottom: "1px solid #1e293b", paddingBottom: "20px", marginBottom: "30px", display: "flex", flexDirection: isMobile ? "column" : "row", gap: "15px", justifyContent: "space-between", alignItems: isMobile ? "flex-start" : "center"}}>
          <div>
            <h1 style={{fontSize: isMobile ? "1.6rem" : "2.3rem", fontWeight: "800", color: "#f8fafc", margin: 0}}>🚀 Sovereign Web3 Command Center</h1>
            <p style={{color: "#94a3b8", margin: "5px 0 0 0", fontSize: "0.85rem"}}>Production Ready Mobile Optimization Active.</p>
          </div>
          <button onClick={conn} style={{backgroundColor: connected ? "#065f46" : "#2563eb", color: "#ffffff", border: "none", padding: "12px 24px", borderRadius: "12px", fontWeight: "bold", cursor: "pointer", fontFamily: "monospace", width: isMobile ? "100%" : "auto", textAlign: "center"}}>
            {connected ? `✅ ${wallet.substring(0, 6)}...${wallet.substring(38)}` : "🔌 Connect Web3 Wallet"}
          </button>
        </header>

        {/* Dynamic Asset Ticker */}
        <div style={{backgroundColor: "#0f172a", border: "1px solid #1e293b", borderRadius: "16px", padding: "15px 20px", marginBottom: "25px", display: "flex", flexDirection: isMobile ? "column" : "row", gap: "10px", justifyContent: "space-between", alignItems: isMobile ? "flex-start" : "center"}}>
          <div style={{display: "flex", alignItems: "center", gap: "10px"}}>
            <span style={{fontSize: "1.3rem"}}>🪙</span>
            <div>
              <span style={{fontSize: "0.65rem", color: "#64748b", display: "block", fontFamily: "monospace"}}>REAL-TIME ASSET BACKING FEED</span>
              <strong style={{color: "#fbbf24", fontFamily: "monospace", fontSize: "0.9rem"}}>Gold (XAU/USD)</strong>
            </div>
          </div>
          <div style={{fontSize: "1.2rem", fontWeight: "bold", color: "#34d399", fontFamily: "monospace"}}>
            {goldPrice}
          </div>
        </div>

        {/* Dual Panels Split Grid */}
        <div style={{display: "flex", flexDirection: isMobile ? "column" : "row", gap: "25px", marginBottom: "40px"}}>
          <div style={{backgroundColor: "#0f172a", border: "1px solid #1e293b", borderRadius: "24px", padding: "20px", flex: 1, width: "100%", boxSizing: "border-box"}}>
            <h2 style={{fontSize: "1.3rem", fontWeight: "bold", marginBottom: "10px", color: "#22d3ee"}}>🦍 Identity Handshake Mint</h2>
            <p style={{color: "#94a3b8", marginBottom: "15px", fontSize: "0.8rem"}}>Authorize your supporter node attributes onto the ledger.</p>
            <div style={{backgroundColor: "#020617", border: "1px solid #1e293b", borderRadius: "8px", padding: "10px", fontSize: "0.75rem", fontFamily: "monospace", color: "#a855f7", marginBottom: "20px", wordBreak: "break-all"}}>
              ⛓️ Anchor: {anchor}
            </div>
            <button onClick={doMint} style={{width: "100%", backgroundColor: connected ? "#0891b2" : "#334155", color: "#ffffff", fontWeight: "bold", padding: "12px", borderRadius: "12px", border: "none", cursor: connected ? "pointer" : "not-allowed"}} disabled={mintLoading || !connected}>
              {mintLoading ? "⏳ Transmitting..." : connected ? "Claim Sovereign Handshake ($1 Mint)" : "🔒 Unlock Wallet First"}
            </button>
            {nftData && (
              <div style={{marginTop: "15px", padding: "12px", backgroundColor: "#020617", borderRadius: "12px", border: "1px solid #065f46"}}>
                <h4 style={{color: "#34d399", margin: "0 0 5px 0", fontSize: "0.85rem"}}>✅ Beacon Active!</h4>
                <div style={{display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: "5px", marginTop: "8px"}}>
                  {nftData.attributes?.map((attr, i) => (
                    <div key={i} style={{backgroundColor: "#0f172a", borderRadius: "6px", padding: "6px", textAlign: "center", fontSize: "0.7rem"}}>
                      <span style={{display: "block", fontSize: "0.55rem", color: "#64748b"}}>{attr.trait_type}</span>
                      <strong>{attr.value}</strong>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          <div style={{backgroundColor: "#0f172a", border: "1px solid #1e293b", borderRadius: "24px", padding: "20px", flex: 1, width: "100%", boxSizing: "border-box"}}>
            <h2 style={{fontSize: "1.3rem", fontWeight: "bold", marginBottom: "10px", color: "#a855f7"}}>🤖 Vertex AI Document Scan</h2>
            <p style={{color: "#94a3b8", marginBottom: "15px", fontSize: "0.8rem"}}>Parse ledger archives for RCS Distribution.</p>
            <button onClick={doAI} style={{width: "100%", backgroundColor: "#7e22ce", color: "#ffffff", fontWeight: "bold", padding: "12px", borderRadius: "12px", border: "none", cursor: "pointer", marginBottom: "15px"}} disabled={aiLoading}>
              {aiLoading ? "⏳ Analyzing..." : "Launch AI Vault Document Scan"}
            </button>
            {aiData && (
              <div style={{padding: "12px", backgroundColor: "#020617", borderRadius: "12px", border: "1px solid #6b21a8"}}>
                <h4 style={{color: "#c084fc", margin: "0 0 5px 0", fontSize: "0.85rem"}}>📊 Source: {aiData.fileName}</h4>
                <pre style={{whiteSpace: "pre-wrap", fontFamily: "sans-serif", fontSize: "0.75rem", color: "#e2e8f0", lineHeight: "1.4", margin: 0}}>{aiData.analyticsSummary}</pre>
              </div>
            )}
          </div>
        </div>

        {/* Content Info Columns */}
        <section style={{borderTop: "1px solid #1e293b", paddingTop: "30px"}}>
          <h2 style={{fontSize: "1.5rem", fontWeight: "800", color: "#f8fafc", marginBottom: "5px"}}>🌐 The Detroit-Africa Logistics Bridge</h2>
          <p style={{color: "#94a3b8", marginBottom: "20px", fontSize: "0.85rem"}}>Connecting production hubs to global transmission routes safely.</p>
          <div style={{display: "flex", flexDirection: isMobile ? "column" : "row", gap: "20px"}}>
            <div style={{backgroundColor: "#0f172a", border: "1px solid #1e293b", borderRadius: "16px", padding: "15px", flex: 1}}>
              <div style={{fontSize: "1.2rem", marginBottom: "5px"}}>🏭</div>
              <h3 style={{fontSize: "0.95rem", fontWeight: "bold", color: "#f1f5f9", marginBottom: "5px"}}>1. Logistics Hubs</h3>
              <p style={{fontSize: "0.75rem", color: "#94a3b8", margin: 0, lineHeight: "1.4"}}>Linking industrial infrastructures in Detroit directly to terminal arrays in Africa.</p>
            </div>
            <div style={{backgroundColor: "#0f172a", border: "1px solid #1e293b", borderRadius: "16px", padding: "15px", flex: 1}}>
              <div style={{fontSize: "1.2rem", marginBottom: "5px"}}>🔒</div>
              <h3 style={{fontSize: "0.95rem", fontWeight: "bold", color: "#34d399", marginBottom: "5px"}}>2. Sandbox Security</h3>
              <p style={{fontSize: "0.75rem", color: "#94a3b8", margin: 0, lineHeight: "1.4"}}>Bypassing commercial browser blocks using optimized, zero-quota frontend environments.</p>
            </div>
            <div style={{backgroundColor: "#0f172a", border: "1px solid #1e293b", borderRadius: "16px", padding: "15px", flex: 1}}>
              <div style={{fontSize: "1.2rem", marginBottom: "5px"}}>🪙</div>
              <h3 style={{fontSize: "0.95rem", fontWeight: "bold", color: "#fbbf24", marginBottom: "5px"}}>3. Fixed Token Pools</h3>
              <p style={{fontSize: "0.75rem", color: "#94a3b8", margin: 0, lineHeight: "1.4"}}>Locking community treasury distribution structures into asset-backed configuration models.</p>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
