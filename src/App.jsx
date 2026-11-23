import React, { useState, useEffect, lazy, Suspense } from "react";
import { useAccount, useConnect, useDisconnect } from "wagmi";
import MerchandiseStore from "./components/MerchandiseStore";
import { Web3Backend } from "./api-client";

const SovereignSettings = lazy(() => import("./components/SovereignSettings"));
const SovereignTapCard = lazy(() => import("./components/SovereignTapCard"));
const SovereignSocialCard = lazy(() => import("./components/SovereignSocialCard"));
const GamingPage = lazy(() => import("./pages/Gaming.jsx"));
const PuzzleModal = lazy(() => import("./components/PuzzleModal"));

const getSdk = () =>
  import("@farcaster/miniapp-sdk")
    .then((m) => m.default)
    .catch(() => null);

const maybeMiniApp = () =>
  typeof window !== "undefined" &&
  (window.parent !== window || Boolean(window.ReactNativeWebView));

const FARCASTER_APP_URL = "https://warpcast.com/";
const MINI_APP_URL = "https://web3-social-connect.web.app/";
const BACKEND_BASE = "https://web3-social-connect.onrender.com";

export default function App() {
  const { address, isConnected } = useAccount();
  const { connect, connectors, isPending: isConnecting } = useConnect();
  const { disconnect } = useDisconnect();
  const [walletMenuOpen, setWalletMenuOpen] = useState(false);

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

  const resolvedFid = fcContext?.user?.fid || null;
  const resolvedWallet = address || null;
  const hasIdentity = Boolean(resolvedFid || resolvedWallet);

  useEffect(() => {
    let cancelled = false;

    async function initApp() {
      let activeFid = null;

      if (maybeMiniApp()) {
        try {
          const sdk = await getSdk();
          if (sdk && (await sdk.isInMiniApp())) {
            const ctx = await sdk.context;
            if (!cancelled && ctx?.user) {
              setFcContext(ctx);
              setSurface("warpcast");
              if (ctx.user.fid) {
                activeFid = ctx.user.fid;
              }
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
          if (!cancelled && remoteData?.success && remoteData?.data) {
            setTapCount(remoteData.data.tapCount || 0);
            setGoldBalance(remoteData.data.goldBalance || 0.0);
          }
        }
      } catch (err) {
        console.warn("Failed to load persistent user state:", err);
      }

      const runHealth = () =>
        Web3Backend.checkHealth()
          .then((data) => {
            if (!cancelled) {
              setServerStatus(
                data.status === "ok" ? "Online (Base L2 Active)" : "Degraded"
              );
            }
          })
          .catch(() => {
            if (!cancelled) {
              setServerStatus("Offline");
            }
          });

      setTimeout(runHealth, 3500);
    }

    initApp();
    return () => {
      cancelled = true;
    };
  }, [address]);

  useEffect(() => {
    if (typeof window.updateConsentMode === "function") {
      if (consentChoice === "granted") {
        window.updateConsentMode(true);
      } else if (consentChoice === "denied") {
        window.updateConsentMode(false);
      }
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
    if (isConnected) setWalletMenuOpen(false);
  }, [isConnected]);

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
        alert(
          "⚠️ Push notification permissions must be enabled inside the official Warpcast app frame."
        );
        return;
      }

      const addResult = await sdk.actions.addFrame();
      if (addResult?.notificationDetails) {
        const res = await fetch(`${BACKEND_BASE}/api/notifications/register`, {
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
          alert(
            "⚠️ Token received but registration failed: " +
              (data.error || "Unknown error")
          );
        }
      } else {
        alert("⚠️ Notification prompt was dismissed or already added.");
      }
    } catch (err) {
      console.warn("Farcaster notification registration error:", err);
      alert(
        "⚠️ Notification prompt error: " +
          (err.message || "Action not supported in this frame context.")
      );
    } finally {
      setNotifRegistering(false);
    }
  };

  const handleShareCast = async () => {
    const castText = `⚡ Syncing Fleet Swarm on @geminidapp!\n\n📡 Node Mesh: Active (${
      20 + Math.floor(tapCount * 3)
    } nodes)\n\nExplore Sovereign Store on Base L2:`;
    const composeUrl = `https://warpcast.com/~/compose?text=${encodeURIComponent(
      castText
    )}&embeds[]=${encodeURIComponent(MINI_APP_URL)}`;

    try {
      const sdk = await getSdk();
      if (surface === "warpcast" && sdk?.actions?.openUrl) {
        await sdk.actions.openUrl(composeUrl);
      } else {
        window.open(composeUrl, "_blank", "noopener,noreferrer");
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
        {/* 🛍️ Enterprise Black Friday & Holiday Announcement Bar */}
        <div
          role="region"
          aria-label="Black Friday and Holiday Promotions"
          style={{
            background:
              "linear-gradient(90deg, rgba(14, 165, 233, 0.16) 0%, rgba(15, 23, 42, 0.96) 50%, rgba(56, 189, 248, 0.16) 100%)",
            border: "1px solid rgba(56, 189, 248, 0.45)",
            padding: "10px 16px",
            fontSize: "12.5px",
            color: "#e0f2fe",
            marginBottom: "18px",
            borderRadius: "10px",
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            flexWrap: "wrap",
            gap: "12px",
            boxShadow: "0 8px 24px rgba(2, 132, 199, 0.14)",
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: "10px",
              flexWrap: "wrap",
            }}
          >
            <span
              style={{
                background: "linear-gradient(135deg, #0284c7, #38bdf8)",
                color: "#06080d",
                fontWeight: "800",
                fontSize: "11px",
                letterSpacing: "0.06em",
                textTransform: "uppercase",
                padding: "3px 8px",
                borderRadius: "999px",
              }}
            >
              Black Friday &amp; Holiday Drop
            </span>
            <span style={{ fontWeight: "600", color: "#f8fafc" }}>
              Ready-to-ship sovereign apparel, insulated drinkware &amp; gift
              drops — $5.00 flat US shipping.
            </span>
          </div>

          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: "14px",
              fontSize: "11.5px",
              color: "#94a3b8",
            }}
          >
            <span>RCS Distribution &amp; Retail, LLC</span>
            <span style={{ color: "#38bdf8", fontWeight: "600" }}>
              {serverStatus === "Online (Base L2 Active)"
                ? "Base L2 & Checkout Ready"
                : serverStatus}
            </span>
          </div>
        </div>

        {/* 🛡️ Storefront Header Navigation */}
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
                fontSize: "clamp(1.35rem, 3vw, 1.85rem)",
                fontWeight: "800",
                letterSpacing: "-0.02em",
              }}
            >
              RCS Sovereign Store &bull; Holiday &amp; Black Friday Collection
            </h1>
            <p style={{ margin: 0, fontSize: "13.5px", color: "#cbd5e1" }}>
              {fcContext?.user
                ? `Signed in via Farcaster as @${fcContext.user.username || fcContext.user.fid} — Ready-to-ship merch, apparel & drinkware`
                : "Official ready-to-ship merchandise, apparel & insulated drinkware — Shop direct or connect a Base L2 wallet"}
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
              🔔 Drop Alerts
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
                🔮 Share Cast
              </button>
            )}

            <div style={{ position: "relative", flexShrink: 0, zIndex: 30 }}>
              {isConnected && address ? (
                <div
                  style={{ display: "flex", alignItems: "center", gap: "8px" }}
                >
                  <span
                    style={{
                      background: "rgba(15, 23, 42, 0.9)",
                      color: "#7dd3fc",
                      border: "1px solid rgba(56, 189, 248, 0.45)",
                      padding: "8px 12px",
                      borderRadius: "8px",
                      fontSize: "12px",
                      fontWeight: "bold",
                      fontFamily: "monospace",
                    }}
                  >
                    {`${address.slice(0, 6)}...${address.slice(-4)}`}
                  </span>
                  <button
                    type="button"
                    onClick={() => disconnect()}
                    style={{
                      background: "rgba(30, 41, 59, 0.9)",
                      color: "#e2e8f0",
                      border: "1px solid #475569",
                      padding: "8px 12px",
                      borderRadius: "8px",
                      fontSize: "12px",
                      fontWeight: "600",
                      cursor: "pointer",
                    }}
                  >
                    Disconnect
                  </button>
                </div>
              ) : (
                <>
                  <button
                    type="button"
                    disabled={isConnecting}
                    onClick={() => setWalletMenuOpen((prev) => !prev)}
                    style={{
                      background: "linear-gradient(135deg, #0284c7, #2563eb)",
                      color: "#fff",
                      border: "1px solid #38bdf8",
                      padding: "8px 14px",
                      borderRadius: "8px",
                      fontSize: "12px",
                      fontWeight: "bold",
                      cursor: isConnecting ? "wait" : "pointer",
                      whiteSpace: "nowrap",
                    }}
                  >
                    {isConnecting ? "Connecting..." : "Connect Wallet"}
                  </button>

                  {walletMenuOpen && (
                    <div
                      style={{
                        position: "fixed",
                        left: "16px",
                        right: "16px",
                        top: "128px",
                        maxWidth: "420px",
                        marginLeft: "auto",
                        background: "#0f172a",
                        border: "1px solid rgba(56, 189, 248, 0.45)",
                        borderRadius: "12px",
                        padding: "12px",
                        boxShadow: "0 12px 32px rgba(0, 0, 0, 0.7)",
                        zIndex: 80,
                        boxSizing: "border-box",
                      }}
                    >
                      <div
                        style={{
                          display: "flex",
                          justifyContent: "space-between",
                          alignItems: "center",
                          fontSize: "11px",
                          color: "#94a3b8",
                          marginBottom: "8px",
                          fontWeight: "600",
                        }}
                      >
                        <span>Select Wallet (Swipe Left / Right)</span>
                        <button
                          type="button"
                          onClick={() => setWalletMenuOpen(false)}
                          style={{
                            background: "transparent",
                            border: "none",
                            color: "#94a3b8",
                            cursor: "pointer",
                            fontSize: "13px",
                            padding: "0 4px",
                          }}
                        >
                          ✕
                        </button>
                      </div>
                      <div
                        style={{
                          display: "flex",
                          gap: "8px",
                          overflowX: "auto",
                          overflowY: "hidden",
                          WebkitOverflowScrolling: "touch",
                          overscrollBehaviorX: "contain",
                          paddingBottom: "6px",
                          maxWidth: "100%",
                        }}
                      >
                        {connectors.map((connector) => (
                          <button
                            key={connector.uid || connector.id || connector.name}
                            type="button"
                            disabled={isConnecting}
                            onClick={() => {
                              setWalletMenuOpen(false);
                              connect({ connector });
                            }}
                            style={{
                              background: "rgba(30, 41, 59, 0.95)",
                              color: "#f8fafc",
                              border: "1px solid rgba(56, 189, 248, 0.35)",
                              padding: "8px 12px",
                              borderRadius: "8px",
                              fontSize: "12px",
                              fontWeight: "600",
                              cursor: "pointer",
                              whiteSpace: "nowrap",
                              flexShrink: 0,
                            }}
                          >
                            {connector.name}
                          </button>
                        ))}
                        <a
                          href="https://keys.gemini.com"
                          target="_blank"
                          rel="noopener noreferrer"
                          style={{
                            background: "rgba(14, 165, 233, 0.15)",
                            color: "#7dd3fc",
                            border: "1px solid rgba(56, 189, 248, 0.45)",
                            padding: "8px 12px",
                            borderRadius: "8px",
                            fontSize: "12px",
                            fontWeight: "600",
                            textDecoration: "none",
                            whiteSpace: "nowrap",
                            flexShrink: 0,
                          }}
                        >
                          Gemini Wallet ↗
                        </a>
                      </div>
                    </div>
                  )}
                </>
              )}
            </div>
          </div>
        </header>

        {/* 📜 Optional Cipher / Identity Notice (Only when explicitly requested) */}
        {showIdentityRules && !hasIdentity && (
          <div
            style={{
              background: "rgba(15, 23, 42, 0.92)",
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
              <strong
                style={{
                  color: "#e9d5ff",
                  fontSize: "14px",
                  display: "block",
                  marginBottom: "6px",
                }}
              >
                📜 Midday Cipher &amp; Mini App Rewards: Farcaster Account or
                Wallet Required
              </strong>
              <p
                style={{
                  margin: 0,
                  fontSize: "13px",
                  color: "#cbd5e1",
                  lineHeight: 1.5,
                }}
              >
                Shopping the store works right away. To claim daily cipher
                rewards (<strong>+50.00 Sovereign Gold</strong>) or save
                progress, open in <strong>Farcaster / Warpcast</strong> or
                connect a wallet in the header above.
              </p>
            </div>
            <div
              style={{
                display: "flex",
                gap: "10px",
                alignItems: "center",
                flexWrap: "wrap",
              }}
            >
              <button
                type="button"
                onClick={() => setShowIdentityRules(false)}
                style={{
                  background: "transparent",
                  color: "#94a3b8",
                  border: "1px solid #475569",
                  padding: "8px 12px",
                  borderRadius: "8px",
                  fontSize: "12px",
                  fontWeight: "600",
                  cursor: "pointer",
                }}
              >
                Dismiss
              </button>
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
              background:
                activeTab === "merchandise"
                  ? "linear-gradient(135deg, #0284c7, #0369a1)"
                  : "rgba(15, 23, 42, 0.6)",
              color: "#fff",
              border:
                activeTab === "merchandise"
                  ? "1px solid #38bdf8"
                  : "1px solid rgba(30, 41, 59, 0.8)",
              borderRadius: "10px",
              cursor: "pointer",
              fontWeight: "bold",
              transition: "all 0.2s",
            }}
          >
            🛍️ Store &amp; Merchandise
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("dashboard")}
            style={{
              flex: 1,
              padding: "14px",
              background:
                activeTab === "dashboard"
                  ? "linear-gradient(135deg, #0284c7, #0369a1)"
                  : "rgba(15, 23, 42, 0.6)",
              color: "#fff",
              border:
                activeTab === "dashboard"
                  ? "1px solid #38bdf8"
                  : "1px solid rgba(30, 41, 59, 0.8)",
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
              background:
                activeTab === "gaming"
                  ? "linear-gradient(135deg, #0284c7, #0369a1)"
                  : "rgba(15, 23, 42, 0.6)",
              color: "#fff",
              border:
                activeTab === "gaming"
                  ? "1px solid #38bdf8"
                  : "1px solid rgba(30, 41, 59, 0.8)",
              borderRadius: "10px",
              cursor: "pointer",
              fontWeight: "bold",
              transition: "all 0.2s",
            }}
          >
            🎮 Fleet Simulator
          </button>
        </div>

        {/* 🎛️ Active Tab Content */}
        <div
          style={{
            flex: "0 0 auto",
            minHeight: "650px",
            contain: "layout style",
            overflowAnchor: "none",
          }}
        >
          {activeTab === "merchandise" && <MerchandiseStore />}

          {activeTab === "dashboard" && (
            <Suspense
              fallback={<p style={{ color: "#94a3b8" }}>Loading Hub Modules...</p>}
            >
              <main
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))",
                  gap: "20px",
                }}
              >
                <SovereignTapCard
                  fcContext={fcContext}
                  address={address}
                  goldBalance={goldBalance}
                  setGoldBalance={setGoldBalance}
                  tapCount={tapCount}
                  setTapCount={setTapCount}
                />
                <SovereignSocialCard
                  fcContext={fcContext}
                  goldBalance={goldBalance}
                  tapCount={tapCount}
                  surface={surface}
                />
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
              <Suspense
                fallback={<p style={{ color: "#94a3b8" }}>Loading Simulator...</p>}
              >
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
            <p
              style={{
                margin: 0,
                fontSize: "13px",
                color: "#e2e8f0",
                flex: "1 1 420px",
                lineHeight: 1.45,
              }}
            >
              We use privacy-safe analytics and optional ad measurement (Google
              Consent Mode v2) to improve store performance and reward
              tracking. See our{" "}
              <a
                href="/privacy.html"
                target="_blank"
                rel="noopener noreferrer"
                style={{ color: "#38bdf8" }}
              >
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

        {/* 🏛️ Enterprise Footer */}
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
          <div
            style={{
              display: "flex",
              justifyContent: "center",
              gap: "24px",
              marginBottom: "14px",
              flexWrap: "wrap",
            }}
          >
            <a
              href="/terms.html"
              target="_blank"
              rel="noopener noreferrer"
              style={{ color: "#38bdf8", textDecoration: "none" }}
            >
              Terms of Service
            </a>
            <span style={{ color: "#475569" }}>&bull;</span>
            <a
              href="/privacy.html"
              target="_blank"
              rel="noopener noreferrer"
              style={{ color: "#38bdf8", textDecoration: "none" }}
            >
              Privacy Policy
            </a>
            <span style={{ color: "#475569" }}>&bull;</span>
            <a
              href="/refund.html"
              target="_blank"
              rel="noopener noreferrer"
              style={{ color: "#38bdf8", textDecoration: "none" }}
            >
              Refund Policy
            </a>
            <span style={{ color: "#475569" }}>&bull;</span>
            <a
              href="/shipping.html"
              target="_blank"
              rel="noopener noreferrer"
              style={{ color: "#38bdf8", textDecoration: "none" }}
            >
              Shipping Policy
            </a>
          </div>
          <p style={{ margin: 0 }}>
            &copy; 2026 RCS DISTRIBUTION AND RETAIL, LLC. Detroit, Michigan.
          </p>
        </footer>
      </div>
    </div>
  );
}
