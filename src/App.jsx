import React, { useState, useEffect } from "react";
import { ConnectButton } from "@rainbow-me/rainbowkit";
import { useAccount } from "wagmi";
import { sdk } from "@farcaster/miniapp-sdk";
import SovereignAncestryCard from "./components/SovereignAncestryCard";
import SovereignFeed from "./components/SovereignFeed";
import SovereignSettings from "./components/SovereignSettings";
import SupplyChainHub from "./components/SupplyChainHub";

export default function App() {
  const { address, isConnected } = useAccount();
  const [goldBalance, setGoldBalance] = useState(50.00); // Initialized to 50.00g
  const [tapCount, setTapCount] = useState(0);
  const [isTapping, setIsTapping] = useState(false);
  const [serverStatus, setServerStatus] = useState("Connecting...");
  const [isProcessing402, setIsProcessing402] = useState(false);

  const MAX_SANDBOX_CLICKS = 10; // Strict limit on free test sandbox clicks

  // Initialize Farcaster Mini App SDK & check backend health
  useEffect(() => {
    // 1. Dismiss Farcaster Mini App splash screen
    async function initFarcaster() {
      try {
        await sdk.actions.ready();
      } catch (err) {
        console.warn("Farcaster SDK init outside Farcaster client:", err);
      }
    }
    initFarcaster();

    // 2. Check backend health on load
    fetch('/health')
      .then(res => res.json())
      .then(data => setServerStatus(data.status === "ok" ? "Online (Base L2 Connected)" : "Degraded"))
      .catch(() => setServerStatus("Offline"));
  }, []);

  // 🎮 Guest Mode / Test Sandbox Tap Handler (Capped at 10 clicks max)
  const handleGuestTapAction = async () => {
    if (tapCount >= MAX_SANDBOX_CLICKS) {
      alert("⚠️ Sandbox limit reached (Max 10 clicks). Unlock the HTTP 402 Sovereign Minting Pass or connect your wallet to continue mining!");
      return;
    }

    setIsTapping(true);
    try {
      const response = await fetch('/api/tap', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
          walletAddress: address || "guest_sandbox_user",
          fid: 3342325 
        })
      });
      const result = await response.json();
      if (result.success) {
        const newCount = tapCount + 1;
        setTapCount(newCount);
        // Add 0.01g per click up to the 10-click limit
        setGoldBalance(50.00 + (newCount * 0.01));
      }
    } catch (err) {
      console.error("Sandbox tap error:", err);
      const newCount = tapCount + 1;
      if (newCount <= MAX_SANDBOX_CLICKS) {
        setTapCount(newCount);
        setGoldBalance(50.00 + (newCount * 0.01));
      }
    } finally {
      setTimeout(() => setIsTapping(false), 150);
    }
  };

  // 💳 HTTP 402 Micro-Payment & Sovereign Minting Gateway
  const handle402MicroMint = async () => {
    if (!isConnected) {
      alert("⚠️ Please connect your wallet to authorize the HTTP 402 micro-payment session.");
      return;
    }

    setIsProcessing402(true);
    try {
      const response = await fetch("https://web3-social-connect.onrender.com/api/create-checkout-session", {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
          itemName: 'Sovereign Minting Pass (75¢ Micro-Fee)',
          amountInCents: 75,
          walletAddress: address 
        })
      });
      const session = await response.json();
      if (session.url) {
        window.location.href = session.url;
      } else {
        alert("⚠️ Payment gateway session initialization failed.");
      }
    } catch (err) {
      console.error("HTTP 402 Error:", err);
      alert("Network error during micro-payment dispatch.");
    } finally {
      setIsProcessing402(false);
    }
  };

  return (
    <div style={{ background: "#06080d", minHeight: "100vh", padding: "16px", color: "#f8fafc", fontFamily: "Inter, system-ui, sans-serif", boxSizing: "border-box", width: "100%", overflowX: "hidden", display: "flex", flexDirection: "column" }}>
      
      {/* 🚀 Enterprise Moving Ticker / Marquee */}
      <div style={{ background: "#0f172a", borderBottom: "1px solid #1e293b", padding: "8px 0", fontSize: "12px", color: "#38bdf8", overflow: "hidden", whiteSpace: "nowrap", marginBottom: "16px", borderRadius: "4px" }}>
        <div style={{ display: "inline-block", animation: "marquee 25s linear infinite", paddingLeft: "100%" }}>
          ⚡ BASE L2 MAINNET: ACTIVE &bull; GOLD RWA SPOT: $2,650.00/oz &bull; GAS: 0.001 GWEI &bull; SYSTEM STATUS: {serverStatus} &bull; RCS DISTRIBUTION & RETAIL, LLC — DETROIT, MI
        </div>
      </div>

      {/* 🛡️ Enterprise Header */}
      <header style={{ 
        display: "flex", 
        justifyContent: "space-between", 
        alignItems: "center", 
        flexWrap: "wrap", 
        gap: "16px", 
        borderBottom: "1px solid #1e293b", 
        paddingBottom: "18px", 
        marginBottom: "24px" 
      }}>
        <div>
          <h1 style={{ color: "#38bdf8", margin: "0 0 4px 0", fontSize: "clamp(1.2rem, 3vw, 1.8rem)", fontWeight: "800", letterSpacing: "-0.025em" }}>
            ⚡ Sovereign Hub &bull; Base L2 Terminal
          </h1>
          <p style={{ margin: 0, fontSize: "13px", color: "#94a3b8" }}>
            Autonomous Web3 Social Connect &bull; Real-World Asset (RWA) Gold Tokenization
          </p>
        </div>
        
        {/* Wallet Connect & Top-Right Gold Ticker (Starting at 50g) */}
        <div style={{ display: "flex", alignItems: "center", gap: "12px", flexWrap: "wrap" }}>
          <div style={{ background: "#0f172a", border: "1px solid #fbbf2450", padding: "6px 12px", borderRadius: "8px", fontSize: "13px", boxShadow: "0 0 10px rgba(251,191,36,0.15)" }}>
            <span style={{ color: "#fbbf24", fontWeight: "bold" }}>{goldBalance.toFixed(2)}g</span> Sandbox Gold
          </div>
          <ConnectButton showBalance={false} chainStatus="icon" accountStatus="address" />
        </div>
      </header>

      {/* 💳 HTTP 402 Sovereign Minting & Boost Gateway */}
      <div style={{ background: "linear-gradient(135deg, #0f172a 0%, #1e1b4b 100%)", border: "1px solid #fbbf2440", borderRadius: "12px", padding: "20px", marginBottom: "20px", textAlign: "center", boxShadow: "0 4px 20px rgba(0,0,0,0.5)" }}>
        <h3 style={{ margin: "0 0 8px 0", color: "#fbbf24", fontSize: "1.1rem" }}>🔒 HTTP 402 Sovereign Minting &amp; Boost Gate</h3>
        <p style={{ margin: "0 0 16px 0", fontSize: "13px", color: "#94a3b8" }}>
          Initialize a sub-$1 micro-payment or RWA minting pass to capitalize hub operations, secure Base L2 gas fulfillment, and unlock elite staking rewards.
        </p>
        <button 
          onClick={handle402MicroMint}
          style={{
            background: "linear-gradient(135deg, #fbbf24 0%, #d97706 100%)",
            color: "#06080d",
            border: "none",
            padding: "12px 28px",
            fontSize: "15px",
            fontWeight: "bold",
            borderRadius: "8px",
            cursor: "pointer",
            boxShadow: "0 0 15px rgba(251,191,36,0.3)",
            transition: "all 0.15s ease"
          }}
        >
          {isProcessing402 ? "⏳ AUTHORIZING 402 SESSION..." : "⚡ UNLOCK MINTING PASS ($0.75 Micro-Fee)"}
        </button>
        <div style={{ marginTop: "10px", fontSize: "11px", color: "#64748b" }}>
          Protocol: HTTP 402 Payment Required &bull; Settlement via Base L2 / Stripe
        </div>
      </div>

      {/* 🧪 Guest Mode / Test Sandbox Mining Terminal (Capped at 10 Taps) */}
      <div style={{ background: "linear-gradient(135deg, #0f172a 0%, #090d16 100%)", border: "1px solid #38bdf830", borderRadius: "12px", padding: "20px", marginBottom: "24px", textAlign: "center", boxShadow: "0 4px 20px rgba(0,0,0,0.5)" }}>
        <h3 style={{ margin: "0 0 8px 0", color: "#38bdf8", fontSize: "1.05rem" }}>🧪 Guest Mode &amp; Test Sandbox Terminal</h3>
        <p style={{ margin: "0 0 14px 0", fontSize: "13px", color: "#94a3b8" }}>
          Test the tap-to-earn mechanics instantly in guest mode. (Max {MAX_SANDBOX_CLICKS} free taps allowed).
        </p>
        <button 
          onClick={handleGuestTapAction}
          disabled={tapCount >= MAX_SANDBOX_CLICKS}
          style={{
            background: tapCount >= MAX_SANDBOX_CLICKS ? "#334155" : (isTapping ? "#38bdf8" : "linear-gradient(135deg, #00f0ff 0%, #0284c7 100%)"),
            color: tapCount >= MAX_SANDBOX_CLICKS ? "#94a3b8" : "#06080d",
            border: "none",
            padding: "10px 24px",
            fontSize: "14px",
            fontWeight: "bold",
            borderRadius: "8px",
            cursor: tapCount >= MAX_SANDBOX_CLICKS ? "not-allowed" : "pointer",
            boxShadow: tapCount >= MAX_SANDBOX_CLICKS ? "none" : "0 0 12px rgba(0,240,255,0.3)",
            transform: isTapping ? "scale(0.96)" : "scale(1)",
            transition: "all 0.15s ease"
          }}
        >
          {tapCount >= MAX_SANDBOX_CLICKS ? "🔒 SANDBOX LIMIT REACHED (MAX 10)" : (isTapping ? "⛏️ SIMULATING TAP..." : `⛏️ TEST TAP (${tapCount}/${MAX_SANDBOX_CLICKS} Taps)`)}
        </button>
        <div style={{ marginTop: "10px", fontSize: "11px", color: "#64748b" }}>
          Sandbox Taps Recorded: <span style={{ color: "#f8fafc" }}>{tapCount} / {MAX_SANDBOX_CLICKS}</span> &bull; Baseline: <span style={{ color: "#fbbf24" }}>50.00g</span>
        </div>
      </div>

      {/* 🎛️ Main Dashboard Grid */}
      <main style={{ 
        display: "grid", 
        gridTemplateColumns: "repeat(auto-fit, minmax(320px, 1fr))", 
        gap: "20px", 
        width: "100%",
        boxSizing: "border-box",
        flex: "1"
      }}>
        <SovereignAncestryCard />
        <SupplyChainHub />
        <SovereignFeed />
        <SovereignSettings />
      </main>

      {/* 🏛️ Enterprise Footer */}
      <footer style={{ 
        textAlign: "center", 
        padding: "32px 0 16px 0", 
        marginTop: "48px", 
        borderTop: "1px solid #1e293b", 
        fontSize: "13px", 
        color: "#64748b" 
      }}>
        <p style={{ margin: "0 0 8px 0" }}>&copy; 2026 RCS DISTRIBUTION AND RETAIL, LLC. All rights reserved.</p>
        <p style={{ margin: "0 0 12px 0" }}>Detroit, Michigan &bull; Secure Sovereign Node Infrastructure</p>
        <nav>
          <a href="/privacy.html" style={{ color: "#38bdf8", textDecoration: "none", margin: "0 8px" }}>Privacy Policy</a> | 
          <a href="/terms.html" style={{ color: "#38bdf8", textDecoration: "none", margin: "0 8px" }}>Terms of Service</a> | 
          <a href="/refund.html" style={{ color: "#38bdf8", textDecoration: "none", margin: "0 8px" }}>Refund Policy</a>
        </nav>
      </footer>
    </div>
  );
}
