import React, { useState } from "react";

export default function SovereignAncestryCard() {
  const [searchTerm, setSearchTerm] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [results, setResults] = useState(null);

  const handleSearch = async (e) => {
    e.preventDefault();
    if (!searchTerm.trim()) return;

    setLoading(true);
    setError(null);
    setResults(null);

    // Dynamic API URL: Fallback to localhost:3000 if VITE_API_URL is not set
    const API_BASE = import.meta.env.VITE_API_URL || "http://localhost:3000";

    try {
      const response = await fetch(
        `${API_BASE}/api/nara-search?q=${encodeURIComponent(searchTerm)}`
      );
      const contentType = response.headers.get("content-type");

      if (
        !response.ok ||
        !contentType ||
        !contentType.includes("application/json")
      ) {
        throw new Error(
          `API error (Status: ${response.status}). Verify backend express server on port 3000.`
        );
      }

      const data = await response.json();
      setResults(data);
    } catch (err) {
      console.error("Ancestry lookup error:", err);
      setError(err.message || "Failed to fetch NARA records");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      style={{
        background: "#0e121a",
        padding: "20px",
        borderRadius: "8px",
        border: "1px solid #d4af37",
        color: "#fff",
        display: "flex",
        flexDirection: "column",
        boxSizing: "border-box",
      }}
    >
      <h2
        style={{
          color: "#d4af37",
          marginTop: 0,
          marginBottom: "15px",
          fontSize: "1.2rem",
        }}
      >
        📜 Sovereign Ancestry & Attestation
      </h2>

      <form
        onSubmit={handleSearch}
        style={{
          display: "flex",
          gap: "10px",
          marginBottom: "15px",
          flexWrap: "wrap",
        }}
      >
        <div className="search-container">
          <input
            type="text"
            placeholder="Search National Archives (NARA)..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            style={{
              flex: "1 1 200px",
              padding: "10px",
              background: "#05070a",
              border: "1px solid #333",
              color: "#fff",
              borderRadius: "4px",
            }}
          />
          <button
            type="submit"
            disabled={loading}
            style={{
              padding: "10px 20px",
              background: "#d4af37",
              color: "#000",
              fontWeight: "bold",
              border: "none",
              borderRadius: "4px",
              cursor: "pointer",
              flexShrink: 0,
            }}
          >
            {loading ? "Searching..." : "Search"}
          </button>
        </div>
      </form>

      {error && (
        <div
          style={{
            color: "#ff4d4d",
            marginBottom: "10px",
            fontSize: "0.85rem",
          }}
        >
          ⚠️ {error}
        </div>
      )}

      {results && (
        <div
          style={{
            background: "#05070a",
            padding: "10px",
            borderRadius: "4px",
            maxHeight: "250px",
            overflowY: "auto",
            border: "1px solid #222",
          }}
        >
          <pre
            style={{
              color: "#39ff14",
              margin: 0,
              fontSize: "0.8rem",
              whiteSpace: "pre-wrap",
              wordBreak: "break-word",
            }}
          >
            {JSON.stringify(results, null, 2)}
          </pre>
        </div>
      )}
    </div>
  );
}
