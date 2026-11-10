import React, { useState, useEffect, lazy, Suspense } from "react";
import { ConnectButton } from "@rainbow-me/rainbowkit";
import { useAccount } from "wagmi";
import sdk from "@farcaster/miniapp-sdk";
import SovereignAncestryCard from "./components/SovereignAncestryCard";
import SovereignFeed from "./components/SovereignFeed";
import SovereignSettings from "./components/SovereignSettings";
import SupplyChainHub from "./components/SupplyChainHub";
const MerchandiseStore = lazy(() => import("./components/MerchandiseStore"));
const GamingPage = lazy(() => import("./pages/Gaming.jsx"));
import { Web3Backend } from "./api-client";
import SovereignSocialCard from "./components/SovereignSocialCard";
import PuzzleModal from "./components/PuzzleModal";

const BUILDER_CODE_SUFFIX = "62635f6a6738717a7662760b0080218021802180218021802180218021";
const TARGET_CONTRACT = "0x9815Bf34061bd68f77fcf6E624F389b52DD30e7A";

export default function App() {
  const { address } = useAccount();
  const [activeTab, setActiveTab] = useState("merchandise"); // Default to clean merchandise store
  const [fcContext, setFcContext] = useState(null);
  const [surface, setSurface] = useState("browser");

  const [goldBalance, setGoldBalance] = useState(0.00);
  const [tapCount, setTapCount] = useState(0);
  const [isTapping, setIsTapping] = useState(false);
  const [serverStatus, setServerStatus] = useState("Connecting...");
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
          // Fallback if ready action is unsupported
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

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get("open") === "puzzle") {
      setIsPuzzleOpen(true);
      setActiveTab("gaming");
    }
  }, []);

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
      alert("⚠️ Sandbox limit reached. Unlock the Sovereign Pass to continue!");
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
    const castText = `⚡ Syncing Fleet Swarm on @geminidapp!\n\n📡 Node Mesh: Active (${20 + Math.floor(tapCount * 3)} nodes)\n\nExplore Sovereign Hub on Base L2:`;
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

  return (
    <div style={{ background: "#06080d", minHeight: "100vh", color: "#f8fafc", fontFamily: "Inter, system-ui, sans-serif" }}>
      <div style={{ maxWidth: "1280px", margin: "0 auto", padding: "16px", display: "flex", flexDirection: "column" }}>
        
        {/* 🚀 Clean Moving Ticker */}
        <div style={{ background: "rgba(15, 23, 42, 0.7)", border: "1px solid rgba(56, 189, 248, 0.2)", padding: "8px 12px", fontSize: "12px", color: "#38bdf8", overflow: "hidden", whiteSpace: "nowrap", marginBottom: "20px", borderRadius: "8px", backdropFilter: "blur(8px)" }}>
          <div style={{ display: "inline-block", animation: "marquee 25s linear infinite", paddingLeft: "100%" }}>
            ⚡ BASE L2 MAINNET: ACTIVE &bull; OFFICIAL MERCHANDISE STORE &bull; RUNTIME: {surface.toUpperCase()} &bull; DAEMON: {serverStatus} &bull; RCS DISTRIBUTION AND RETAIL, LLC — DETROIT, MI
          </div>
        </div>

        {/* 🛡️ Header Navigation */}
        <header style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "16px", borderBottom: "1px solid rgba(30, 41, 59, 0.8)", paddingBottom: "20px", marginBottom: "24px" }}>
          <div>
            <h1 style={{ color: "#38bdf8", margin: "0 0 4px 0", fontSize: "clamp(1.3rem, 3vw, 1.8rem)", fontWeight: "800", letterSpacing: "-0.02em" }}>
              ⚡ Sovereign Hub &bull; Base L2 Terminal
            </h1>
            <p style={{ margin: 0, fontSize: "13px", color: "#94a3b8" }}>
              {fcContext?.user ? `Connected as @${fcContext.user.username || fcContext.user.fid}` : "Official Merchandise & Web3 Ecosystem"}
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
            <ConnectButton showBalance={false} chainStatus="icon" accountStatus="address" />
          </div>
        </header>

        {/* 🎛️ Clean Section Navigation Tabs */}
        <div style={{ display: "flex", gap: "12px", marginBottom: "24px" }}>
          <button onClick={() => setActiveTab("merchandise")} style={{ flex: 1, padding: "14px", background: activeTab === "merchandise" ? "linear-gradient(135deg, #0284c7, #0369a1)" : "rgba(15, 23, 42, 0.6)", color: "#fff", border: activeTab === "merchandise" ? "1px solid #38bdf8" : "1px solid rgba(30, 41, 59, 0.8)", borderRadius: "10px", cursor: "pointer", fontWeight: "bold", transition: "all 0.2s" }}>
            🛍️ Store & Merchandise
          </button>
          <button onClick={() => setActiveTab("dashboard")} style={{ flex: 1, padding: "14px", background: activeTab === "dashboard" ? "linear-gradient(135deg, #0284c7, #0369a1)" : "rgba(15, 23, 42, 0.6)", color: "#fff", border: activeTab === "dashboard" ? "1px solid #38bdf8" : "1px solid rgba(30, 41, 59, 0.8)", borderRadius: "10px", cursor: "pointer", fontWeight: "bold", transition: "all 0.2s" }}>
            🏛️ Hub Modules
          </button>
          <button onClick={() => setActiveTab("gaming")} style={{ flex: 1, padding: "14px", background: activeTab === "gaming" ? "linear-gradient(135deg, #0284c7, #0369a1)" : "rgba(15, 23, 42, 0.6)", color: "#fff", border: activeTab === "gaming" ? "1px solid #38bdf8" : "1px solid rgba(30, 41, 59, 0.8)", borderRadius: "10px", cursor: "pointer", fontWeight: "bold", transition: "all 0.2s" }}>
            🎮 Fleet Simulator
          </button>
        </div>

        {/* 🎛️ Active Tab Content */}
        {activeTab === "merchandise" && (
          <Suspense fallback={null}><MerchandiseStore /></Suspense>
        )}

        {activeTab === "dashboard" && (
          <main style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))", gap: "20px" }}>
            <SovereignSocialCard fcContext={fcContext} goldBalance={goldBalance} tapCount={tapCount} surface={surface} />
            <SovereignAncestryCard />
            <SupplyChainHub />
            <SovereignFeed />
            <SovereignSettings />
          </main>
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
