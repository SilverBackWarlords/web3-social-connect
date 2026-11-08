import React, { useState, useEffect, lazy, Suspense } from "react";
import { ConnectButton } from "@rainbow-me/rainbowkit";
import { useAccount } from "wagmi";
import sdk from "@farcaster/miniapp-sdk";
import SovereignAncestryCard from "./components/SovereignAncestryCard";
import SovereignFeed from "./components/SovereignFeed";
import SovereignSettings from "./components/SovereignSettings";
import SupplyChainHub from "./components/SupplyChainHub";
const MerchandiseStore = lazy(() => import("./components/MerchandiseStore"));
import SovereignPassCard from "./components/SovereignPassCard";
const GamingPage = lazy(() => import("./pages/Gaming.jsx"));
import { Web3Backend } from "./api-client";
import SovereignSocialCard from "./components/SovereignSocialCard";
import PuzzleModal from "./components/PuzzleModal";

const BUILDER_CODE_SUFFIX = "62635f6a6738717a7662760b0080218021802180218021802180218021";
const TARGET_CONTRACT = "0x9815Bf34061bd68f77fcf6E624F389b52DD30e7A";

export default function App() {
  const { address } = useAccount();
  const [activeTab, setActiveTab] = useState("dashboard");
  const [fcContext, setFcContext] = useState(null);
  const [surface, setSurface] = useState("browser");

  const [goldBalance, setGoldBalance] = useState(0.00);
  const [tapCount, setTapCount] = useState(0);
  const [isTapping, setIsTapping] = useState(false);
  const [serverStatus, setServerStatus] = useState("Connecting...");
  const [txPending, setTxPending] = useState(false);
  const [txStatus, setTxStatus] = useState(null);
  const [isPuzzleOpen, setIsPuzzleOpen] = useState(false);
  const [notifRegistering, setNotifRegistering] = useState(false);

  const MAX_SANDBOX_CLICKS = 10;

  useEffect(() => {
    async function initApp() {
      let activeFid = 3342325;
      try {
        if (await sdk.isInMiniApp()) {
          const ctx = await sdk.context;
          if (ctx && ctx.user) {
            setFcContext(ctx);
            setSurface("warpcast");
            if (ctx.user.fid) activeFid = ctx.user.fid;
          }
        }
      } catch (err) {
        console.warn("Standard browser environment detected:", err);
        setSurface("browser");
      } finally {
        try {
          await sdk.actions.ready();
        } catch (e) {
          // Fallback if ready action is unsupported in current context
        }
      }

      try {
        const userIdentifier = activeFid || address || "guest_user";
        const remoteData = await Web3Backend.getUserData(userIdentifier);
        if (remoteData?.success && remoteData?.data) {
          setTapCount(remoteData.data.tapCount || 0);
          setGoldBalance(remoteData.data.goldBalance || 0.0);
        }
      } catch (err) {
        console.warn("Failed to load persistent user state:", err);
      }

      Web3Backend.checkHealth()
        .then(data => setServerStatus(data.status === "ok" ? "Online (Base L2 Active)" : "Degraded"))
        .catch(() => setServerStatus("Offline"));
    }
    initApp();
  }, [address]);

  // 🧩 Auto-open Puzzle Modal when deep-linked from Midday Cipher push notification (?open=puzzle)
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get("open") === "puzzle") {
      setIsPuzzleOpen(true);
      setActiveTab("gaming");
    }
  }, []);

  // Explicit User Action: Safe Farcaster Add Frame & Push Notification Permission Guard
  const handleEnableNotifications = async () => {
    setNotifRegistering(true);
    try {
      const inMiniApp = await sdk.isInMiniApp();
      if (!inMiniApp || !sdk.actions?.addFrame) {
        alert("⚠️ Push notification permissions must be enabled inside the official Warpcast app frame.");
        return;
      }

      const addResult = await sdk.actions.addFrame();
      
      if (addResult?.notificationDetails) {
        const backendBase = 'https://web3-social-connect.onrender.com';

        const res = await fetch(`${backendBase}/api/notifications/register`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            fid: fcContext?.user?.fid || 3342325,
            notificationDetails: addResult.notificationDetails
          })
        });

        const data = await res.json();
        if (data.success) {
          alert("🔔 Success! Push notifications registered for Sovereign updates.");
        } else {
          alert("⚠️ Token received but registration failed: " + (data.error || "Unknown error"));
        }
      } else {
        alert("⚠️ Notification prompt was dismissed or already added.");
      }
    } catch (err) {
      console.warn("Farcaster notification registration error:", err);
      alert("⚠️ Notification prompt error: " + (err.message || "Action not supported in this frame context."));
    } finally {
      setNotifRegistering(false);
    }
  };

  const handleTapAction = async () => {
    if (tapCount >= MAX_SANDBOX_CLICKS) {
      alert("⚠️ Sandbox limit reached (Max 10 clicks = 50g Gold earned). Unlock the Sovereign Pass to continue!");
      return;
    }

    setIsTapping(true);

    try {
      const fid = fcContext?.user?.fid || 3342325;
      const response = await Web3Backend.recordTap(fid, address || "guest_user");
      
      if (response?.success && response?.data) {
        setTapCount(response.data.tapCount);
        setGoldBalance(response.data.goldBalance);
      } else {
        setTapCount(prev => {
          const nextTap = prev + 1;
          setGoldBalance(nextTap * 5.00);
          return nextTap;
        });
      }
    } catch (err) {
      console.error("Tap telemetry error:", err);
    } finally {
      setTimeout(() => setIsTapping(false), 150);
    }
  };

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

  const withTimeout = (promise, ms, label) =>
    Promise.race([
      promise,
      new Promise((_, reject) => setTimeout(() => reject(new Error(`${label} timed out`)), ms)),
    ]);

  const handleOnChainUnlock = async () => {
    try {
      setTxPending(true);
      setTxStatus("Looking for your wallet...");
      let provider = null;
      let source = "";
      const inMiniApp = await sdk.isInMiniApp().catch(() => false);
      if (inMiniApp) {
        provider =
          (await withTimeout(sdk.wallet.getEthereumProvider(), 4000, "Farcaster wallet").catch((e) => {
            console.warn("[unlock]", e.message);
            return null;
          })) ||
          sdk.wallet?.ethProvider ||
          null;
        if (provider) source = "farcaster";
      }
      if (!provider && window.ethereum) {
        provider = window.ethereum;
        source = "browser";
      }
      if (!provider) {
        throw new Error(
          inMiniApp
            ? "Farcaster wallet is unavailable. Update the Farcaster app and try again."
            : "No wallet found. Install MetaMask or open this in Farcaster."
        );
      }
      console.log("[unlock] provider source:", source);
      setTxStatus("Connecting wallet...");
      const accounts = await withTimeout(provider.request({ method: "eth_requestAccounts" }), 60000, "Wallet connection");
      const fromAccount = accounts && accounts[0];
      if (!fromAccount) throw new Error("No accounts available from wallet.");
      const chainId = await provider.request({ method: "eth_chainId" });
      if (Number(chainId) !== 8453) {
        setTxStatus("Switching to Base...");
        await provider.request({ method: "wallet_switchEthereumChain", params: [{ chainId: "0x2105" }] });
      }
      setTxStatus("Confirm transaction in your wallet...");
      const txHash = await provider.request({
        method: "eth_sendTransaction",
        params: [{
          from: fromAccount,
          to: TARGET_CONTRACT,
          value: "0x2A5A058FC2900",
          data: "0x" + BUILDER_CODE_SUFFIX,
        }],
      });
      setTxStatus(`Submitted! Hash: ${txHash.slice(0, 10)}... Verifying on Native Backend...`);
      let verifyData = {};
      for (let i = 0; i < 20; i++) {
        verifyData = await Web3Backend.verifyTx(txHash).catch(() => ({}));
        if (verifyData.verified || verifyData.error || verifyData.reason) break;
        setTxStatus(`⏳ Waiting for confirmations... (${i + 1}/20)`);
        await new Promise((r) => setTimeout(r, 3000));
      }
      setTxStatus(
        verifyData.verified
          ? "✅ Pass Unlocked & Verified on Base L2!"
          : `⚠️ ${verifyData.error || verifyData.reason || verifyData.message || "Not confirmed yet. Check BaseScan."}`
      );
    } catch (err) {
      console.error("Unlock error:", err);
      const msg = err && err.code === 4001 ? "Transaction canceled." : err.message || "Transaction failed.";
      setTxStatus(`❌ ${msg}`);
    } finally {
      setTxPending(false);
    }
  };

  const handleStripeCheckout = async () => {
    try {
      setTxPending(true);
      let targetAddress = address;

      if (!targetAddress && typeof window !== 'undefined' && window.ethereum) {
        try {
          const accounts = await window.ethereum.request({ method: 'eth_accounts' });
          if (accounts && accounts.length > 0) {
            targetAddress = accounts[0];
          }
        } catch (e) {
          console.warn("Could not fetch connected Ethereum accounts:", e);
        }
      }

      if (!targetAddress) {
        const userInput = prompt("Optional: Enter your Base L2 EVM address (0x...) to receive an on-chain receipt, or leave blank to continue as guest:");
        if (userInput && userInput.trim().startsWith("0x") && userInput.trim().length === 42) {
          targetAddress = userInput.trim();
        }
      }

      await Web3Backend.createGoldCheckout("Sovereign Minting Pass ($0.75 Micro-Fee)", 75, targetAddress);
    } catch (err) {
      alert("Stripe Checkout Error: " + err.message);
    } finally {
      setTxPending(false);
    }
  };

  return (
    <div style={{ background: "#06080d", minHeight: "100vh", color: "#f8fafc", fontFamily: "Inter, system-ui, sans-serif" }}>
      <div style={{ maxWidth: "1280px", margin: "0 auto", padding: "16px", display: "flex", flexDirection: "column" }}>
        
        {/* 🚀 Moving Ticker */}
        <div style={{ background: "rgba(15, 23, 42, 0.7)", border: "1px solid rgba(56, 189, 248, 0.2)", padding: "8px 12px", fontSize: "12px", color: "#38bdf8", overflow: "hidden", whiteSpace: "nowrap", marginBottom: "20px", borderRadius: "8px", backdropFilter: "blur(8px)" }}>
          <div style={{ display: "inline-block", animation: "marquee 25s linear infinite", paddingLeft: "100%" }}>
            ⚡ BASE L2 MAINNET: ACTIVE &bull; SPOT GOLD: $2,650/oz &bull; RUNTIME: {surface.toUpperCase()} &bull; DAEMON: {serverStatus} &bull; RCS DISTRIBUTION — DETROIT, MI
          </div>
        </div>

        {/* 🛡️ Header Navigation */}
        <header style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "16px", borderBottom: "1px solid rgba(30, 41, 59, 0.8)", paddingBottom: "20px", marginBottom: "24px" }}>
          <div>
            <h1 style={{ color: "#38bdf8", margin: "0 0 4px 0", fontSize: "clamp(1.3rem, 3vw, 1.8rem)", fontWeight: "800", letterSpacing: "-0.02em" }}>
              ⚡ Sovereign Hub &bull; Base L2 Terminal
            </h1>
            <p style={{ margin: 0, fontSize: "13px", color: "#94a3b8" }}>
              {fcContext?.user ? `Connected as @${fcContext.user.username || fcContext.user.fid}` : "Autonomous Web3 Social Connect & RWA Gold Tokenization"}
            </p>
          </div>
          
          <div style={{ display: "flex", alignItems: "center", gap: "12px", flexWrap: "wrap" }}>
            <button 
              onClick={handleEnableNotifications}
              disabled={notifRegistering}
              style={{ background: "linear-gradient(135deg, #7c3aed, #9333ea)", color: "#fff", border: "1px solid #c084fc", padding: "8px 14px", borderRadius: "8px", fontSize: "12px", fontWeight: "bold", cursor: "pointer", boxShadow: "0 0 10px rgba(147, 51, 234, 0.3)" }}
            >
              🔔 Enable Notifications
            </button>

            <button 
              onClick={() => setIsPuzzleOpen(true)}
              style={{ background: "linear-gradient(135deg, #059669, #10b981)", color: "#fff", border: "1px solid #34d399", padding: "8px 14px", borderRadius: "8px", fontSize: "12px", fontWeight: "bold", cursor: "pointer", boxShadow: "0 0 10px rgba(16, 185, 129, 0.3)" }}
            >
              🧩 Midday Cipher
            </button>

            {fcContext?.user && (
              <button onClick={handleShareCast} style={{ background: "linear-gradient(135deg, #8a63d2, #6b21a8)", color: "#fff", border: "1px solid #a855f7", padding: "8px 14px", borderRadius: "8px", fontSize: "12px", fontWeight: "bold", cursor: "pointer", boxShadow: "0 0 10px rgba(138, 99, 210, 0.3)" }}>
                🔮 Share Status
              </button>
            )}
            <div style={{ background: "rgba(15, 23, 42, 0.8)", border: "1px solid rgba(251, 191, 36, 0.4)", padding: "7px 14px", borderRadius: "8px", fontSize: "13px" }}>
              <span style={{ color: "#fbbf24", fontWeight: "bold" }}>{goldBalance.toFixed(2)}g</span> Gold
            </div>
            <ConnectButton showBalance={false} chainStatus="icon" accountStatus="address" />
          </div>
        </header>

        {/* 🎛️ Section Navigation Tabs */}
        <div style={{ display: "flex", gap: "12px", marginBottom: "24px" }}>
          <button onClick={() => setActiveTab("dashboard")} style={{ flex: 1, padding: "14px", background: activeTab === "dashboard" ? "linear-gradient(135deg, #0284c7, #0369a1)" : "rgba(15, 23, 42, 0.6)", color: "#fff", border: activeTab === "dashboard" ? "1px solid #38bdf8" : "1px solid rgba(30, 41, 59, 0.8)", borderRadius: "10px", cursor: "pointer", fontWeight: "bold", transition: "all 0.2s" }}>
            🏛️ Hub Modules
          </button>
          <button onClick={() => setActiveTab("merchandise")} style={{ flex: 1, padding: "14px", background: activeTab === "merchandise" ? "linear-gradient(135deg, #0284c7, #0369a1)" : "rgba(15, 23, 42, 0.6)", color: "#fff", border: activeTab === "merchandise" ? "1px solid #38bdf8" : "1px solid rgba(30, 41, 59, 0.8)", borderRadius: "10px", cursor: "pointer", fontWeight: "bold", transition: "all 0.2s" }}>
            🛍️ Merchandise
          </button>
          <button onClick={() => setActiveTab("storefront")} style={{ flex: 1, padding: "14px", background: activeTab === "storefront" ? "linear-gradient(135deg, #0284c7, #0369a1)" : "rgba(15, 23, 42, 0.6)", color: "#fff", border: activeTab === "storefront" ? "1px solid #38bdf8" : "1px solid rgba(30, 41, 59, 0.8)", borderRadius: "10px", cursor: "pointer", fontWeight: "bold", transition: "all 0.2s" }}>
            🛒 Gold Storefront
          </button>
          <button onClick={() => setActiveTab("gaming")} style={{ flex: 1, padding: "14px", background: activeTab === "gaming" ? "linear-gradient(135deg, #0284c7, #0369a1)" : "rgba(15, 23, 42, 0.6)", color: "#fff", border: activeTab === "gaming" ? "1px solid #38bdf8" : "1px solid rgba(30, 41, 59, 0.8)", borderRadius: "10px", cursor: "pointer", fontWeight: "bold", transition: "all 0.2s" }}>
            🎮 Fleet Simulator
          </button>
        </div>

        {/* 💳 Payment & Minting Gateway */}
        <div style={{ background: "linear-gradient(135deg, rgba(15, 23, 42, 0.9) 0%, rgba(30, 27, 75, 0.9) 100%)", border: "1px solid rgba(251, 191, 36, 0.3)", borderRadius: "14px", padding: "24px", marginBottom: "24px", textAlign: "center", boxShadow: "0 8px 32px rgba(0, 0, 0, 0.4)", backdropFilter: "blur(12px)" }}>
          <h3 style={{ margin: "0 0 8px 0", color: "#fbbf24", fontSize: "1.1rem" }}>🔒 HTTP 402 Sovereign Minting &amp; Boost Gate</h3>
          <p style={{ margin: "0 0 18px 0", fontSize: "13px", color: "#94a3b8" }}>
            Unlock pass via On-Chain ETH (Base L2) or Credit Card (Stripe Direct Pay).
          </p>
          
          <div style={{ display: "flex", gap: "14px", justifyContent: "center", flexWrap: "wrap" }}>
            <button onClick={handleOnChainUnlock} disabled={txPending} style={{ background: "linear-gradient(135deg, #00f0ff, #0284c7)", color: "#06080d", border: "none", padding: "12px 24px", fontWeight: "800", borderRadius: "8px", cursor: "pointer", transition: "transform 0.1s ease" }}>
              ⚡ Base L2 On-Chain ($0.75 ETH)
            </button>
            <button onClick={handleStripeCheckout} disabled={txPending} style={{ background: "linear-gradient(135deg, #fbbf24, #d97706)", color: "#06080d", border: "none", padding: "12px 24px", fontWeight: "800", borderRadius: "8px", cursor: "pointer", transition: "transform 0.1s ease" }}>
              💳 Stripe Direct Pay ($0.75)
            </button>
          </div>

          {txStatus && <p style={{ fontSize: "12px", color: "#38bdf8", marginTop: "14px", margin: "14px 0 0 0" }}>{txStatus}</p>}
        </div>

        {/* ⛏️ Tap-to-Earn Terminal */}
        <div style={{ background: "rgba(15, 23, 42, 0.8)", border: "1px solid rgba(56, 189, 248, 0.25)", borderRadius: "14px", padding: "24px", marginBottom: "28px", textAlign: "center", backdropFilter: "blur(8px)" }}>
          <h3 style={{ margin: "0 0 12px 0", color: "#38bdf8" }}>🧪 Tap-to-Earn Rewards</h3>
          <button onClick={handleTapAction} disabled={tapCount >= MAX_SANDBOX_CLICKS} style={{ background: tapCount >= MAX_SANDBOX_CLICKS ? "#334155" : (isTapping ? "#38bdf8" : "linear-gradient(135deg, #0284c7, #0369a1)"), color: "#fff", border: "1px solid #38bdf850", padding: "14px 32px", fontWeight: "800", borderRadius: "10px", cursor: "pointer", fontSize: "14px" }}>
            {tapCount >= MAX_SANDBOX_CLICKS ? "🔒 MAX TAPS REACHED (50.00g)" : `⛏️ TAP TO EARN GOLD (${tapCount}/${MAX_SANDBOX_CLICKS})`}
          </button>
        </div>

        {/* 🎛️ Main Active Tab Views */}
        {activeTab === "dashboard" && (
          <main style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))", gap: "20px" }}>
            <SovereignPassCard address={address} surface={surface} onPassUnlocked={() => setGoldBalance(prev => prev + 50)} />
            <SovereignSocialCard fcContext={fcContext} goldBalance={goldBalance} tapCount={tapCount} surface={surface} />
            <SovereignAncestryCard />
            <SupplyChainHub />
            <SovereignFeed />
            <SovereignSettings />
          </main>
        )}

        {activeTab === "merchandise" && (
          <Suspense fallback={null}><MerchandiseStore /></Suspense>
        )}

        {activeTab === "storefront" && (
          <div style={{ background: "rgba(15, 23, 42, 0.9)", padding: "28px", borderRadius: "14px", border: "1px solid rgba(251, 191, 36, 0.3)" }}>
            <h2 style={{ color: "#fbbf24", margin: "0 0 12px 0" }}>Physical Gold Bullion (1 Gram)</h2>
            <p style={{ color: "#94a3b8", marginBottom: "20px" }}>Certified pure 1g gold bullion bar with NARA supply chain verification.</p>
            <button onClick={() => Web3Backend.createGoldCheckout("Certified 1g Gold Bullion", 7500)} style={{ background: "linear-gradient(135deg, #fbbf24, #d97706)", color: "#000", border: "none", padding: "14px 28px", fontSize: "15px", fontWeight: "800", borderRadius: "8px", cursor: "pointer" }}>
              Buy 1g Pure Gold Bar ($75.00)
            </button>
          </div>
        )}

        {activeTab === "gaming" && (
          <div style={{ background: "rgba(15, 23, 42, 0.9)", padding: "20px", borderRadius: "14px", border: "1px solid rgba(56, 189, 248, 0.3)" }}>
            <Suspense fallback={null}><GamingPage goldBalance={goldBalance} tapCount={tapCount} /></Suspense>
          </div>
        )}

        {/* 🧩 Midday Puzzle Overlay Modal */}
        <PuzzleModal
          isOpen={isPuzzleOpen}
          onClose={() => setIsPuzzleOpen(false)}
          userFid={fcContext?.user?.fid || 3342325}
          userWalletAddress={address}
          onGoldRewarded={(newBalance) => setGoldBalance(newBalance)}
        />

        {/* 🏛️ Enterprise Footer */}
        <footer style={{ textAlign: "center", padding: "40px 0 20px 0", marginTop: "60px", borderTop: "1px solid rgba(30, 41, 59, 0.8)", fontSize: "13px", color: "#64748b" }}>
          <div style={{ display: "flex", justifyContent: "center", gap: "24px", marginBottom: "14px", flexWrap: "wrap" }}>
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
            <span style={{ color: "#334155" }}>&bull;</span>
            <a href="/shipping.html" target="_blank" rel="noopener noreferrer" style={{ color: "#38bdf8", textDecoration: "none" }}>
              Shipping Policy
            </a>
          </div>
          <p style={{ margin: 0 }}>&copy; 2026 RCS DISTRIBUTION AND RETAIL, LLC. Detroit, Michigan.</p>
        </footer>
      </div>
    </div>
  );
}
