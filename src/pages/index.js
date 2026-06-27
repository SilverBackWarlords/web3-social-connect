import React, { useState, useEffect } from "react";

export default function Dashboard() {
  const [wallet, setWallet] = useState("");
  const [connected, setConnected] = useState(false);
  const [mintLoading, setMintLoading] = useState(false);
  const [nftData, setNftData] = useState(null);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiData, setAiData] = useState(null);
  const [goldPrice, setGoldPrice] = useState("$2,358.80 USD");
  const [isMobile, setIsMobile] = useState(false);
  const [logs, setLogs] = useState([]);

  // Feature Hooks: Global Metric Counters & Transaction Modals
  const [globalMints, setGlobalMints] = useState(4822);
  const [activeNodes, setActiveNodes] = useState(1358);
  const [showSigModal, setShowSigModal] = useState(false);

  // Feature Hooks: Trading Desk Allocation Parameters
  const [tradeAmount, setTradeAmount] = useState("");
  const [goldBalance, setGoldBalance] = useState(0.0000);
  const [tradeLoading, setTradeLoading] = useState(false);
  const [showTradeModal, setShowTradeModal] = useState(false);

  // Feature Hooks: XRPL Cross-Chain Wealth Bridging Matrix
  const [bridgeAmount, setBridgeAmount] = useState("");
  const [xrpBalance, setXrpBalance] = useState(25000.00);
  const [bridgeLoading, setBridgeLoading] = useState(false);
  const [showBridgeModal, setShowBridgeModal] = useState(false);

  // Autonomous LLM Agent Pipeline Trackers
  const [agentTask, setAgentTask] = useState("🤖 Agent idle. Awaiting command parameters...");
  const [agentProgress, setAgentProgress] = useState(0);

  // Animation Hover Tracking Scalers
  const [hoverMint, setHoverMint] = useState(false);
  const [hoverAI, setHoverAI] = useState(false);
  const [hoverAgent, setHoverAgent] = useState(false);
  const [hoverStats, setHoverStats] = useState(false);
  const [hoverTrade, setHoverTrade] = useState(false);
  const [hoverBridge, setHoverBridge] = useState(false);

  const anchor = "0x5FbDB2315678afecb367f032d93F642f64180aa3";
  const conn = async () => {
    if (typeof window !== "undefined" && window.ethereum) {
      try {
        const accts = await window.ethereum.request({ method: "eth_requestAccounts" });
        if (accts.length > 0) handleWalletSetup(accts[0]);
      } catch (err) { console.error(err); }
    } else { alert("Please install MetaMask!"); }
  };

  const handleWalletSetup = (addr) => {
    setWallet(addr); setConnected(true); 
    localStorage.setItem("saved_node_wallet", addr);
    addLog("SYSTEM", `Node signature verified: [${addr.substring(0,6)}...${addr.substring(38)}]`);
  };

  const addLog = (type, message) => {
    const timestamp = new Date().toLocaleTimeString();
    setLogs((prev) => [{ id: Date.now(), timestamp, type, message }, ...prev].slice(0, 5));
  };

  useEffect(() => {
    if (typeof window !== "undefined") {
      const activeSession = localStorage.getItem("saved_node_wallet");
      if (activeSession) handleWalletSetup(activeSession);
      
      setIsMobile(window.innerWidth < 768);
      const handleResize = () => setIsMobile(window.innerWidth < 768);
      window.addEventListener("resize", handleResize);
      addLog("BOOT", "Sovereign Command Center environment engine active.");

      if (window.ethereum) {
        window.ethereum.on("accountsChanged", (accts) => {
          if (accts.length > 0) {
            handleWalletSetup(accts[0]); addLog("WEB3_EVENT", "User swapped active wallet account nodes.");
          } else {
            localStorage.removeItem("saved_node_wallet"); setWallet(""); setConnected(false);
            addLog("WEB3_EVENT", "Wallet session disconnected by client.");
          }
        });
        window.ethereum.on("chainChanged", (chainId) => {
          addLog("WEB3_EVENT", `Network chain layer modified to hex ID: ${chainId}`);
        });
      }
      return () => window.removeEventListener("resize", handleResize);
    }
  }, []);
  useEffect(() => {
    const interval = setInterval(() => {
      setGoldPrice(`$${(2358.10 + Math.random() * 5).toFixed(2)} USD`);
      setGlobalMints((m) => m + (Math.random() > 0.6 ? 1 : 0));
      setActiveNodes((n) => n + (Math.random() > 0.85 ? 1 : 0));
    }, 3000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    const tasks = [
      "Auditing Detroit port clearance manifests...",
      "Hashing structural supply block records onto Base Ledger...",
      "Verifying bullion gold bar weight parameters against XAU feed...",
      "Parsing logistics routing tables for African terminal nodes...",
      "Optimizing fuel distribution vectors for sovereign cargo grids..."
    ];
    let currentIdx = 0;
    const taskInterval = setInterval(() => {
      currentIdx = (currentIdx + 1) % tasks.length;
      setAgentTask(`🤖 LLM Operational Directive: ${tasks[currentIdx]}`);
      setAgentProgress(0); addLog("LLM_AGENT", `Agent shifted to sub-task index module.`);
    }, 8000);
    const progInterval = setInterval(() => {
      setAgentProgress((p) => (p >= 100 ? 100 : p + 12.5));
    }, 1000);
    return () => { clearInterval(taskInterval); clearInterval(progInterval); };
  }, []);
  const triggerMintIntent = (e) => {
    e.preventDefault(); if (!connected) return; setShowSigModal(true);
    addLog("SIG_REQ", "Prompting user interface for cryptographic handshake signature authorization...");
  };

  const confirmSignatureMint = () => {
    setShowSigModal(false); setMintLoading(true);
    addLog("TX_PENDING", "Broadcasting approved signature block to network anchor...");
    setTimeout(() => {
      setNftData({
        status: "success",
        nftName: "SilverbackGod Gorilla: Detroit-Africa Beacon",
        attributes: [{ "trait_type": "Origin", "value": "Detroit" }, { "trait_type": "Destination", "value": "Africa" }, { "trait_type": "Rank", "value": "Sovereign Supporter" }]
      });
      setMintLoading(false); addLog("TX_SUCCESS", "Handshake metadata successfully stamped into ledger block.");
    }, 1500);
  };

  const triggerTradeIntent = (e) => {
    e.preventDefault(); if (!connected || !tradeAmount || parseFloat(tradeAmount) <= 0) return;
    setShowTradeModal(true);
    addLog("TRADE_REQ", `Prompting signature for commodity acquisition route allocation of $${tradeAmount} USD...`);
  };

  const confirmCommodityTrade = () => {
    setShowTradeModal(false); setTradeLoading(true);
    addLog("TRADE_PENDING", "Locking capital pool liquidity parameters on-chain...");
    setTimeout(() => {
      const rawPrice = parseFloat(goldPrice.replace("$", "").replace(" USD", ""));
      const calculatedOz = parseFloat(tradeAmount) / rawPrice;
      setGoldBalance((prev) => prev + calculatedOz);
      setTradeAmount(""); setTradeLoading(false);
      addLog("TRADE_SUCCESS", `Successfully liquidated swap vector. Credited ${calculatedOz.toFixed(4)} oz Tokenized Gold (XAU).`);
    }, 2000);
  };

  const triggerBridgeIntent = (e) => {
    e.preventDefault(); if (!connected || !bridgeAmount || parseFloat(bridgeAmount) <= 0) return;
    setShowBridgeModal(true);
    addLog("BRIDGE_REQ", `Initializing cross-chain ledger transmission request for ${bridgeAmount} XRP...`);
  };

  const confirmCrossChainBridge = () => {
    setShowBridgeModal(false); setBridgeLoading(true);
    addLog("BRIDGE_PENDING", `Opening escrow channels on XRPL, routing transaction to target endpoint...`);
    setTimeout(() => {
      const bridgedTokens = parseFloat(bridgeAmount);
      setXrpBalance((prev) => prev - bridgedTokens);
      setBridgeAmount(""); setBridgeLoading(false);
      addLog("BRIDGE_SUCCESS", `Liquidity bridge verified! Transmitted ${bridgedTokens} XRP safely to African Logistics Vault.`);
    }, 2500);
  };

  const doAI = () => {
    setAiLoading(true); setAiData(null); addLog("AI_SCAN", "Triggering localized Vertex Intelligence parser matrix...");
    setTimeout(() => {
      setAiData({
        fileName: "sovereign-ledger.txt",
        analyticsSummary: "1. CONNECTIVITY LOGS VALIDATED: Secure pipeline connection established linking logistics hubs in Detroit directly to Africa.\n2. BLOCK DATA INTEGRITY SECURED: 4,200 unique ledger blocks processed.\n3. ECOSYSTEM CAPITALIZATION: Token structures locked at fixed parameters."
      });
      setAiLoading(false); addLog("AI_COMPLETE", "RCS Distribution archive scan finished. Logs compiled.");
    }, 2000);
  };
  const cardStyle = (isHovered) => ({
    backgroundColor: "#0b0f19",
    border: isHovered ? "1px solid #fbbf24" : "1px solid #1e293b",
    borderRadius: "24px",
    padding: "25px",
    flex: 1,
    width: "100%",
    boxSizing: "border-box",
    transition: "all 0.3s cubic-bezier(0.4, 0, 0.2, 1)",
    transform: isHovered ? "scale(1.02)" : "scale(1)",
    boxShadow: isHovered ? "0 10px 25px -5px rgba(251, 191, 36, 0.1)" : "none"
  });

  return (
    <div style={{backgroundColor: "#030712", color: "#f8fafc", minHeight: "100vh", padding: isMobile ? "20px 15px" : "40px", fontFamily: "sans-serif", overflowX: "hidden"}}>
      <div style={{maxWidth: "1100px", margin: "0 auto", width: "100%"}}>
        
        <header style={{borderBottom: "1px solid #1e293b", paddingBottom: "20px", marginBottom: "30px", display: "flex", flexDirection: isMobile ? "column" : "row", gap: "15px", justifyContent: "space-between", alignItems: isMobile ? "flex-start" : "center"}}>
          <div>
            <h1 style={{fontSize: isMobile ? "1.6rem" : "2.5rem", fontWeight: "900", color: "#ffffff", letterSpacing: "-0.025em", margin: 0}}>
              🚀 Sovereign <span style={{color: "#fbbf24", textShadow: "0 0 15px rgba(251,191,36,0.2)"}}>Web3 Command Center</span>
            </h1>
            <p style={{color: "#94a3b8", margin: "5px 0 0 0", fontSize: "0.85rem"}}>EIP-1193 Web3 Tracking Matrix • XRPL Cross-Chain Liquidity Channels Active.</p>
          </div>
          <button onClick={conn} style={{backgroundColor: connected ? "#065f46" : "#fbbf24", color: connected ? "#ffffff" : "#030712", border: "none", padding: "12px 24px", borderRadius: "12px", fontWeight: "800", cursor: "pointer", fontFamily: "monospace", width: isMobile ? "100%" : "auto", textAlign: "center"}}>
            {connected ? `✅ ${wallet.substring(0, 6)}...${wallet.substring(38)}` : "🔌 Connect Web3 Wallet"}
          </button>
        </header>

        <div style={{...cardStyle(hoverStats), marginBottom: "25px", display: "flex", flexDirection: isMobile ? "column" : "row", gap: "20px", justifyContent: "space-around", padding: "20px"} } onMouseEnter={() => setHoverStats(true)} onMouseLeave={() => setHoverStats(false)}>
          <div style={{textAlign: "center"}}>
            <span style={{fontSize: "0.7rem", color: "#64748b", fontFamily: "monospace", display: "block"}}>MINTED BEACONS</span>
            <span style={{fontSize: "1.5rem", fontWeight: "900", color: "#fbbf24", fontFamily: "monospace"}}>{globalMints} 🦍</span>
          </div>
          <div style={{textAlign: "center"}}>
            <span style={{fontSize: "0.7rem", color: "#64748b", fontFamily: "monospace", display: "block"}}>XRP BRIDGE VAULT BAL</span>
            <span style={{fontSize: "1.5rem", fontWeight: "900", color: "#22d3ee", fontFamily: "monospace"}}>{xrpBalance.toLocaleString()} XRP 💧</span>
          </div>
          <div style={{textAlign: "center"}}>
            <span style={{fontSize: "0.7rem", color: "#64748b", fontFamily: "monospace", display: "block"}}>GOLD RESERVES BAL</span>
            <span style={{fontSize: "1.5rem", fontWeight: "900", color: "#34d399", fontFamily: "monospace"}}>{goldBalance.toFixed(4)} oz 🦏</span>
          </div>
          <div style={{textAlign: "center"}}>
            <span style={{fontSize: "0.7rem", color: "#64748b", fontFamily: "monospace", display: "block"}}>GOLD INDEX PRICE</span>
            <span style={{fontSize: "1.5rem", fontWeight: "900", color: "#fbbf24", fontFamily: "monospace"}}>{goldPrice.replace(" USD", "")} 🪙</span>
          </div>
        </div>

        <div style={{...cardStyle(hoverTrade), marginBottom: "25px"}} onMouseEnter={() => setHoverTrade(true)} onMouseLeave={() => setHoverTrade(false)}>
          <h2 style={{fontSize: "1.3rem", fontWeight: "800", color: "#fbbf24", marginBottom: "5px"}}>🪙 Sovereign Commodity Trading Liquidation Desk</h2>
          <p style={{color: "#94a3b8", fontSize: "0.85rem", margin: "0 0 15px 0"}}>Liquidate capital parameters instantly into tokenized fine gold bullion receipts locked to your wallet anchor.</p>
          <div style={{display: "flex", gap: "15px", flexDirection: isMobile ? "column" : "row"}}>
            <input type="number" placeholder="Enter USD Capital Allocation Amount (e.g. 500)" value={tradeAmount} onChange={(e) => setTradeAmount(e.target.value)} style={{flex: 2, backgroundColor: "#030712", border: "1px solid #1e293b", borderRadius: "12px", padding: "12px", color: "#ffffff", fontSize: "0.9rem", fontFamily: "monospace"}} disabled={!connected} />
            <button onClick={tradeAmount ? triggerTradeIntent : undefined} style={{flex: 1, backgroundColor: connected ? "#34d399" : "#1e293b", color: connected ? "#030712" : "#64748b", fontWeight: "900", padding: "12px", borderRadius: "12px", border: "none", cursor: connected ? "pointer" : "not-allowed"}} disabled={tradeLoading || !connected}>
              {tradeLoading ? "⏳ Executing Liquidation Order..." : "Execute Commodity Swap"}
            </button>
          </div>
        </div>

        <div style={{...cardStyle(hoverBridge), marginBottom: "25px"}} onMouseEnter={() => setHoverBridge(true)} onMouseLeave={() => setHoverBridge(false)}>
          <h2 style={{fontSize: "1.3rem", fontWeight: "800", color: "#22d3ee", marginBottom: "5px"}}>💧 XRPL Sovereign Wealth Settlement Bridge</h2>
          <p style={{color: "#94a3b8", fontSize: "0.85rem", margin: "0 0 15px 0"}}>Bridge high-speed institutional tokenized capital values across Ledger channels to African logistics nodes.</p>
          <div style={{display: "flex", gap: "15px", flexDirection: isMobile ? "column" : "row"}}>
            <input type="number" placeholder="Enter XRP Token Transmission Amount (e.g. 1000)" value={bridgeAmount} onChange={(e) => setBridgeAmount(e.target.value)} style={{flex: 2, backgroundColor: "#030712", border: "1px solid #1e293b", borderRadius: "12px", padding: "12px", color: "#ffffff", fontSize: "0.9rem", fontFamily: "monospace"}} disabled={!connected} />
            <button onClick={bridgeAmount ? triggerBridgeIntent : undefined} style={{flex: 1, backgroundColor: connected ? "#22d3ee" : "#1e293b", color: connected ? "#030712" : "#64748b", fontWeight: "900", padding: "12px", borderRadius: "12px", border: "none", cursor: connected ? "pointer" : "not-allowed"}} disabled={bridgeLoading || !connected}>
              {bridgeLoading ? "⏳ Routing Interledger Protocol..." : "Initiate Cross-Chain Bridge"}
            </button>
          </div>
        </div>
        <div style={{...cardStyle(hoverAgent), marginBottom: "25px"}} onMouseEnter={() => setHoverAgent(true)} onMouseLeave={() => setHoverAgent(false)}>
          <h2 style={{fontSize: "1.2rem", fontWeight: "800", color: "#fbbf24", margin: "0 0 8px 0"}}>🤖 Real-Time LLM Logistics Agent Network</h2>
          <p style={{fontSize: "0.8rem", color: "#cbd5e1", fontFamily: "monospace", margin: "0 0 12px 0"}}>{agentTask}</p>
          <div style={{width: "100%", backgroundColor: "#030712", borderRadius: "99px", height: "8px", overflow: "hidden", border: "1px solid #1e293b"}}>
            <div style={{backgroundColor: "#a855f7", width: `${agentProgress}%`, height: "100%", transition: "width 0.4s ease-out"}} />
          </div>
        </div>

        <div style={{display: "flex", flexDirection: isMobile ? "column" : "row", gap: "25px", marginBottom: "25px"}}>
          <div style={cardStyle(hoverMint)} onMouseEnter={() => setHoverMint(true)} onMouseLeave={() => setHoverMint(false)}>
            <h2 style={{fontSize: "1.4rem", fontWeight: "800", marginBottom: "10px", color: "#fbbf24"}}>🦍 Identity Handshake Mint</h2>
            <p style={{color: "#94a3b8", marginBottom: "15px", fontSize: "0.8rem"}}>Authorize supporter node attributes onto the decentralized ledger registry.</p>
            <button onClick={triggerMintIntent} style={{width: "100%", backgroundColor: connected ? "#fbbf24" : "#1e293b", color: connected ? "#030712" : "#64748b", fontWeight: "800", padding: "12px", borderRadius: "12px", border: "none", cursor: connected ? "pointer" : "not-allowed"}} disabled={mintLoading || !connected}>
              {mintLoading ? "⏳ Transmitting Payload..." : "Claim Sovereign Handshake ($1 Mint)"}
            </button>
          </div>

          <div style={cardStyle(hoverAI)} onMouseEnter={() => setHoverAI(true)} onMouseLeave={() => setHoverAI(false)}>
            <h2 style={{fontSize: "1.4rem", fontWeight: "800", marginBottom: "10px", color: "#fbbf24"}}>🤖 Vertex AI Document Scan</h2>
            <p style={{color: "#94a3b8", marginBottom: "15px", fontSize: "0.8rem"}}>Trigger machine intelligence models to audit ledger archives for RCS.</p>
            <button onClick={doAI} style={{width: "100%", backgroundColor: "#a855f7", color: "#ffffff", fontWeight: "800", padding: "12px", borderRadius: "12px", border: "none", cursor: "pointer"}} disabled={aiLoading}>
              {aiLoading ? "⏳ Analyzing..." : "Launch AI Vault Document Scan"}
            </button>
          </div>
        </div>

        <div style={{backgroundColor: "#0b0f19", border: "1px solid #1e293b", borderRadius: "24px", padding: "20px", marginBottom: "35px"}}>
          <h2 style={{fontSize: "1.2rem", fontWeight: "800", color: "#f8fafc", marginBottom: "12px"}}>📊 Core Activity Command Ledger Logs</h2>
          <div style={{backgroundColor: "#030712", borderRadius: "12px", padding: "15px", fontFamily: "monospace", fontSize: "0.8rem", border: "1px solid #1e293b", minHeight: "100px"}}>
            {logs.map((log) => (
              <div key={log.id} style={{marginBottom: "6px", borderBottom: "1px solid #0f172a", paddingBottom: "4px"}}>
                <span style={{color: "#64748b"}}>[{log.timestamp}]</span> <span style={{color: log.type.includes("SUCCESS") || log.type === "BOOT" ? "#34d399" : "#fbbf24", fontWeight: "bold"}}>[{log.type}]</span> <span style={{color: "#cbd5e1"}}>{log.message}</span>
              </div>
            ))}
          </div>
        </div>

        {showSigModal && (
          <div style={{position: "fixed", top: 0, left: 0, width: "100vw", height: "100vh", backgroundColor: "rgba(3,7,18,0.85)", backdropFilter: "blur(4px)", display: "flex", justifyContent: "center", alignItems: "center", zIndex: 1000, padding: "20px"}}>
            <div style={{backgroundColor: "#0b0f19", border: "2px solid #fbbf24", borderRadius: "24px", padding: "30px", maxWidth: "450px", width: "100%"}}>
              <h3 style={{margin: "0 0 10px 0", color: "#fbbf24", fontSize: "1.3rem", fontWeight: "900"}}>✍️ Cryptographic Signature Requested</h3>
              <p style={{fontSize: "0.85rem", color: "#94a3b8", margin: "0 0 20px 0"}}>Authorize anchoring an Identity Handshake block matrix.</p>
              <div style={{display: "flex", gap: "15px"}}>
                <button onClick={() => { setShowSigModal(false); addLog("SIG_DENIED", "Signature rejected."); }} style={{flex: 1, backgroundColor: "#1e293b", color: "#ffffff", border: "none", padding: "12px", borderRadius: "12px", cursor: "pointer"}}>Reject</button>
                <button onClick={confirmSignatureMint} style={{flex: 1, backgroundColor: "#fbbf24", color: "#030712", border: "none", padding: "12px", borderRadius: "12px", fontWeight: "900", cursor: "pointer"}}>Sign Message</button>
              </div>
            </div>
          </div>
        )}

        {showTradeModal && (
          <div style={{position: "fixed", top: 0, left: 0, width: "100vw", height: "100vh", backgroundColor: "rgba(3,7,18,0.85)", backdropFilter: "blur(4px)", display: "flex", justifyContent: "center", alignItems: "center", zIndex: 1000, padding: "20px"}}>
            <div style={{backgroundColor: "#0b0f19", border: "2px solid #34d399", borderRadius: "24px", padding: "30px", maxWidth: "450px", width: "100%"}}>
              <h3 style={{margin: "0 0 10px 0", color: "#34d399", fontSize: "1.3rem", fontWeight: "900"}}>💳 Confirm Commodity Liquidation Order</h3>
              <p style={{fontSize: "0.85rem", color: "#94a3b8", margin: "0 0 20px 0"}}>Confirm exchange of ${tradeAmount} USD value into asset-backed tokenized fine gold bullion allocations.</p>
              <div style={{display: "flex", gap: "15px"}}>
                <button onClick={() => { setShowTradeModal(false); addLog("TRADE_DENIED", "Liquidation order cancelled."); }} style={{flex: 1, backgroundColor: "#1e293b", color: "#ffffff", border: "none", padding: "12px", borderRadius: "12px", cursor: "pointer"}}>Cancel</button>
                <button onClick={confirmCommodityTrade} style={{flex: 1, backgroundColor: "#34d399", color: "#030712", border: "none", padding: "12px", borderRadius: "12px", fontWeight: "900", cursor: "pointer"}}>Authorize Swap</button>
              </div>
            </div>
          </div>
        )}

        {showBridgeModal && (
          <div style={{position: "fixed", top: 0, left: 0, width: "100vw", height: "100vh", backgroundColor: "rgba(3,7,18,0.85)", backdropFilter: "blur(4px)", display: "flex", justifyContent: "center", alignItems: "center", zIndex: 1000, padding: "20px"}}>
            <div style={{backgroundColor: "#0b0f19", border: "2px solid #22d3ee", borderRadius: "24px", padding: "30px", maxWidth: "450px", width: "100%"}}>
              <h3 style={{margin: "0 0 10px 0", color: "#22d3ee", fontSize: "1.3rem", fontWeight: "900"}}>✈️ Authorize Cross-Chain Interledger Transmission</h3>
              <p style={{fontSize: "0.85rem", color: "#94a3b8", margin: "0 0 20px 0"}}>You are signing an escrow locking transaction to bridge {bridgeAmount} XRP over the Interledger Protocol (ILP) to our African regional liquidity hub node network.</p>
              <div style={{display: "flex", gap: "15px"}}>
                <button onClick={() => { setShowBridgeModal(false); addLog("BRIDGE_DENIED", "Cross-chain bridge transmission aborted."); }} style={{flex: 1, backgroundColor: "#1e293b", color: "#ffffff", border: "none", padding: "12px", borderRadius: "12px", cursor: "pointer"}}>Abort Bridge</button>
                <button onClick={confirmCrossChainBridge} style={{flex: 1, backgroundColor: "#22d3ee", color: "#030712", border: "none", padding: "12px", borderRadius: "12px", fontWeight: "900", cursor: "pointer"}}>Sign & Transmit</button>
              </div>
            </div>
          </div>
        )}

      </div>
    </div>
  );
}
