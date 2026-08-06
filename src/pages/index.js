import React, { useState, useEffect } from "react";
import GoldVoucherMint from "../components/GoldVoucherMint";
import SovereignAncestryCard from "../components/SovereignAncestryCard"; // 👈 Add import

export default function Storefront() {
  const [wallet, setWallet] = useState("");
  const [connected, setConnected] = useState(false);
  const [userTier, setUserTier] = useState("FREE");
  const [isMobile, setIsMobile] = useState(false);

  const corporateDuns = "064164611";

  const conn = async () => {
    if (typeof window === "undefined") return;
    
    try {
      const { EthereumProvider } = await import("@walletconnect/ethereum-provider");
      const projectId = process.env.GATSBY_WALLETCONNECT_PROJECT_ID || "238b7437112477a1f45a04849451fd1b";
      
      const provider = await EthereumProvider.init({
        projectId: projectId,
        chains: [8453, 42220],
        showQrModal: true,
        qrModalOptions: { themeMode: "dark" },
        metadata: {
          name: "RCS Real-World Asset Portal",
          description: "Web3 Social Connect Gateway",
          url: "https://web3-social-connect.web.app",
          icons: ["https://web3-social-connect.web.app/favicon.ico"]
        }
      });
      await provider.connect();
      const accts = await provider.request({ method: "eth_accounts" });
      if (accts && accts.length > 0) { handleWalletSetup(accts[0]); }
    } catch (err) { console.error("Handshake dismissed:", err); }
  };

  const handleWalletSetup = async (cleanAddr) => {
    if (typeof window === "undefined") return;
    setWallet(cleanAddr); setConnected(true);
    localStorage.setItem("saved_node_wallet", cleanAddr);
    
    try {
      const { db } = await import("../firebase.js");
      const { doc, getDoc } = await import("firebase/firestore");
      const uDoc = await getDoc(doc(db, "users", cleanAddr.toLowerCase()));
      if (uDoc.exists()) { setUserTier(uDoc.data().nodeStatus || "FREE"); }
    } catch(e) { setUserTier("FREE"); }
  };

  useEffect(() => {
    if (typeof window === "undefined") return;
    setIsMobile(/Android|iPhone|iPad|iPod/i.test(navigator.userAgent) || window.innerWidth < 768);
    const saved = localStorage.getItem("saved_node_wallet");
    if (saved) { handleWalletSetup(saved); }
  }, []);

  const styles = {
    container: { background: "#05070a", color: "#ffffff", minHeight: "100vh", fontFamily: "monospace", padding: "40px 20px", width: "100%", maxWidth: "600px", margin: "0 auto", boxSizing: "border-box" },
    header: { textAlign: "center", borderBottom: "2px solid #d4af37", paddingBottom: "30px", marginBottom: "40px" },
    goldTitle: { color: "#d4af37", margin: "0 0 10px 0", fontSize: "1.75rem", letterSpacing: "1px", fontWeight: "bold" },
    btnPrimary: { background: "linear-gradient(45deg, #d4af37, #f3e5ab)", color: "#03060f", border: "none", padding: "14px 28px", fontWeight: "bold", cursor: "pointer", borderRadius: "4px", fontSize: "1rem", width: "100%", marginTop: "15px" },
    productGrid: { display: "flex", flexDirection: "column", gap: "24px", marginTop: "30px" },
    productCard: { background: "#0e121a", border: "1px solid #1e2530", padding: "24px", borderRadius: "8px", boxSizing: "border-box", textAlign: "left" },
    productTitle: { color: "#00f0ff", margin: "0 0 8px 0", fontSize: "1.2rem", fontWeight: "bold" },
    productPrice: { color: "#39ff14", fontSize: "1.3rem", fontWeight: "bold", margin: "5px 0 15px 0" },
    productDesc: { color: "#f1f5f9", fontSize: "0.9rem", lineHeight: "1.5", margin: "0 0 20px 0" },
    checkoutBtn: { display: "block", width: "100%", padding: "12px", background: "rgba(255,255,255,0.03)", border: "1px solid #00f0ff", color: "#00f0ff", fontWeight: "bold", cursor: "pointer", borderRadius: "4px", textAlign: "center", textDecoration: "none", fontSize: "0.95rem" }
  };

  return (
    <div style={styles.container}>
      <header style={styles.header}>
        <h1 style={styles.goldTitle}>🔱 RCS DISTRIBUTION & RETAIL</h1>
        <p style={{ color: "#848e9c", margin: "5px 0", fontSize: "0.85rem" }}>DUNS: {corporateDuns}</p>
        {connected ? (
          <p style={{ color: "#03a66d", fontSize: "0.85rem", margin: "10px 0 0 0" }}>● LINKED NODE: {wallet.substring(0,6)}...{wallet.substring(wallet.length-4)} (Tier: {userTier})</p>
        ) : (
          <button onClick={conn} style={styles.btnPrimary}>🔌 LINK SOVEREIGN ID TO ENTER STORE</button>
        )}
      </header>

      <main style={styles.productGrid}>
        {/* On-Chain $3 Gold Voucher Mint Component */}
        <GoldVoucherMint />

        {/* Sovereign Ancestry & EAS Attestation Layer */}
        <SovereignAncestryCard wallet={wallet} connected={connected} />

        {/* Existing Web3 & Stripe Offerings */}
        <div style={styles.productCard}>
          <h3 style={styles.productTitle}>⚡ SENTINEL INITIALIZATION CORE</h3>
          <div style={styles.productPrice}>$25.00 USD</div>
          <p style={styles.productDesc}>Deploy your foundational system access nodes. Includes baseline network connection arrays and complete operational configuration manifests.</p>
          <a href="https://buy.stripe.com/00wfZgejLguuh1f2Wh8g006" target="_blank" rel="noopener noreferrer" style={styles.checkoutBtn}>🛒 PURCHASE SENTINEL TIER</a>
        </div>

        <div style={styles.productCard}>
          <h3 style={styles.productTitle}>💿 SOVEREIGN DIGITAL BLUEPRINT</h3>
          <div style={styles.productPrice}>$49.00 USD</div>
          <p style={styles.productDesc}>Unlock complete operational architecture layouts. Granted instant document clearances for real-world asset distribution matrices.</p>
          <a href="https://buy.stripe.com/bJe8wOb7z0vwh1faoJ8g005" target="_blank" rel="noopener noreferrer" style={styles.checkoutBtn}>🛒 PURCHASE BLUEPRINT TIER</a>
        </div>

        <div style={styles.productCard}>
          <h3 style={{ ...styles.productTitle, color: "#d4af37" }}>👑 DETROIT FLEET COMMAND PASS</h3>
          <div style={styles.productPrice}>$100.00 USD</div>
          <p style={styles.productDesc}>Maximum tier enterprise sovereignty alignment. Maximizes tokenization loops, activates automated data streams, and unlocks complete asset vaults.</p>
          <a href="https://buy.stripe.com/bJe00idfHdiieT740l8g004" target="_blank" rel="noopener noreferrer" style={{ ...styles.checkoutBtn, border: "1px solid #d4af37", color: "#d4af37", background: "rgba(212,175,55,0.05)" }}>🛒 MINT COMMAND CLEARANCE</a>
        </div>
      </main>

      <footer style={{ textAlign: "center", marginTop: "60px", color: "#484f59", fontSize: "0.75rem", letterSpacing: "0.5px" }}>
        RCS LLC SECURITY NETWORK CORE • ALL CHANNELS ENCRYPTED
      </footer>
    </div>
  );
}

export function Head() {
  return (
    <>
      <title>🔱 RCS DISTRIBUTION & RETAIL</title>
      <meta name="base:app_id" content="6a6ac65f2c28265d67616cc3" />
    </>
  );
}
