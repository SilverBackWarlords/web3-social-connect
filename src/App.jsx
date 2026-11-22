import React, { useState, useEffect, lazy, Suspense } from "react";
import { ConnectButton } from "@rainbow-me/rainbowkit";
import { useAccount } from "wagmi";
import MerchandiseStore from "./components/MerchandiseStore";
import { Web3Backend } from "./api-client";

const SovereignSettings = lazy(() => import("./components/SovereignSettings"));
const SovereignTapCard = lazy(() => import("./components/SovereignTapCard"));
const SovereignSocialCard = lazy(() => import("./components/SovereignSocialCard"));
const GamingPage = lazy(() => import("./pages/Gaming.jsx"));
const PuzzleModal = lazy(() => import("./components/PuzzleModal"));

const getSdk = () => import("@farcaster/miniapp-sdk").then((m) => m.default).catch(() => null);
const maybeMiniApp = () =>
  typeof window !== "undefined" && (window.parent !== window || !!window.ReactNativeWebView);

const FARCASTER_APP_URL = "https://warpcast.com/";
const MINI_APP_URL = "https://web3-social-connect.web.app/";

export default function App() {
  const { address } = useAccount();
  const [activeTab, setActiveTab] = useState("merchandise");
  const [fcContext, setFcContext] = useState(null);
  const [surface, setSurface] = useState("browser");

  const [goldBalance, setGoldBalance] = useState(0.0);
  const [tapCount, setTapCount] = useState(0);
  const [serverStatus, setServerStatus] = useState("Connecting...");
  const [isPuzzleOpen, setIsPuzzleOpen] = useState(false);
  const [notifRegistering, setNotifRegistering] = useState(false);
  const [showIdentityRules, setShowIdentityRules] = useState(false);
  const [consentChoice, setConsentChoice] = useState(() => {
    try {
      return localStorage.getItem("rcs_consent_v2");
    } catch {
      return null;
    }
  });

  // Prefer Farcaster fid, else connected wallet (passing null for userFid so server.mjs uses walletAddress)
  const resolvedFid = fcContext?.user?.fid || null;
  const resolvedWallet = address || null;
  const hasIdentity = Boolean(resolvedFid || resolvedWallet);

  useEffect(() => {
    async function initApp() {
      let activeFid = null;
      if (maybeMiniApp()) {
        try {
          const sdk = await getSdk();
          if (sdk && (await sdk.isInMiniApp())) {
            const ctx = await sdk.context;
            if (ctx && ctx.user) {
              setFcContext(ctx);
              setSurface("warpcast");
              if (ctx.user.fid) activeFid = ctx.user.fid;
            }
          }
          if (sdk?.actions?.ready) {
            await sdk.actions.ready().catch(() => {});
          }
        } catch (err) {
          console.warn("MiniApp init fallback:", err);
        }
      }

      try {
        const userIdentifier = activeFid || address;
        if (userIdentifier) {
          const remoteData = await Web3Backend.getUserData(userIdentifier);
          if (remoteData?.success && remoteData?.data) {
            setTapCount(remoteData.data.tapCount || 0);
            setGoldBalance(remoteData.data.goldBalance || 0.0);
          }
        }
      } catch (err) {
        console.warn("Failed to load persistent user state:", err);
      }

      const runHealth = () =>
        Web3Backend.checkHealth()
          .then((data) => setServerStatus(data.status === "ok" ? "Online (Base L2 Active)" : "Degraded"))
          .catch(() => setServerStatus("Offline"));
      if (typeof requestIdleCallback === "function") {
        requestIdleCallback(runHealth, { timeout: 1500 });
      } else {
        setTimeout(runHealth, 250);
      }
    }
    initApp();
  }, [address]);

  useEffect(() => {
    if (consentChoice === "granted" && typeof window.updateConsentMode === "function") {
      window.updateConsentMode(true);
    } else if (consentChoice === "denied" && typeof window.updateConsentMode === "function") {
      window.updateConsentMode(false);
    }
  }, [consentChoice]);

  const handleConsentSelection = (granted) => {
    const value = granted ? "granted" : "denied";
    try {
      localStorage.setItem("rcs_consent_v2", value);
    } catch {}
    setConsentChoice(value);
    if (typeof window.updateConsentMode === "function") {
      window.updateConsentMode(granted);
    }
  };

  useEffect(() => {
    if (hasIdentity) {
      setShowIdentityRules(false);
    }
  }, [hasIdentity]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get("open") === "puzzle") {
      setIsPuzzleOpen(true);
      setActiveTab("gaming");
    }
  }, []);

  const openFarcasterApp = async () => {
    try {
      const sdk = await getSdk();
      if (surface === "warpcast" && sdk?.actions?.openUrl) {
        await sdk.actions.openUrl(FARCASTER_APP_URL);
        return;
      }
    } catch (err) {
      console.warn("Farcaster openUrl fallback:", err);
    }
    window.open(FARCASTER_APP_URL, "_blank", "noopener,noreferrer");
  };

  const handleOpenPuzzle = () => {
    if (!hasIdentity) {
      setShowIdentityRules(true);
      return;
    }
    setIsPuzzleOpen(true);
  };

  const handleEnableNotifications = async () => {
    setNotifRegistering(true);
    try {
      const sdk = await getSdk();
      if (!sdk || !(await sdk.isInMiniApp()) || !sdk.actions?.addFrame) {
        setShowIdentityRules(true);
        alert("⚠️ Push notification permissions must be enabled inside the official Warpcast app frame.");
        return;
      }

      const addResult = await sdk.actions.addFrame();

      if (addResult?.notificationDetails) {
        const backendBase = "https://web3-social-connect.onrender.com";

        const res = await fetch(`${backendBase}/api/notifications/register`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            fid: resolvedFid || 3342325,
            notificationDetails: addResult.notificationDetails,
          }),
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

  const handleShareCast = async () => {
    const castText = `⚡ Syncing Fleet Swarm on @geminidapp!\n\n📡 Node Mesh: Active (${20 + Math.floor(tapCount * 3)} nodes)\n\nExplore Sovereign Hub on Base L2:`;

    try {
      const sdk = await getSdk();
      if (surface === "warpcast" && sdk?.actions?.openUrl) {
        await sdk.actions.openUrl(
          `https://warpcast.com/~/compose?text=${encodeURIComponent(castText)}&embeds[]=${encodeURIComponent(MINI_APP_URL)}`
        );
      } else {
        window.open(
          `https://warpcast.com/~/compose?text=${encodeURIComponent(castText)}&embeds[]=${encodeURIComponent(MINI_APP_URL)}`,
          "_blank"
        );
      }
    } catch (err) {
      console.error("Cast share error:", err);
    }
  };

  return (
    <div
      style={{
        background: "#06080d",
        minHeight: "100vh",
        color: "#f8fafc",
        fontFamily: "Inter, system-ui, sans-serif",
        display: "flex",
        flexDirection: "column",
      }}
    >
      <div
        style={{
          maxWidth: "1280px",
          width: "100%",
          margin: "0 auto",
          padding: "16px",
          display: "flex",
          flexDirection: "column",
          flex: 1,
          boxSizing: "border-box",
        }}
      >
        {/* 🚀 Clean Moving Ticker (High Contrast) */}
        <div
          style={{
            background: "#0f172a",
            border: "1px solid rgba(56, 189, 248, 0.3)",
            padding: "8px 12px",
            fontSize: "12px",
            color: "#7dd3fc",
            overflow: "hidden",
            whiteSpace: "nowrap",
            marginBottom: "20px",
            borderRadius: "8px",
            minHeight: "34px",
            boxSizing: "border-box",
          }}
        >
          <div style={{ display: "inline-block", animation: "marquee 25s linear infinite", paddingLeft: "100%" }}>
            ⚡ BASE L2 MAINNET: ACTIVE &bull; OFFICIAL MERCHANDISE STORE &bull; RUNTIME: {surface.toUpperCase()} &bull; DAEMON: {serverStatus} &bull; RCS DISTRIBUTION AND RETAIL, LLC — DETROIT, MI
          </div>
        </div>

        {/* 🛡️ Header Navigation */}
        <header
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            flexWrap: "wrap",
            gap: "16px",
            borderBottom: "1px solid rgba(30, 41, 59, 0.8)",
            paddingBottom: "20px",
            marginBottom: "24px",
            position: "relative",
            zIndex: 10,
          }}
        >
          <div>
            <h1
              style={{
                color: "#38bdf8",
                margin: "0 0 4px 0",
                fontSize: "clamp(1.3rem, 3vw, 1.8rem)",
                fontWeight: "800",
                letterSpacing: "-0.02em",
              }}
            >
              ⚡ Sovereign Hub &bull; Base L2 Terminal
            </h1>
            <p style={{ margin: 0, fontSize: "13px", color: "#94a3b8" }}>
              {fcContext?.user
                ? `Connected as @${fcContext.user.username || fcContext.user.fid}`
                : "Official Merchandise & Web3 Ecosystem — Get the Farcaster app or connect a wallet"}
            </p>
          </div>

          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: "12px",
              flexWrap: "wrap",
              position: "relative",
              zIndex: 20,
            }}
          >
            <button
              type="button"
              onClick={handleEnableNotifications}
              disabled={notifRegistering}
              style={{
                background: "linear-gradient(135deg, #7c3aed, #9333ea)",
                color: "#fff",
                border: "1px solid #c084fc",
                padding: "8px 14px",
                borderRadius: "8px",
                fontSize: "12px",
                fontWeight: "bold",
                cursor: "pointer",
                boxShadow: "0 0 10px rgba(147, 51, 234, 0.3)",
                flexShrink: 0,
              }}
            >
              🔔 Enable Notifications
            </button>

            <button
              type="button"
              onClick={handleOpenPuzzle}
              style={{
                background: "linear-gradient(135deg, #059669, #10b981)",
                color: "#fff",
                border: "1px solid #34d399",
                padding: "8px 14px",
                borderRadius: "8px",
                fontSize: "12px",
                fontWeight: "bold",
                cursor: "pointer",
                boxShadow: "0 0 10px rgba(16, 185, 129, 0.3)",
                flexShrink: 0,
              }}
            >
              🧩 Midday Cipher
            </button>

            {fcContext?.user && (
              <button
                type="button"
                onClick={handleShareCast}
                style={{
                  background: "linear-gradient(135deg, #8a63d2, #6b21a8)",
                  color: "#fff",
                  border: "1px solid #a855f7",
                  padding: "8px 14px",
                  borderRadius: "8px",
                  fontSize: "12px",
                  fontWeight: "bold",
                  cursor: "pointer",
                  boxShadow: "0 0 10px rgba(138, 99, 210, 0.3)",
                  flexShrink: 0,
                }}
              >
                🔮 Share Status
              </button>
            )}

            <div style={{ flexShrink: 0, position: "relative", zIndex: 30 }}>
              <ConnectButton showBalance={false} chainStatus="icon" accountStatus="address" />
            </div>
          </div>
        </header>

        {/* 📜 Quest & Identity Rules Notice for Unconnected Visitors */}
        {(showIdentityRules || !hasIdentity) && (
          <div
            style={{
              background: "rgba(15, 23, 42, 0.9)",
              border: "1px solid rgba(168, 85, 247, 0.55)",
              borderRadius: "12px",
              padding: "16px 20px",
              marginBottom: "24px",
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              flexWrap: "wrap",
              gap: "14px",
            }}
          >
            <div style={{ maxWidth: "820px" }}>
              <strong style={{ color: "#e9d5ff", fontSize: "14px", display: "block", marginBottom: "6px" }}>
                📜 Midday Cipher Rules: Farcaster Account or Connected Wallet Required
              </strong>
              <p style={{ margin: 0, fontSize: "13px", color: "#cbd5e1", lineHeight: 1.5 }}>
                Each daily cipher can be claimed once per Farcaster account or connected wallet to track <strong>+50.00 Sovereign Gold</strong> rewards fairly. Open in <strong>Farcaster / Warpcast</strong> or use <strong>Connect Wallet</strong> in the header above.
              </p>
            </div>
            <div style={{ display: "flex", gap: "10px", alignItems: "center", flexWrap: "wrap" }}>
              <button
                type="button"
                onClick={openFarcasterApp}
                style={{
                  background: "linear-gradient(135deg, #7c3aed, #9333ea)",
                  color: "#fff",
                  border: "1px solid #c084fc",
                  padding: "9px 14px",
                  borderRadius: "8px",
                  fontSize: "12px",
                  fontWeight: "bold",
                  cursor: "pointer",
                  flexShrink: 0,
                }}
              >
                🟣 Get Farcaster App
              </button>
            </div>
          </div>
        )}

        {/* 🎛️ Clean Section Navigation Tabs */}
        <div style={{ display: "flex", gap: "12px", marginBottom: "24px" }}>
          <button
            type="button"
            onClick={() => setActiveTab("merchandise")}
            style={{
              flex: 1,
              padding: "14px",
              background: activeTab === "merchandise" ? "linear-gradient(135deg, #0284c7, #0369a1)" : "rgba(15, 23, 42, 0.6)",
              color: "#fff",
              border: activeTab === "merchandise" ? "1px solid #38bdf8" : "1px solid rgba(30, 41, 59, 0.8)",
              borderRadius: "10px",
              cursor: "pointer",
              fontWeight: "bold",
              transition: "all 0.2s",
            }}
          >
            🛍️ Store & Merchandise
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("dashboard")}
            style={{
              flex: 1,
              padding: "14px",
              background: activeTab === "dashboard" ? "linear-gradient(135deg, #0284c7, #0369a1)" : "rgba(15, 23, 42, 0.6)",
              color: "#fff",
              border: activeTab === "dashboard" ? "1px solid #38bdf8" : "1px solid rgba(30, 41, 59, 0.8)",
              borderRadius: "10px",
              cursor: "pointer",
              fontWeight: "bold",
              transition: "all 0.2s",
            }}
          >
            🏛️ Hub Modules
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("gaming")}
            style={{
              flex: 1,
              padding: "14px",
              background: activeTab === "gaming" ? "linear-gradient(135deg, #0284c7, #0369a1)" : "rgba(15, 23, 42, 0.6)",
              color: "#fff",
              border: activeTab === "gaming" ? "1px solid #38bdf8" : "1px solid rgba(30, 41, 59, 0.8)",
              borderRadius: "10px",
              cursor: "pointer",
              fontWeight: "bold",
              transition: "all 0.2s",
            }}
          >
            🎮 Fleet Simulator
          </button>
        </div>

        {/* 🎛️ Active Tab Content (Stable height & layout containment prevent CLS) */}
        <div style={{ flex: "0 0 auto", minHeight: "650px", contain: "layout style", overflowAnchor: "none" }}>
          {activeTab === "merchandise" && <MerchandiseStore />}

          {activeTab === "dashboard" && (
            <Suspense fallback={<p style={{ color: "#94a3b8" }}>Loading Hub Modules...</p>}>
              <main style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))", gap: "20px" }}>
                <SovereignTapCard
                  fcContext={fcContext}
                  address={address}
                  goldBalance={goldBalance}
                  setGoldBalance={setGoldBalance}
                  tapCount={tapCount}
                  setTapCount={setTapCount}
                />
                <SovereignSocialCard fcContext={fcContext} goldBalance={goldBalance} tapCount={tapCount} surface={surface} />
                <SovereignSettings />
              </main>
            </Suspense>
          )}

          {activeTab === "gaming" && (
            <div
              style={{
                background: "rgba(15, 23, 42, 0.9)",
                padding: "20px",
                borderRadius: "14px",
                border: "1px solid rgba(56, 189, 248, 0.3)",
              }}
            >
              <Suspense fallback={<p style={{ color: "#94a3b8" }}>Loading Simulator...</p>}>
                <GamingPage goldBalance={goldBalance} tapCount={tapCount} />
              </Suspense>
            </div>
          )}
        </div>

        {/* 🧩 Midday Puzzle Overlay Modal */}
        {isPuzzleOpen && (
          <Suspense fallback={null}>
            <PuzzleModal
              isOpen={isPuzzleOpen}
              onClose={() => setIsPuzzleOpen(false)}
              userFid={resolvedFid}
              userWalletAddress={resolvedWallet}
              onGoldRewarded={(newBalance) => setGoldBalance(newBalance)}
            />
          </Suspense>
        )}


        {/* 🍪 Google Consent Mode v2 Banner */}
        {consentChoice === null && (
          <div
            role="dialog"
            aria-label="Cookie and Privacy Consent"
            style={{
              position: "fixed",
              bottom: "16px",
              left: "16px",
              right: "16px",
              maxWidth: "920px",
              margin: "0 auto",
              background: "rgba(15, 23, 42, 0.97)",
              border: "1px solid rgba(56, 189, 248, 0.45)",
              borderRadius: "12px",
              padding: "14px 18px",
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              flexWrap: "wrap",
              gap: "12px",
              zIndex: 60,
              boxShadow: "0 10px 30px rgba(0, 0, 0, 0.55)",
            }}
          >
            <p style={{ margin: 0, fontSize: "13px", color: "#e2e8f0", flex: "1 1 420px", lineHeight: 1.45 }}>
              We use privacy-safe analytics and optional ad measurement (Google Consent Mode v2) to improve store performance and reward tracking. See our{" "}
              <a href="/privacy.html" target="_blank" rel="noopener noreferrer" style={{ color: "#38bdf8" }}>
                Privacy Policy
              </a>
              .
            </p>
            <div style={{ display: "flex", gap: "10px", flexShrink: 0 }}>
              <button
                type="button"
                onClick={() => handleConsentSelection(false)}
                style={{
                  background: "transparent",
                  color: "#cbd5e1",
                  border: "1px solid #475569",
                  padding: "8px 14px",
                  borderRadius: "8px",
                  fontSize: "12px",
                  fontWeight: "600",
                  cursor: "pointer",
                }}
              >
                Decline Optional
              </button>
              <button
                type="button"
                onClick={() => handleConsentSelection(true)}
                style={{
                  background: "linear-gradient(135deg, #0284c7, #0ea5e9)",
                  color: "#fff",
                  border: "1px solid #38bdf8",
                  padding: "8px 14px",
                  borderRadius: "8px",
                  fontSize: "12px",
                  fontWeight: "bold",
                  cursor: "pointer",
                }}
              >
                Accept All
              </button>
            </div>
          </div>
        )}

        {/* 🏛️ Enterprise Footer (Fixed minHeight + WCAG AA Contrast) */}
        <footer
          style={{
            textAlign: "center",
            padding: "40px 0 20px 0",
            marginTop: "40px",
            minHeight: "110px",
            boxSizing: "border-box",
            borderTop: "1px solid rgba(30, 41, 59, 0.8)",
            fontSize: "13px",
            color: "#94a3b8",
          }}
        >
          <div style={{ display: "flex", justifyContent: "center", gap: "24px", marginBottom: "14px", flexWrap: "wrap" }}>
            <a href="/terms.html" target="_blank" rel="noopener noreferrer" style={{ color: "#38bdf8", textDecoration: "none" }}>
              Terms of Service
            </a>
            <span style={{ color: "#475569" }}>&bull;</span>
            <a href="/privacy.html" target="_blank" rel="noopener noreferrer" style={{ color: "#38bdf8", textDecoration: "none" }}>
              Privacy Policy
            </a>
            <span style={{ color: "#475569" }}>&bull;</span>
            <a href="/refund.html" target="_blank" rel="noopener noreferrer" style={{ color: "#38bdf8", textDecoration: "none" }}>
              Refund Policy
            </a>
            <span style={{ color: "#475569" }}>&bull;</span>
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
