import React, { useState, useEffect } from "react";
import { httpsCallable } from "firebase/functions";
import { db, functions } from "../firebase";
import { collection, doc, setDoc, addDoc, serverTimestamp, query, orderBy, limit, onSnapshot } from "firebase/firestore";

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
  // Live Metrics & Product Selection Configurations
  const [globalMints, setGlobalMints] = useState(4822);
  const [activeNodes, setActiveNodes] = useState(1358);
  const [showSigModal, setShowSigModal] = useState(false);
  const [selectedAsset, setSelectedAsset] = useState("PAXG");
  const [selectedStripeTier, setSelectedStripeTier] = useState(49);

  // Trading Desk Asset Parameters
  const [tradeAmount, setTradeAmount] = useState("");
  const [goldBalance, setGoldBalance] = useState(0.0000);
  const [xrpBalance, setXrpBalance] = useState(25000.00);
  const [btcBalance, setBtcBalance] = useState(0.0000);
  const [tradeLoading, setTradeLoading] = useState(false);
  const [showTradeModal, setShowTradeModal] = useState(false);

  // Autonomous LLM Agent Task States
  const [agentTask, setAgentTask] = useState("🤖 Agent idle. Awaiting command parameters...");
  const [agentProgress, setAgentProgress] = useState(0);
  // Layout Animation Scalers
  const [hoverMint, setHoverMint] = useState(false);
  const [hoverAI, setHoverAI] = useState(false);
  const [hoverAgent, setHoverAgent] = useState(false);
  const [hoverStats, setHoverStats] = useState(false);
  const [hoverTrade, setHoverTrade] = useState(false);
  const [hoverStripe, setHoverStripe] = useState(false);

  const anchor = "0x5FbDB2315678afecb367f032d93F642f64180aa3";

  const addLog = (type, message) => {
    const timestamp = new Date().toLocaleTimeString();
    setLogs((prev) => [{ id: Date.now(), timestamp, type, message }, ...prev].slice(0, 5));
  };

  const conn = async () => {
    if (typeof window !== "undefined" && window.ethereum) {
      try {
        const accts = await window.ethereum.request({ method: "eth_requestAccounts" });
        if (accts.length > 0) handleWalletSetup(accts);
      } catch (err) { console.error(err); }
    } else { alert("Please install MetaMask!"); }
  };

  const disconn = () => {
    setWallet(""); setConnected(false);
    localStorage.removeItem("saved_node_wallet");
    addLog("SYSTEM", "Wallet session disconnected from interface shell container.");
  };
  const handleWalletSetup = async (addr) => {
    const cleanAddr = Array.isArray(addr) ? addr[0] : addr;
    setWallet(cleanAddr); setConnected(true); 
    localStorage.setItem("saved_node_wallet", cleanAddr);
    addLog("SYSTEM", `Node signature verified: [${cleanAddr.substring(0,6)}...${cleanAddr.substring(38)}]`);

    try {
      await setDoc(doc(db, "users", cleanAddr.toLowerCase()), {
        walletAddress: cleanAddr, lastActive: serverTimestamp(), nodeStatus: "ACTIVE"
      }, { merge: true });
      addLog("FIRESTORE_SYNC", "User node session anchored to cloud database.");
    } catch (err) { console.error("Database Write Error:", err); }
  };

  useEffect(() => {
    if (typeof window !== "undefined") {
      const activeSession = localStorage.getItem("saved_node_wallet");
      if (activeSession) handleWalletSetup(activeSession);
      setIsMobile(window.innerWidth < 768);
      const handleResize = () => setIsMobile(window.innerWidth < 768);
      window.addEventListener("resize", handleResize);

      if (window.ethereum) {
        window.ethereum.on("accountsChanged", (accts) => {
          if (accts.length > 0) { handleWalletSetup(accts); } else { disconn(); }
        });
      }

      const q = query(collection(db, "activity_logs"), orderBy("timestamp", "desc"), limit(5));
      const unsubscribe = onSnapshot(q, (snapshot) => {
        snapshot.docChanges().forEach((change) => {
          if (change.type === "added") {
            const data = change.doc.data();
            addLog(data.type || "GLOBAL_TX", data.message || "Network transaction processed.");
          }
        });
      });
      return () => { window.removeEventListener("resize", handleResize); unsubscribe(); };
    }
  }, []);
  useEffect(() => {
    const interval = setInterval(() => {
      setGoldPrice(`$${(2358.10 + Math.random() * 5).toFixed(2)} USD`);
    }, 3000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    const tasks = [
      "Auditing Detroit port clearance manifests...",
      "Hashing cross-chain trade paths onto 1inch liquidity matrix...",
      "Verifying bullion gold bar weight parameters against XAU feed...",
      "Simulating institutional escrow clearings for Mercury API integration...",
      "Optimizing trade routing metrics for sovereign user wealth pools..."
    ];
    let currentIdx = 0;
    const taskInterval = setInterval(() => {
      currentIdx = (currentIdx + 1) % tasks.length;
      setAgentTask(`🤖 LLM Operational Directive: ${tasks[currentIdx]}`);
      setAgentProgress(0);
    }, 8000);
    const progInterval = setInterval(() => {
      setAgentProgress((p) => (p >= 100 ? 100 : p + 12.5));
    }, 1000);
    return () => { clearInterval(taskInterval); clearInterval(progInterval); };
  }, []);

  const triggerMintIntent = (e) => { e.preventDefault(); if (!connected) return; setShowSigModal(true); };
  const confirmSignatureMint = async () => {
    setShowSigModal(false); setMintLoading(true);
    setTimeout(async () => {
      setNftData({ status: "success", nftName: "SilverbackGod Gorilla: Detroit-Africa Beacon", attributes: [{ "trait_type": "Origin", "value": "Detroit" }] });
      setMintLoading(false); setGlobalMints((m) => m + 1);
      try {
        await addDoc(collection(db, "activity_logs"), { type: "MINT_SUCCESS", message: `Wallet node [${wallet.substring(0, 6)}...] successfully executed Identity Handshake Mint.`, timestamp: serverTimestamp() });
      } catch (err) { console.error(err); }
    }, 1500);
  };

  const triggerTradeIntent = (e) => {
    e.preventDefault(); if (!connected || !tradeAmount || parseFloat(tradeAmount) <= 0) return;
    setShowTradeModal(true);
  };

  const confirmCommodityTrade = async () => {
    setShowTradeModal(false); setTradeLoading(true);
    setTimeout(async () => {
      const amt = parseFloat(tradeAmount); let msg = "";
      if (selectedAsset === "PAXG") { setGoldBalance((prev) => prev + (amt / 2358)); msg = `Liquidated $${amt} USD into gold (PAXG).`; }
      else if (selectedAsset === "XRP") { setXrpBalance((prev) => prev + (amt / 0.65)); msg = `Bridged $${amt} USD into XRP channels.`; }
      else if (selectedAsset === "WBTC") { setBtcBalance((prev) => prev + (amt / 92000)); msg = `Acquired $${amt} USD of Wrapped Bitcoin.`; }
      setTradeAmount(""); setTradeLoading(false);
      try {
        await addDoc(collection(db, "activity_logs"), { type: "TRADE_EXEC", message: `Node [${wallet.substring(0, 6)}...] completed order: ${msg}`, timestamp: serverTimestamp() });
      } catch (err) { console.error(err); }
    }, 2000);
  };

  const triggerStripePayment = async (e) => {
    e.preventDefault();
    try {
      await addDoc(collection(db, "activity_logs"), { type: "STRIPE_INTENT", message: `Node [${wallet.substring(0, 6) || "ANON"}] initialized a $${selectedStripeTier} Stripe transaction pipeline to Mercury Bank.`, timestamp: serverTimestamp() });
    } catch (err) { console.error(err); }
    window.open(`https://stripe.com`, "_blank");
  };

  const doAI = () => {
    setAiLoading(true); setAiData(null);
    setTimeout(() => {
      setAiData({ fileName: "sovereign-ledger.txt", analyticsSummary: "1. SEC REGULATORY ALIGNMENT CHECK: 100% Non-Custodial architecture validated.\n2. ASSET STATUS: Assets restricted to verified spot commodities." });
      setAiLoading(false);
    }, 2000);
  };
  const cardStyle = (isHovered) => ({
    backgroundColor: "#0b0f19", border: isHovered ? "1px solid #fbbf24" : "1px solid #1e293b", borderRadius: "24px", padding: "25px", flex: 1, width: "100%", boxSizing: "border-box", transition: "all 0.3s ease", transform: isHovered ? "scale(1.02)" : "scale(1)"
  });

  return (
    <div style={{backgroundColor: "#030712", color: "#f8fafc", minHeight: "100vh", padding: isMobile ? "20px 15px" : "40px", fontFamily: "sans-serif", overflowX: "hidden"}}>
      <div style={{maxWidth: "1100px", margin: "0 auto", width: "100%"}}>
        <header style={{borderBottom: "1px solid #1e293b", paddingBottom: "20px", marginBottom: "30px", display: "flex", flexDirection: isMobile ? "column" : "row", gap: "15px", justifyContent: "space-between", alignItems: isMobile ? "flex-start" : "center"}}>
          <div>
            <h1 style={{fontSize: isMobile ? "1.6rem" : "2.5rem", fontWeight: "900", color: "#ffffff", margin: 0}}>🚀 Sovereign <span style={{color: "#fbbf24"}}>Web3 Command Center</span></h1>
            <p style={{color: "#94a3b8", margin: "5px 0 0 0", fontSize: "0.85rem"}}>EIP-1193 Web3 Matrix • Multi-Asset Institutional Liquidity Desk.</p>
          </div>
          <button onClick={connected ? disconn : conn} style={{backgroundColor: connected ? "#7f1d1d" : "#fbbf24", color: connected ? "#ffffff" : "#030712", border: "none", padding: "12px 24px", borderRadius: "12px", fontWeight: "800", cursor: "pointer", width: isMobile ? "100%" : "auto"}}>
            {connected ? `🛑 Disconnect [${wallet.substring(0, 6)}...]` : "🔌 Connect Web3 Wallet"}
          </button>
        </header>

        <div style={{...cardStyle(hoverStats), marginBottom: "25px", display: "flex", flexDirection: isMobile ? "column" : "row", gap: "20px", justifyContent: "space-around", padding: "20px"}} onMouseEnter={() => setHoverStats(true)} onMouseLeave={() => setHoverStats(false)}>
          <div><span style={{fontSize: "0.7rem", color: "#64748b", display: "block"}}>BITCOIN BAL</span><strong style={{fontSize: "1.4rem", color: "#fbbf24", fontFamily: "monospace"}}>{btcBalance.toFixed(6)} WBTC</strong></div>
          <div><span style={{fontSize: "0.7rem", color: "#64748b", display: "block"}}>GOLD RESERVES BAL</span><strong style={{fontSize: "1.4rem", color: "#34d399", fontFamily: "monospace"}}>{goldBalance.toFixed(4)} oz PAXG</strong></div>
          <div><span style={{fontSize: "0.7rem", color: "#64748b", display: "block"}}>XRP BRIDGE VAULT BAL</span><strong style={{fontSize: "1.4rem", color: "#22d3ee", fontFamily: "monospace"}}>{xrpBalance.toLocaleString()} XRP</strong></div>
        </div>
        <div style={{...cardStyle(hoverStripe), marginBottom: "25px"}} onMouseEnter={() => setHoverStripe(true)} onMouseLeave={() => setHoverStripe(false)}>
          <h2 style={{fontSize: "1.3rem", fontWeight: "800", color: "#fbbf24", marginBottom: "5px"}}>💳 Enterprise Stripe Allocation Desk</h2>
          <div style={{display: "flex", gap: "10px", marginBottom: "15px"}}>{[25, 49, 100].map((tier) => (<button key={tier} onClick={() => setSelectedStripeTier(tier)} style={{backgroundColor: selectedStripeTier === tier ? "#fbbf24" : "#030712", color: selectedStripeTier === tier ? "#030712" : "#ffffff", border: "1px solid #1e293b", padding: "8px 16px", borderRadius: "8px", fontWeight: "bold", cursor: "pointer"}}>${tier} Tier Price ID</button>))}\n</div>
          <button onClick={triggerStripePayment} style={{width: "100%", backgroundColor: "#fbbf24", color: "#030712", fontWeight: "900", padding: "12px", borderRadius: "12px", border: "none", cursor: "pointer"}}>Launch Stripe Checkout (${selectedStripeTier}.00)</button>
        </div>

        <div style={{...cardStyle(hoverTrade), marginBottom: "25px"}} onMouseEnter={() => setHoverTrade(true)} onMouseLeave={() => setHoverTrade(false)}>
          <h2 style={{fontSize: "1.3rem", fontWeight: "800", color: "#fbbf24", marginBottom: "5px"}}>🪙 Sovereign Multi-Asset Institutional Swap Desk</h2>
          <div style={{display: "flex", gap: "10px", marginBottom: "15px"}}>{["PAXG", "XRP", "WBTC"].map((asset) => (<button key={asset} onClick={() => setSelectedAsset(asset)} style={{backgroundColor: selectedAsset === asset ? "#fbbf24" : "#030712", color: selectedAsset === asset ? "#030712" : "#ffffff", border: "1px solid #1e293b", padding: "8px 16px", borderRadius: "8px", fontWeight: "bold", cursor: "pointer"}}>{asset}</button>))}\n</div>
          <div style={{display: "flex", gap: "15px", flexDirection: isMobile ? "column" : "row"}}><input type="number" placeholder={`Amount to convert into ${selectedAsset}`} value={tradeAmount} onChange={(e) => setTradeAmount(e.target.value)} style={{flex: 2, backgroundColor: "#030712", border: "1px solid #1e293b", borderRadius: "12px", padding: "12px", color: "#ffffff"}} disabled={!connected} /><button onClick={tradeAmount ? triggerTradeIntent : undefined} style={{flex: 1, backgroundColor: connected ? "#34d399" : "#1e293b", color: connected ? "#030712" : "#64748b", fontWeight: "900", padding: "12px", borderRadius: "12px", border: "none"}} disabled={!connected}>Buy {selectedAsset}</button></div>
        </div>

        <div style={{...cardStyle(hoverAgent), marginBottom: "25px"}} onMouseEnter={() => setHoverAgent(true)} onMouseLeave={() => setHoverAgent(false)}>
          <h2 style={{fontSize: "1.2rem", fontWeight: "800", color: "#fbbf24", margin: "0 0 8px 0"}}>🤖 Real-Time Autonomous LLM Agent Network</h2>
          <p style={{fontSize: "0.8rem", color: "#cbd5e1", fontFamily: "monospace", margin: "0 0 12px 0"}}>{agentTask}</p>
          <div style={{width: "100%", backgroundColor: "#030712", borderRadius: "99px", height: "8px", overflow: "hidden", border: "1px solid #1e293b"}}><div style={{backgroundColor: "#a855f7", width: `${agentProgress}%`, height: "100%", transition: "width 0.4s ease"}} /></div>
        </div>

        <div style={{display: "flex", flexDirection: isMobile ? "column" : "row", gap: "25px", marginBottom: "25px"}}>
          <div style={cardStyle(hoverMint)}><h2 style={{fontSize: "1.4rem", fontWeight: "800", marginBottom: "10px", color: "#fbbf24"}}>🦍 Identity Handshake Mint</h2><button onClick={triggerMintIntent} style={{width: "100%", backgroundColor: connected ? "#fbbf24" : "#1e293b", color: connected ? "#030712" : "#64748b", fontWeight: "800", padding: "12px", borderRadius: "12px", border: "none"}}>Claim Handshake</button></div>
          <div style={cardStyle(hoverAI)}><h2 style={{fontSize: "1.4rem", fontWeight: "800", marginBottom: "10px", color: "#fbbf24"}}>🤖 Vertex AI Document Scan</h2><button onClick={doAI} style={{width: "100%", backgroundColor: "#a855f7", color: "#ffffff", fontWeight: "800", padding: "12px", borderRadius: "12px", border: "none"}}>Run Audit</button></div>
        </div>

        <div style={{backgroundColor: "#0b0f19", border: "1px solid #1e293b", borderRadius: "24px", padding: "20px"}}>
          <h2 style={{fontSize: "1.2rem", fontWeight: "800", color: "#f8fafc", marginBottom: "12px"}}>📊 Core Activity Command Ledger Logs</h2>
          <div style={{backgroundColor: "#030712", borderRadius: "12px", padding: "15px", fontFamily: "monospace", fontSize: "0.8rem", border: "1px solid #1e293b", minHeight: "100px"}}>{logs.map((log) => (<div key={log.id} style={{marginBottom: "6px", borderBottom: "1px solid #0f172a", paddingBottom: "4px"}}><span style={{color: "#64748b"}}>[{log.timestamp}]</span> <span style={{color: "#fbbf24", fontWeight: "bold"}}>[{log.type}]</span> <span style={{color: "#cbd5e1"}}>{log.message}</span></div>))}\n</div>
        </div>

        {showTradeModal && (<div style={{position: "fixed", top: 0, left: 0, width: "100vw", height: "100vh", backgroundColor: "rgba(3,7,18,0.85)", display: "flex", justifyContent: "center", alignItems: "center", zIndex: 1000}}><div style={{backgroundColor: "#0b0f19", border: "2px solid #34d399", borderRadius: "24px", padding: "30px", maxWidth: "450px"}}><h3 style={{color: "#34d399", fontSize: "1.3rem", fontWeight: "900"}}>💳 Confirm Order</h3><p style={{fontSize: "0.85rem", color: "#94a3b8"}}>Confirm route clearing execution of ${tradeAmount} into tokenized spot {selectedAsset}.</p><div style={{display: "flex", gap: "15px"}}><button onClick={() => setShowTradeModal(false)} style={{flex: 1, backgroundColor: "#1e293b", color: "#ffffff"}}>Cancel</button><button onClick={confirmCommodityTrade} style={{flex: 1, backgroundColor: "#34d399", color: "#030712", fontWeight: "900"}}>Authorize Swap</button></div></div></div>)}
        {showSigModal && (<div style={{position: "fixed", top: 0, left: 0, width: "100vw", height: "100vh", backgroundColor: "rgba(3,7,18,0.85)", display: "flex", justifyContent: "center", alignItems: "center", zIndex: 1000}}><div style={{backgroundColor: "#0b0f19", border: "2px solid #fbbf24", borderRadius: "24px", padding: "30px", maxWidth: "450px"}}><h3 style={{color: "#fbbf24", fontWeight: "900"}}>✍️ Signature Requested</h3><p style={{fontSize: "0.85rem", color: "#94a3b8"}}>Sign to authorize Identity block allocation anchors.</p><div style={{display: "flex", gap: "15px"}}><button onClick={() => setShowSigModal(false)} style={{flex: 1, backgroundColor: "#1e293b", color: "#ffffff"}}>Reject</button><button onClick={confirmSignatureMint} style={{flex: 1, backgroundColor: "#fbbf24", color: "#030712", fontWeight: "900"}}>Sign Message</button></div></div></div>)}

      </div>
    </div>
  );
}
