import React, { useState } from "react";

export default function SovereignAncestryCard() {
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState(null);

  const API_BASE = import.meta.env.VITE_BACKEND_URL || "https://web3-social-connect.onrender.com";

  const handleSearch = async (e) => {
    e.preventDefault();
    if (!query.trim()) return;
    setLoading(true);
    setError(null);

    try {
      const response = await fetch(`${API_BASE}/api/nara/search?query=${encodeURIComponent(query)}&q=${encodeURIComponent(query)}`);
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

  // Extract records array regardless of top-level or nested format
  const records = result?.records || result?.data?.records || [];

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
          📜 Sovereign Knowledge Base &amp; Attestation
        </h2>
        <p style={{ color: "#cbd5e1", fontSize: "0.85rem", margin: 0 }}>
          Direct Federal Land Patent, BIA Record Index &amp; Institutional Archive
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
          placeholder="Search Knowledge Base / Records (e.g. King, BIA, Allotment)..."
          aria-label="Search Sovereign Knowledge Base"
          style={{
            width: "100%",
            background: "#131b2e",
            border: "1px solid #475569",
            borderRadius: "6px",
            padding: "10px 12px",
            color: "#ffffff",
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
            background: loading ? "#a16207" : "#eab308",
            color: "#000000",
            border: "none",
            borderRadius: "6px",
            padding: "10px 16px",
            fontWeight: "bold",
            cursor: loading ? "not-allowed" : "pointer",
            transition: "all 0.2s ease-in-out",
            boxSizing: "border-box"
          }}
        >
          {loading ? "Accessing National Archives..." : "Search Knowledge Base"}
        </button>
      </form>

      {error && (
        <div style={{ color: "#fca5a5", fontSize: "0.85rem", background: "#7f1d1d33", border: "1px solid #991b1b", padding: "10px", borderRadius: "6px" }}>
          ⚠️ {error}
        </div>
      )}

      {/* Structured Institutional Record View */}
      {result && (
        <div style={{
          background: "#030712",
          border: "1px solid #1e293b",
          borderRadius: "8px",
          padding: "12px",
          maxHeight: "360px",
          overflowY: "auto",
          display: "flex",
          flexDirection: "column",
          gap: "12px",
          width: "100%",
          boxSizing: "border-box"
        }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: "0.75rem", color: "#38bdf8", fontWeight: "600" }}>
            <span>SOURCE: {result.source || "RCS Institutional Records Index"}</span>
            <span>STATUS: {result.status || "200 OK"}</span>
          </div>

          {records.length > 0 ? (
            records.map((record, index) => (
              <div key={index} style={{
                background: "#0f172a",
                border: "1px solid #334155",
                borderRadius: "6px",
                padding: "12px",
                display: "flex",
                flexDirection: "column",
                gap: "6px"
              }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
                  <span style={{ color: "#4ade80", fontSize: "0.8rem", fontWeight: "bold" }}>
                    [{record.recordGroup || record.sourceType || "ARCHIVAL INDEX"}] {record.level || "Record"}
                  </span>
                  <span style={{ color: "#94a3b8", fontSize: "0.75rem", fontFamily: "monospace" }}>
                    NAID: {record.naId || "N/A"}
                  </span>
                </div>
                <h3 style={{ color: "#f8fafc", margin: 0, fontSize: "0.9rem", fontWeight: "600" }}>{record.title}</h3>
                {(record.description || record.archive || record.status) && (
                  <p style={{ color: "#cbd5e1", margin: 0, fontSize: "0.8rem", lineHeight: "1.4" }}>
                    {record.description || record.archive || record.status}
                  </p>
                )}
                {record.url && (
                  <a
                    href={record.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    style={{ color: "#38bdf8", fontSize: "0.75rem", textDecoration: "underline", marginTop: "4px", fontWeight: "500" }}
                  >
                    🔗 View on {record.sourceType || record.archive || "Official Archive"} &rarr;
                  </a>
                )}
              </div>
            ))
          ) : (
            <p style={{ color: "#cbd5e1", fontSize: "0.8rem", textAlign: "center", margin: "12px 0" }}>
              No archival records found matching "{result.query || query}".
            </p>
          )}

          {result.note && (
            <p style={{ color: "#fbbf24", fontSize: "0.75rem", margin: 0, fontStyle: "italic", borderTop: "1px solid #1e293b", paddingTop: "8px" }}>
              Note: {result.note}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
