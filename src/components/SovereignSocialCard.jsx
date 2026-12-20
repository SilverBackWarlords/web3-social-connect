import React from "react";
import sdk from "@farcaster/miniapp-sdk";

export default function SovereignSocialCard({ fcContext, goldBalance, tapCount, surface }) {
  const handleShareCast = async () => {
    const fid = fcContext?.user?.fid || "3342325";
    const username = fcContext?.user?.username || "sovereign_node";
    const castText = `⚡ Syncing Sovereign Fleet Swarm on @geminidapp!\n\n👤 FID: ${fid} (@${username})\n🏆 Gold Units: ${goldBalance.toFixed(2)}g\n📡 Active Mesh: ${20 + Math.floor(tapCount * 3)} Nodes\n\nExplore the Hub on Base L2:`;
    const targetUrl = "https://silverbackwarlords.github.io/";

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
    <div style={{
      background: "linear-gradient(135deg, rgba(15, 23, 42, 0.95), rgba(76, 29, 149, 0.4))",
      border: "1px solid rgba(168, 85, 247, 0.4)",
      borderRadius: "12px",
      padding: "20px",
      boxShadow: "0 4px 20px rgba(0, 0, 0, 0.4)",
      display: "flex",
      flexDirection: "column",
      gap: "14px",
      width: "100%",
      boxSizing: "border-box",
      color: "#fff"
    }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", borderBottom: "1px solid #1e293b", paddingBottom: "12px" }}>
        <h2 style={{ color: "#c084fc", margin: 0, fontSize: "1.1rem", fontWeight: "bold" }}>
          🔮 Farcaster Social Frame &amp; Sync
        </h2>
        <span style={{ background: "#8a63d220", color: "#c084fc", border: "1px solid #c084fc50", padding: "3px 8px", borderRadius: "6px", fontSize: "0.75rem", fontWeight: "bold" }}>
          WARPCAST LIVE
        </span>
      </div>

      <p style={{ color: "#cbd5e1", fontSize: "0.85rem", margin: 0, lineHeight: "1.4" }}>
        Broadcast your live node telemetry, gold unit balance, and sovereign rank directly to your Warpcast feed with one tap.
      </p>

      <button
        onClick={handleShareCast}
        style={{
          width: "100%",
          background: "linear-gradient(135deg, #8a63d2, #6b21a8)",
          color: "#ffffff",
          border: "1px solid #a855f7",
          borderRadius: "8px",
          padding: "12px",
          fontWeight: "800",
          cursor: "pointer",
          transition: "all 0.2s ease"
        }}
      >
        Cast Status to Warpcast 📡
      </button>
    </div>
  );
}
