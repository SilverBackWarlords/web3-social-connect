import React, { useState, useEffect } from "react";

export default function SovereignMiningCard() {
  const [points, setPoints] = useState(0);
  const [clicking, setClicking] = useState(false);
  const [claimedToday, setClaimedToday] = useState(false);

  // Load saved points from local storage
  useEffect(() => {
    const saved = localStorage.getItem("sovereign_points");
    if (saved) setPoints(parseInt(saved, 10));
  }, []);

  const handleTap = () => {
    setClicking(true);
    const newPoints = points + 1;
    setPoints(newPoints);
    localStorage.setItem("sovereign_points", newPoints);
    setTimeout(() => setClicking(false), 100);
  };

  const handleDailyClaim = () => {
    if (claimedToday) return;
    const newPoints = points + 250;
    setPoints(newPoints);
    setClaimedToday(true);
    localStorage.setItem("sovereign_points", newPoints);
    alert("🎉 Successfully claimed 250 Daily Sovereign Points!");
  };

  return (
    <div style={{
      background: "#0b0f17",
      border: "1px solid #1e293b",
      borderRadius: "12px",
      padding: "20px",
      boxShadow: "0 4px 20px rgba(0, 0, 0, 0.4)",
      display: "flex",
      flexDirection: "column",
      gap: "16px",
      width: "100%",
      boxSizing: "border-box",
      textAlign: "center"
    }}>
      <div>
        <h2 style={{ color: "#00f0ff", margin: "0 0 4px 0", fontSize: "1.1rem" }}>
          ⚡ Sovereign Mining Node & Rewards
        </h2>
        <p style={{ color: "#94a3b8", fontSize: "0.85rem", margin: 0 }}>
          Tap to mine hash points and claim daily network distribution rewards.
        </p>
      </div>

      {/* Points Display */}
      <div style={{
        background: "#131b2e",
        border: "1px solid #334155",
        borderRadius: "8px",
        padding: "16px"
      }}>
        <span style={{ color: "#64748b", fontSize: "0.75rem", textTransform: "uppercase", letterSpacing: "1px" }}>
          Your Balance
        </span>
        <div style={{ color: "#39ff14", fontSize: "2rem", fontWeight: "bold", fontFamily: "monospace" }}>
          {points.toLocaleString()} <span style={{ fontSize: "1rem" }}>PTS</span>
        </div>
      </div>

      {/* Tap-to-Earn Button */}
      <button
        onClick={handleTap}
        style={{
          background: clicking ? "#0284c7" : "#00f0ff",
          color: "#030712",
          border: "none",
          borderRadius: "10px",
          padding: "18px",
          fontWeight: "bold",
          fontSize: "1.1rem",
          cursor: "pointer",
          transform: clicking ? "scale(0.98)" : "scale(1)",
          transition: "transform 0.1s ease, background 0.2s"
        }}
      >
        ⛏️ TAP TO MINE HASH (+1 PT)
      </button>

      {/* Daily Claim Button */}
      <button
        onClick={handleDailyClaim}
        disabled={claimedToday}
        style={{
          background: claimedToday ? "#334155" : "#eab308",
          color: claimedToday ? "#94a3b8" : "#000",
          border: "none",
          borderRadius: "8px",
          padding: "12px",
          fontWeight: "bold",
          cursor: claimedToday ? "not-allowed" : "pointer"
        }}
      >
        {claimedToday ? "✅ Daily Reward Claimed" : "🎁 Claim Daily +250 Points"}
      </button>
    </div>
  );
}
