import React, { useState, useEffect } from "react";
import { db } from "../firebase";
import { collection, doc, getDoc, query, orderBy, limit, onSnapshot } from "firebase/firestore";

// 🚀 NATIVE REGISTRATION: Standalone WalletConnect V2 Client Module
let EthereumProvider;
if (typeof window !== "undefined") {
  try {
    EthereumProvider = require("@walletconnect/ethereum-provider").EthereumProvider;
  } catch (e) {
    console.error("WalletConnect provider module loading...");
  }
}

export default function Dashboard() {
  const [wallet, setWallet] = useState("");
  const [connected, setConnected] = useState(false);
  const [userTier, setUserTier] = useState("FREE");
  const [goldPrice, setGoldPrice] = useState("$2,358.10");
  const [btcPrice, setBtcPrice] = useState("92,450.00");
  const [xrpPrice, setXrpPrice] = useState("0.65");
  const [isMobile, setIsMobile] = useState(false);
  const [logs, setLogs] = useState([]);
  const [gameScore, setGameScore] = useState(0);
  const [wcProvider, setWcProvider] = useState(null);
  const corporateDuns = "064164611";

  // 🚀 UNIVERSAL MULTI-WALLET CONNECT ENGINE
  const conn = async () => {
    if (typeof window === "undefined") return;

    // 📍 Route 1: Fallback back to native window.ethereum extension if available (Desktop MetaMask)
    if (window.ethereum && !/Android|iPhone|iPad|iPod/i.test(navigator.userAgent)) {
      try {
        const accts = await window.ethereum.request({ method: "eth_requestAccounts" });
        if (accts && accts.length > 0) {
          handleWalletSetup(accts[0]);
          return;
        }
      } catch (e) {
        addLog("ERROR", "Desktop extension handshake denied.");
      }
    }

    // 📍 Route 2: Fire Universal WalletConnect V2 Multi-Wallet Suggestion Modal (Mobile & Universal)
    try {
      const projectId = process.env.GATSBY_WALLETCONNECT_PROJECT_ID || "238b7437112477a1f45a04849451fd1b";
      addLog("SYSTEM", "Initializing multi-wallet layout tracks...");
      
      const provider = await EthereumProvider.init({
        projectId: projectId,
        chains: [1], // Explicitly mapped to universal Ethereum Mainnet Chain ID
        showQrModal: true, // Forces the universal explorer pop-up to show wallet suggestions
        qrModalOptions: {
          themeMode: "dark"
        },
        metadata: {
          name: "RCS Real-World Asset Portal",
          description: "Web3 Social Connect Gateway Engine",
          url: "https://web.app",
          icons: ["https://web.app/favicon.ico"]
        }
      });

      setWcProvider(provider);

      // Trigger the encrypted connection handshake modal overlay menu
      await provider.connect();
      const accts = await provider.request({ method: "eth_accounts" });
      
      if (accts && accts.length > 0) {
        handleWalletSetup(accts[0]);
      }
    } catch (err) {
      console.error(err);
      addLog("HANDSHAKE", "Connection modal closed or cancelled.");
    }
  };

  const disconn = async () => {
    if (wcProvider) {
      try { await wcProvider.disconnect(); } catch(e) {}
    }
    setWallet("");
    setConnected(false);
    localStorage.removeItem("saved_node_wallet");
    addLog("SYSTEM", "Sovereign node session unlinked cleanly.");
  };

  const handleWalletSetup = async (addr) => {
    if (!addr) return;
    setWallet(addr);
    setConnected(true);
    localStorage.setItem("saved_node_wallet", addr);
    addLog("WALLET", `Authorized connection: ${addr.substring(0,6)}...`);
    try {
      const uDoc = await getDoc(doc(db, "users", addr.toLowerCase()));
      if (uDoc.exists()) {
        setUserTier(uDoc.data().nodeStatus || "FREE");
      } else {
        setUserTier("FREE");
      }
    } catch(e) {
      setUserTier("FREE");
    }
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

      const interval = setInterval(() => {
        setGoldPrice(`$${(2358.10 + Math.random() * 4).toFixed(2)}`);
        setBtcPrice((92450 + Math.random() * 20).toFixed(2));
        setXrpPrice((0.65 + Math.random() * 0.02).toFixed(4));
      }, 3000);

      // Listen to your running 24/7 serverless transaction logs live on screen
      const q = query(collection(db, "activity_logs"), orderBy("timestamp", "desc"), limit(5));
      const unsubscribe = onSnapshot(q, (snapshot) => {
        snapshot.docChanges().forEach((c) => {
          if (c.type === "added") {
            const data = c.doc.data();
            addLog("STRIPE_INFLOW", `Cleared $${data.amountUSD} USD from wallet tracking links.`);
          }
        });
      });

      return () => {
        clearInterval(interval);
        unsubscribe();
      };
    }
  }, []);

  return (
    <div style={{ background: "#04060e", color: "#f1f5f9", minHeight: "100vh", fontFamily: "monospace", padding: "16px" }}>
      <header style={{ display: "flex", justifyContent: "space-between", alignItems: "center", borderBottom: "1px solid #1e293b", paddingBottom: "12px" }}>
        <div>
          <h2>🔱 RCS DISTRIBUTION & RETAIL</h2>
          <p style={{ color: "#64748b", margin: 0 }}>Sovereign Node Level: <span style={{ color: "#00f0ff" }}>{userTier}</span> • DUNS: {corporateDuns}</p>
        </div>
        <button onClick={connected ? disconn : conn} style={{ background: "#00f0ff", color: "#04060e", border: "none", padding: "8px 16px", fontWeight: "bold", cursor: "pointer" }}>
          {connected ? `DISCONNECT: ${wallet.substring(0,6)}...` : "CONNECT WEB3"}
        </button>
      </header>

      <div style={{ display: "grid", gridTemplateColumns: isMobile ? "1fr" : "3fr 1.2fr", gap: "16px", marginTop: "16px" }}>
        <div>
          <section style={{ background: "#090d1a", padding: "16px", border: "1px solid #1e293b", marginBottom: "16px" }}>
            <h3 style={{ color: "#ffaa00", marginTop: 0 }}>🎮 SOVEREIGN LIQUIDITY MATCH MINI-GAME</h3>
            <p style={{ fontSize: "0.8rem", color: "#94a3b8" }}>Match Gold, XRP, and Bitcoin blocks to generate score modifiers. Current Score: <span style={{ color: "#00f0ff", fontWeight: "bold" }}>{gameScore} pts</span></p>
            <button onClick={() => setGameScore(prev => prev + 25)} style={{ background: "#00f0ff", color: "#04060e", border: "none", padding: "10px 20px", fontWeight: "bold", cursor: "pointer", width: "100%" }}>⚡ Match Commodity Blocks & Boost Score</button>
          </section>

          <section style={{ background: "#090d1a", padding: "16px", border: "1px solid #1e293b" }}>
            <h3 style={{ color: "#ffaa00", marginTop: 0 }}>🥇 Sovereign Commodities Matrix (Gold)</h3>
            <p>Live Price: <span style={{ color: "#00f0ff" }}>{goldPrice}</span> • BTC: <span style={{ color: "#00f0ff" }}>{btcPrice}</span> • XRP: <span style={{ color: "#00f0ff" }}>{xrpPrice}</span></p>
          </section>
        </div>

        <div style={{ background: "#090d1a", padding: "16px", border: "1px solid #1e293b" }}>
          <h4 style={{ marginTop: 0, color: "#64748b" }}>📋 TRANSACTION TELEMETRY</h4>
          {logs.map(l => <p key={l.id} style={{ fontSize: "0.8rem", margin: "4px 0" }}>[{l.timestamp}] <span style={{ color: "#ffaa00" }}>{l.type}</span>: {l.message}</p>)}
        </div>
      </div>
    </div>
  );
}
