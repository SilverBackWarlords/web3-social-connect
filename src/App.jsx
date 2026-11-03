import React, { useState, useEffect } from "react";
import { ConnectButton } from "@rainbow-me/rainbowkit";
import { useAccount } from "wagmi";
import sdk from "@farcaster/miniapp-sdk";
import SovereignAncestryCard from "./components/SovereignAncestryCard";
import SovereignFeed from "./components/SovereignFeed";
import SovereignSettings from "./components/SovereignSettings";
import SupplyChainHub from "./components/SupplyChainHub";
import GamingPage from "./pages/Gaming.jsx";
import { Web3Backend } from "./api-client";

// Base Mainnet Builder Code Suffix (ERC-8021) & Contract Configuration
const BUILDER_CODE_SUFFIX = "62635f6a6738717a7662760b0080218021802180218021802180218021";
const TARGET_CONTRACT = "0x9815Bf34061bd68f77fcf6E624F389b52DD30e7A";

export default function App() {
  const { address, isConnected } = useAccount();
  const [activeTab, setActiveTab] = useState("dashboard"); // 'dashboard' | 'storefront' | 'gaming'
  const [fcContext, setFcContext] = useState(null);
  const [surface, setSurface] = useState("browser");

  // State initialized to 0.00g gold and 0 taps
  const [goldBalance, setGoldBalance] = useState(0.00);
  const [tapCount, setTapCount] = useState(0);
  const [isTapping, setIsTapping] = useState(false);
  const [serverStatus, setServerStatus] = useState("Connecting...");
  const [txPending, setTxPending] = useState(false);
  const [txStatus, setTxStatus] = useState(null);

  const MAX_SANDBOX_CLICKS = 10;

  useEffect(() => {
    // 1. Initialize Farcaster Mini App SDK Context
    async function initApp() {
      try {
        const ctx = await Promise.race([
          sdk.context,
          new Promise((_, reject) => setTimeout(() => reject("Not in Warpcast"), 1200))
        ]);

        if (ctx && ctx.user) {
          setFcContext(ctx);
          setSurface("warpcast");
          await sdk.actions.ready();
        } else {
          setSurface("browser");
        }
      } catch (err) {
        setSurface("browser");
      }

      // 2. Check Backend Health
      Web3Backend.checkHealth()
        .then(data => setServerStatus(data.status === "ok" ? "Online (Base L2 Active)" : "Degraded"))
        .catch(() => setServerStatus("Offline"));
    }
    initApp();
  }, []);

  // Tap-to-Earn Handler (+5g gold per tap up to 50g total)
  const handleTapAction = async () => {
    if (tapCount >= MAX_SANDBOX_CLICKS) {
      alert("⚠️ Sandbox limit reached (Max 10 clicks = 50g Gold earned). Unlock the Sovereign Pass to continue!");
      return;
    }

    setIsTapping(true);

    // Functional state update guarantees current state value
    setTapCount(prevTap => {
      const newTap = prevTap + 1;
      setGoldBalance(newTap * 5.00); // 1 tap = 5g, 10 taps = 50g
      return newTap;
    });

    try {
      const fid = fcContext?.user?.fid || 3342325;
      await Web3Backend.recordTap(fid, address || "guest_user");
    } catch (err) {
      console.error("Tap telemetry error (UI updated locally):", err);
    } finally {
      setTimeout(() => setIsTapping(false), 150);
    }
  };

  // One-click Farcaster Share Action via SDK
  const handleShareCast = async () => {
    const castText = `⚡ Syncing Fleet Swarm on @geminidapp!\n\n🏆 Gold Balance: ${goldBalance.toFixed(2)}g\n📡 Node Mesh: Active (${20 + Math.floor(tapCount * 3)} nodes)\n\nExplore Sovereign Hub on Base L2:`;
    const targetUrl = "https://web3-social-connect.web.app/";

    try {
      if (surface === "warpcast" && sdk.actions.openUrl) {
        await sdk.actions.openUrl(`https://warpcast.com/~/compose?text=${encodeURIComponent(castText)}&embeds[]=${encodeURIComponent(targetUrl)}`);
      } else {
        window.open(`https://warpcast.com/~/compose?text=${encodeURIComponent(castText)}&embeds[]=${encodeURIComponent(targetUrl)}`, "_blank");
      }
    } catch (err) {
      console.error("Cast share error:", err);
    }
  };

  // Base L2 On-Chain Transaction with ERC-8021 Builder Code Suffix & Backend Verification
  const handleOnChainUnlock = async () => {
    try {
      setTxPending(true);
      setTxStatus("Simulating micro-transaction on Base L2...");

      let fromAccount = address;
      
      if (!fromAccount) {
        if (window.ethereum) {
          const accounts = await window.ethereum.request({ method: 'eth_requestAccounts' });
          fromAccount = accounts[0];
        } else {
          throw new Error("No Web3 provider found. Please connect your wallet.");
        }
      }

      const rawCalldata = "0x" + BUILDER_CODE_SUFFIX;
      setTxStatus("Confirm transaction in your wallet...");

      const provider = window.ethereum;
      if (!provider) throw new Error("Wallet provider not available.");

      const txHash = await provider.request({
        method: 'eth_sendTransaction',
        params: [{
          from: fromAccount,
          to: TARGET_CONTRACT,
          value: '0x2A5A058FC2900', // ~0.00022 ETH ($0.75 USD)
          data: rawCalldata
        }]
      });

      setTxStatus(`Submitted! Hash: ${txHash.slice(0, 10)}... Verifying on Native Backend...`);

      const verifyData = await Web3Backend.verifyTx(txHash, fromAccount);
      if (verifyData.verified) {
        setTxStatus("✅ Pass Unlocked & Verified on Base L2!");
      } else {
        setTxStatus(`⚠️ Transaction pending: ${verifyData.message || 'Confirming on-chain...'}`);
      }
    } catch (err) {
      console.error("Unlock error:", err);
      setTxStatus(`❌ Error: ${err.message || 'Transaction canceled'}`);
      alert(`Error: ${err.message || 'Transaction canceled'}`);
    } finally {
      setTxPending(false);
    }
  };

  // Stripe Micro-Checkout via Native Backend
  const handleStripeCheckout = async () => {
    try {
      setTxPending(true);
      await Web3Backend.createGoldCheckout("Sovereign Minting Pass ($0.75 Micro-Fee)", 75);
    } catch (err) {
      alert("Stripe Checkout Error: " + err.message);
    } finally {
      setTxPending(false);
    }
  };

  return (
    <div style={{ background: "#06080d", minHeight: "100vh", padding: "16px", color: "#f8fafc", fontFamily: "Inter, system-ui, sans-serif", display: "flex", flexDirection: "column" }}>
      
      {/* 🚀 Moving Ticker */}
      <div style={{ background: "#0f172a", borderBottom: "1px solid #1e293b", padding: "8px 0", fontSize: "12px", color: "#38bdf8", overflow: "hidden", whiteSpace: "nowrap", marginBottom: "16px", borderRadius: "4px" }}>
        <div style={{ display: "inline-block", animation: "marquee 25s linear infinite", paddingLeft: "100%" }}>
          ⚡ BASE L2 MAINNET: ACTIVE &bull; SPOT GOLD: $2,650/oz &bull; RUNTIME: {surface.toUpperCase()} &bull; DAEMON: {serverStatus} &bull; RCS DISTRIBUTION — DETROIT, MI
        </div>
      </div>

      {/* 🛡️ Header & Sub-Components Navigation */}
      <header style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "16px", borderBottom: "1px solid #1e293b", paddingBottom: "18px", marginBottom: "24px" }}>
        <div>
          <h1 style={{ color: "#38bdf8", margin: "0 0 4px 0", fontSize: "clamp(1.2rem, 3vw, 1.8rem)", fontWeight: "800" }}>
            ⚡ Sovereign Hub &bull; Base L2 Terminal
          </h1>
          <p style={{ margin: 0, fontSize: "13px", color: "#94a3b8" }}>
            {fcContext?.user ? `Connected as @${fcContext.user.username || fcContext.user.fid}` : "Autonomous Web3 Social Connect & RWA Gold Tokenization"}
          </p>
        </div>
        
        <div style={{ display: "flex", alignItems: "center", gap: "12px", flexWrap: "wrap" }}>
          {fcContext?.user && (
            <button onClick={handleShareCast} style={{ background: "#8a63d2", color: "#fff", border: "none", padding: "6px 12px", borderRadius: "8px", fontSize: "12px", fontWeight: "bold", cursor: "pointer" }}>
              🔮 Share Status
            </button>
          )}
          <div style={{ background: "#0f172a", border: "1px solid #fbbf2450", padding: "6px 12px", borderRadius: "8px", fontSize: "13px" }}>
            <span style={{ color: "#fbbf24", fontWeight: "bold" }}>{goldBalance.toFixed(2)}g</span> Gold
          </div>
          <ConnectButton showBalance={false} chainStatus="icon" accountStatus="address" />
        </div>
      </header>

      {/* 🎛️ Navigation Bar for Main Sections */}
      <div style={{ display: "flex", gap: "10px", marginBottom: "20px" }}>
        <button onClick={() => setActiveTab("dashboard")} style={{ flex: 1, padding: "12px", background: activeTab === "dashboard" ? "#0284c7" : "#0f172a", color: "#fff", border: "1px solid #38bdf8", borderRadius: "8px", cursor: "pointer", fontWeight: "bold" }}>
          🏛️ Hub Modules
        </button>
        <button onClick={() => setActiveTab("storefront")} style={{ flex: 1, padding: "12px", background: activeTab === "storefront" ? "#0284c7" : "#0f172a", color: "#fff", border: "1px solid #38bdf8", borderRadius: "8px", cursor: "pointer", fontWeight: "bold" }}>
          🛒 Gold Storefront
        </button>
        <button onClick={() => setActiveTab("gaming")} style={{ flex: 1, padding: "12px", background: activeTab === "gaming" ? "#0284c7" : "#0f172a", color: "#fff", border: "1px solid #38bdf8", borderRadius: "8px", cursor: "pointer", fontWeight: "bold" }}>
          🎮 Fleet Simulator
        </button>
      </div>

      {/* 💳 Gateway Options */}
      <div style={{ background: "linear-gradient(135deg, #0f172a 0%, #1e1b4b 100%)", border: "1px solid #fbbf2440", borderRadius: "12px", padding: "20px", marginBottom: "20px", textAlign: "center" }}>
        <h3 style={{ margin: "0 0 8px 0", color: "#fbbf24" }}>🔒 HTTP 402 Sovereign Minting &amp; Boost Gate</h3>
        <p style={{ margin: "0 0 16px 0", fontSize: "13px", color: "#94a3b8" }}>
          Unlock pass via On-Chain ETH (Base L2) or Credit Card (Stripe Direct Pay).
        </p>
        
        <div style={{ display: "flex", gap: "12px", justifyContent: "center", flexWrap: "wrap" }}>
          <button onClick={handleOnChainUnlock} disabled={txPending} style={{ background: "linear-gradient(135deg, #00f0ff, #0284c7)", color: "#000", border: "none", padding: "12px 20px", fontWeight: "bold", borderRadius: "8px", cursor: "pointer" }}>
            ⚡ Base L2 On-Chain ($0.75 ETH)
          </button>
          <button onClick={handleStripeCheckout} disabled={txPending} style={{ background: "linear-gradient(135deg, #fbbf24, #d97706)", color: "#000", border: "none", padding: "12px 20px", fontWeight: "bold", borderRadius: "8px", cursor: "pointer" }}>
            💳 Stripe Direct Pay ($0.75)
          </button>
        </div>

        {txStatus && <p style={{ fontSize: "12px", color: "#38bdf8", marginTop: "12px" }}>{txStatus}</p>}
      </div>

      {/* ⛏️ Tap-to-Earn Terminal */}
      <div style={{ background: "#0f172a", border: "1px solid #38bdf830", borderRadius: "12px", padding: "20px", marginBottom: "24px", textAlign: "center" }}>
        <h3 style={{ margin: "0 0 8px 0", color: "#38bdf8" }}>🧪 Tap-to-Earn Rewards</h3>
        <button onClick={handleTapAction} disabled={tapCount >= MAX_SANDBOX_CLICKS} style={{ background: tapCount >= MAX_SANDBOX_CLICKS ? "#334155" : (isTapping ? "#38bdf8" : "#0284c7"), color: "#fff", border: "none", padding: "12px 28px", fontWeight: "bold", borderRadius: "8px", cursor: "pointer" }}>
          {tapCount >= MAX_SANDBOX_CLICKS ? "🔒 MAX TAPS REACHED (50.00g)" : `⛏️ TAP TO EARN GOLD (${tapCount}/${MAX_SANDBOX_CLICKS})`}
        </button>
      </div>

      {/* 🎛️ Active View Content */}
      {activeTab === "dashboard" && (
        <main style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(320px, 1fr))", gap: "20px" }}>
          <SovereignAncestryCard />
          <SupplyChainHub />
          <SovereignFeed />
          <SovereignSettings />
        </main>
      )}

      {activeTab === "storefront" && (
        <div style={{ background: "#0f172a", padding: "24px", borderRadius: "12px", border: "1px solid #38bdf850" }}>
          <h2 style={{ color: "#fbbf24" }}>Physical Gold Bullion (1 Gram)</h2>
          <p>Certified pure 1g gold bullion bar with NARA supply chain verification.</p>
          <button onClick={() => Web3Backend.createGoldCheckout("Certified 1g Gold Bullion", 7500)} style={{ background: "#fbbf24", color: "#000", border: "none", padding: "14px 28px", fontSize: "16px", fontWeight: "bold", borderRadius: "8px", cursor: "pointer" }}>
            Buy 1g Pure Gold Bar ($75.00)
          </button>
        </div>
      )}

      {activeTab === "gaming" && (
        <div style={{ background: "#0f172a", padding: "16px", borderRadius: "12px", border: "1px solid #38bdf850" }}>
          <GamingPage goldBalance={goldBalance} tapCount={tapCount} />
        </div>
      )}

      {/* 🏛️ Enterprise Footer */}
      <footer style={{ textAlign: "center", padding: "32px 0 16px 0", marginTop: "48px", borderTop: "1px solid #1e293b", fontSize: "13px", color: "#64748b" }}>
        <div style={{ display: "flex", justifyContent: "center", gap: "20px", marginBottom: "12px", flexWrap: "wrap" }}>
          <a href="/terms.html" target="_blank" rel="noopener noreferrer" style={{ color: "#38bdf8", textDecoration: "none" }}>
            Terms of Service
          </a>
          <span style={{ color: "#334155" }}>&bull;</span>
          <a href="/privacy.html" target="_blank" rel="noopener noreferrer" style={{ color: "#38bdf8", textDecoration: "none" }}>
            Privacy Policy
          </a>
          <span style={{ color: "#334155" }}>&bull;</span>
          <a href="/refund.html" target="_blank" rel="noopener noreferrer" style={{ color: "#38bdf8", textDecoration: "none" }}>
            Refund Policy
          </a>
        </div>
        <p style={{ margin: 0 }}>&copy; 2026 RCS DISTRIBUTION AND RETAIL, LLC. Detroit, Michigan.</p>
      </footer>
    </div>
  );
}
