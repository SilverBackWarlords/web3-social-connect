import React, { useState } from "react";

export default function SovereignAncestryCard() {
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState(null);

  const handleSearch = async (e) => {
    e.preventDefault();
    if (!query.trim()) return;
    setLoading(true);
    setError(null);

    try {
      const response = await fetch(`/api/nara/search?query=${encodeURIComponent(query)}`);
      if (!response.ok) {
        throw new Error(`Server returned status ${response.status}`);
      }
      const data = await response.json();
      setResult(data);
    } catch (err) {
      console.error("Knowledge Base Search Error:", err);
      setError("Failed to fetch records from Knowledge Base proxy.");
    } finally {
      setLoading(false);
    }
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
      boxSizing: "border-box"
    }}>
      <div style={{ borderBottom: "1px solid #1e293b", paddingBottom: "12px" }}>
        <h2 style={{ color: "#00f0ff", margin: "0 0 4px 0", fontSize: "1.1rem", fontWeight: "bold" }}>
          📜 Sovereign Knowledge Base & Attestation
        </h2>
        <p style={{ color: "#94a3b8", fontSize: "0.85rem", margin: 0 }}>
          Direct Federal Land Patent, BIA Record Index & Institutional Archive
        </p>
      </div>

      <form 
        onSubmit={handleSearch} 
        style={{ 
          display: "flex", 
          flexDirection: "column", 
          gap: "8px", 
          width: "100%", 
          boxSizing: "border-box" 
        }}
      >
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search Knowledge Base / Records..."
          style={{
            width: "100%",
            background: "#131b2e",
            border: "1px solid #334155",
            borderRadius: "6px",
            padding: "10px 12px",
            color: "#fff",
            fontSize: "0.9rem",
            outline: "none",
            boxSizing: "border-box"
          }}
        />
        <button
          type="submit"
          disabled={loading}
          style={{
            width: "100%",
            background: "#eab308",
            color: "#000",
            border: "none",
            borderRadius: "6px",
            padding: "10px 16px",
            fontWeight: "bold",
            cursor: "pointer",
            transition: "opacity 0.2s",
            boxSizing: "border-box"
          }}
        >
          {loading ? "Searching..." : "Search"}
        </button>
      </form>

      {error && (
        <div style={{ color: "#ef4444", fontSize: "0.85rem", background: "#7f1d1d33", padding: "8px", borderRadius: "4px" }}>
          {error}
        </div>
      )}

      {/* Structured Institutional Record View */}
      {result && (
        <div style={{
          background: "#030712",
          border: "1px solid #1e293b",
          borderRadius: "8px",
          padding: "12px",
          maxHeight: "340px",
          overflowY: "auto",
          display: "flex",
          flexDirection: "column",
          gap: "12px",
          width: "100%",
          boxSizing: "border-box"
        }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: "0.75rem", color: "#38bdf8" }}>
            <span>SOURCE: {result.source || "RCS-Gateway"}</span>
            <span>STATUS: {result.status}</span>
          </div>

          {result.data?.records?.map((record, index) => (
            <div key={index} style={{
              background: "#0f172a",
              border: "1px solid #334155",
              borderRadius: "6px",
              padding: "10px",
              display: "flex",
              flexDirection: "column",
              gap: "6px"
            }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
                <span style={{ color: "#39ff14", fontSize: "0.8rem", fontWeight: "bold" }}>
                  [{record.recordGroup}] {record.level}
                </span>
                <span style={{ color: "#64748b", fontSize: "0.7rem" }}>NAID: {record.naId}</span>
              </div>
              <h4 style={{ color: "#f8fafc", margin: 0, fontSize: "0.9rem" }}>{record.title}</h4>
              <p style={{ color: "#94a3b8", margin: 0, fontSize: "0.8rem", lineHeight: "1.3" }}>
                {record.description}
              </p>
              {record.url && (
                <a
                  href={record.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  style={{ color: "#00f0ff", fontSize: "0.75rem", textDecoration: "none", marginTop: "4px" }}
                >
                  🔗 View on National Archives Catalog &rarr;
                </a>
              )}
            </div>
          ))}

          {result.note && (
            <p style={{ color: "#f59e0b", fontSize: "0.75rem", margin: 0, fontStyle: "italic" }}>
              Note: {result.note}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
