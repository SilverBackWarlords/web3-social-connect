import React, { useState } from "react";

export default function SovereignAncestryCard({ wallet, connected }) {
  const [searchTerm, setSearchTerm] = useState("");
  const [loading, setLoading] = useState(false);
  const [results, setResults] = useState(null);
  const [attestationUid, setAttestationUid] = useState(null);
  const [error, setError] = useState(null);

  // 1. Direct Public NARA Archive Search
  const handleNaraSearch = async () => {
    if (!searchTerm.trim()) return;
    setLoading(true);
    setError(null);
    setResults(null);

    try {
      // Queries NARA API v2 directly from the client side
      const res = await fetch(`https://catalog.archives.gov/api/v2/records/search?q=${encodeURIComponent(searchTerm)}`);
      
      const contentType = res.headers.get("content-type");
      if (!contentType || !contentType.includes("application/json")) {
        const text = await res.text();
        throw new Error(`NARA API returned non-JSON response (${res.status}): ${text.substring(0, 80)}...`);
      }

      if (!res.ok) throw new Error("Failed to query NARA archives");
      const data = await res.json();
      
      // Parse records array from NARA catalog response shape
      const records = data.opaResponse?.results?.result || [];
      setResults(records);
    } catch (err) {
      setError(err.message || "Archival query failed");
    } finally {
      setLoading(false);
    }
  };

  // 2. x402 Deep Search & On-Chain EAS Mint
  const handleMintAttestation = async (recordId) => {
    if (!connected) {
      alert("Please link your Sovereign ID wallet first.");
      return;
    }

    setLoading(true);
    try {
      const res = await fetch('/api/eas-attest', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-wallet-address': wallet
        },
        body: JSON.stringify({
          recordId,
          recipient: wallet,
          schemaUid: "0x4200000000000000000000000000000000000021" // Base Mainnet EAS
        })
      });

      if (res.status === 402) {
        alert("x402 Payment Required: Please authorize the micro-transaction on Base.");
        return;
      }

      const data = await res.json();
      if (data.attestationUid) {
        setAttestationUid(data.attestationUid);
      }
    } catch (err) {
      setError("Attestation minting failed: " + err.message);
    } finally {
      setLoading(false);
    }
  };

  const cardStyle = {
    background: "#0e121a",
    border: "1px solid #d4af37",
    borderRadius: "8px",
    padding: "24px",
    boxSizing: "border-box",
    textAlign: "left"
  };

  const tagStyle = {
    display: "inline-block",
    background: "rgba(212, 175, 55, 0.15)",
    color: "#d4af37",
    fontSize: "0.75rem",
    padding: "4px 8px",
    borderRadius: "4px",
    fontWeight: "bold",
    marginBottom: "12px",
    letterSpacing: "0.5px"
  };

  const inputStyle = {
    width: "100%",
    padding: "12px",
    background: "#05070a",
    border: "1px solid #1e2530",
    color: "#ffffff",
    borderRadius: "4px",
    fontFamily: "monospace",
    boxSizing: "border-box",
    marginBottom: "12px"
  };

  const actionBtn = {
    width: "100%",
    padding: "12px",
    background: "linear-gradient(45deg, #d4af37, #f3e5ab)",
    color: "#03060f",
    border: "none",
    fontWeight: "bold",
    cursor: "pointer",
    borderRadius: "4px",
    fontSize: "0.95rem"
  };

  return (
    <div style={cardStyle}>
      <span style={tagStyle}>📜 SOVEREIGN PROVENANCE & EAS LAYER</span>
      <h3 style={{ color: "#d4af37", margin: "0 0 8px 0", fontSize: "1.3rem" }}>
        NARA ANCESTRAL & LAND ATTESTATIONS
      </h3>
      <p style={{ color: "#a3a3a3", fontSize: "0.85rem", lineHeight: "1.5", margin: "0 0 16px 0" }}>
        Verify historical allotment, land patent, and BIA (Record Group 75) records from the 
        National Archives. Mint immutable proof on Base via Ethereum Attestation Service (EAS) using x402 micro-queries.
      </p>

      <label htmlFor="naraSearchInput" style={{ display: "block", color: "#a3a3a3", fontSize: "0.8rem", marginBottom: "6px" }}>
        NARA SEARCH RECORD:
      </label>
      <input
        id="naraSearchInput"
        name="searchTerm"
        type="text"
        placeholder="Enter Surname, Tribal Allotment, or Patent ID..."
        value={searchTerm}
        onChange={(e) => setSearchTerm(e.target.value)}
        style={inputStyle}
      />

      <button onClick={handleNaraSearch} disabled={loading} style={actionBtn}>
        {loading ? "SEARCHING NARA CATALOG..." : "🔍 SEARCH ARCHIVES"}
      </button>

      {error && <p style={{ color: "#ff4d4d", fontSize: "0.8rem", marginTop: "10px" }}>{error}</p>}

      {results && (
        <div style={{ marginTop: "20px", borderTop: "1px solid #1e2530", paddingTop: "15px" }}>
          <div style={{ fontSize: "0.8rem", color: "#39ff14", marginBottom: "10px" }}>
            ✓ FOUND {results.length} MATCHING ARCHIVAL RECORDS
          </div>
          {results.slice(0, 5).map((rec, i) => (
            <div key={i} style={{ background: "#05070a", padding: "10px", borderRadius: "4px", marginBottom: "8px" }}>
              <div style={{ fontSize: "0.85rem", color: "#00f0ff", fontWeight: "bold" }}>
                {rec.title || rec.description?.item?.title || "Archival Record"}
              </div>
              <div style={{ fontSize: "0.75rem", color: "#848e9c" }}>
                ID: {rec.naId || rec.naid || "NARA-RG75"}
              </div>
              <button
                onClick={() => handleMintAttestation(rec.naId || rec.naid)}
                style={{
                  marginTop: "8px",
                  background: "transparent",
                  border: "1px solid #39ff14",
                  color: "#39ff14",
                  padding: "6px 12px",
                  fontSize: "0.75rem",
                  cursor: "pointer",
                  borderRadius: "4px"
                }}
              >
                🔏 MINT EAS ATTESTATION (x402)
              </button>
            </div>
          ))}
        </div>
      )}

      {attestationUid && (
        <div style={{ marginTop: "15px", background: "rgba(57, 255, 20, 0.1)", border: "1px solid #39ff14", padding: "10px", borderRadius: "4px" }}>
          <div style={{ color: "#39ff14", fontSize: "0.8rem", fontWeight: "bold" }}>
            ✅ ON-CHAIN ATTESTATION MINTED!
          </div>
          <div style={{ color: "#a3a3a3", fontSize: "0.75rem", wordBreak: "break-all" }}>
            UID: {attestationUid}
          </div>
        </div>
      )}
    </div>
  );
}
