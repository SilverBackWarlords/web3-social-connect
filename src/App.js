const React = require("react");
const { useEffect, useState } = React;
const sdk = require("@farcaster/frame-sdk").default || require("@farcaster/frame-sdk");

// Base Mainnet Builder Code Suffix (ERC-8021)
const BUILDER_CODE_SUFFIX = "62635f6a6738717a7662760b0080218021802180218021802180218021";

function App() {
  const [activeTab, setActiveTab] = useState("storefront");
  const [fcContext, setFcContext] = useState(null);
  const [surface, setSurface] = useState("browser"); // 'warpcast' or 'browser'
  const [isLoaded, setIsLoaded] = useState(false);
  const [chainId, setChainId] = useState(null);
  const [walletAddress, setWalletAddress] = useState(null);
  const [txPending, setTxPending] = useState(false);
  const [txStatus, setTxStatus] = useState(null);

  useEffect(() => {
    async function initApp() {
      try {
        // Safe context detection with timeout to prevent hanging outside Warpcast
        const ctx = await Promise.race([
          sdk.context,
          new Promise((_, reject) => setTimeout(() => reject("Not in Warpcast"), 1200))
        ]);

        if (ctx && ctx.user) {
          setFcContext(ctx);
          setSurface("warpcast");
          await sdk.actions.ready();
        } else {
          setSurface("browser");
        }
      } catch (err) {
        setSurface("browser");
      }

      // Detect Web3 Provider (Base App / MetaMask / In-App Browser)
      if (window.ethereum) {
        try {
          const currentChain = await window.ethereum.request({ method: 'eth_chainId' });
          setChainId(currentChain);

          const accounts = await window.ethereum.request({ method: 'eth_accounts' });
          if (accounts && accounts.length > 0) {
            setWalletAddress(accounts[0]);
          }

          window.ethereum.on('chainChanged', (newChain) => {
            setChainId(newChain);
          });
          window.ethereum.on('accountsChanged', (accs) => {
            setWalletAddress(accs.length > 0 ? accs[0] : null);
          });
        } catch (ethErr) {
          console.warn("Ethereum provider check error:", ethErr);
        }
      }

      setIsLoaded(true);
    }
    initApp();
  }, []);

  const connectWallet = async () => {
    if (!window.ethereum) return alert("Please open inside a Web3 browser or Base App.");
    try {
      const accounts = await window.ethereum.request({ method: 'eth_requestAccounts' });
      setWalletAddress(accounts[0]);
    } catch (err) {
      console.error("User rejected wallet connection:", err);
    }
  };

  const switchToBase = async () => {
    if (!window.ethereum) return alert("No Ethereum wallet detected.");
    try {
      await window.ethereum.request({
        method: 'wallet_switchEthereumChain',
        params: [{ chainId: '0x2105' }], // Base Mainnet (8453)
      });
    } catch (switchError) {
      console.error("Failed to switch chain:", switchError);
    }
  };

  // Transaction execution with Builder Code Suffix & Server-Side Receipt Verification
  const handleUnlockPass = async () => {
    if (!window.ethereum) return alert("Please connect a Web3 wallet.");
    if (chainId !== '0x2105') {
      await switchToBase();
      return;
    }

    try {
      setTxPending(true);
      setTxStatus("Simulating micro-transaction on Base L2...");

      const fromAccount = walletAddress || (await window.ethereum.request({ method: 'eth_accounts' }))[0];
      if (!fromAccount) throw new Error("No wallet connected.");

      // Contract target or recipient
      const targetContract = "0x370495330547A1DdA7AbaB280fc0d858Cda65E54";
      
      // Base transaction parameters + ERC-8021 Builder Code calldata suffix
      const rawCalldata = "0x" + BUILDER_CODE_SUFFIX;

      setTxStatus("Please confirm transaction in your wallet...");

      // Send transaction on Base Mainnet
      const txHash = await window.ethereum.request({
        method: 'eth_sendTransaction',
        params: [{
          from: fromAccount,
          to: targetContract,
          value: '0x2A5A058FC2900', // ~0.00022 ETH ($0.75 USD)
          data: rawCalldata
        }]
      });

      setTxStatus(`Submitted! Hash: ${txHash.slice(0, 10)}... Verifying receipt server-side...`);

      // Verify transaction receipt on Render backend before granting access
      const verifyRes = await fetch("https://web3-social-connect.onrender.com/api/verify-tx", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ txHash, expectedAddress: targetContract })
      });

      const verifyData = await verifyRes.json();

      if (verifyData.verified) {
        setTxStatus("✅ Pass Unlocked & Verified on Base L2!");
      } else {
        setTxStatus(`⚠️ Transaction submitted but verification pending: ${verifyData.reason || 'Confirming on-chain...'}`);
      }

    } catch (err) {
      console.error("Unlock error:", err);
      setTxStatus(`❌ Error: ${err.message || 'User canceled transaction'}`);
    } finally {
      setTxPending(false);
    }
  };

  return (
    <div style={{ background: "#05070a", minHeight: "100vh", color: "#e0e0e0", fontFamily: "monospace", padding: "15px" }}>
      <main style={{ maxWidth: "600px", margin: "0 auto" }}>
        
        {/* Above-the-Fold Value Prop */}
        <header style={{ textAlign: "center", marginBottom: "20px", padding: "10px 0" }}>
          <h1 style={{ fontSize: "20px", color: "#00f0ff", margin: "0 0 8px 0" }}>
            ✨ Certified Pure Physical Gold & Sovereign Rewards
          </h1>
          <p style={{ fontSize: "13px", color: "#aaa", margin: 0, lineHeight: "1.4" }}>
            Buy 1g gold bullion ($75) with instant NARA verification and unlock daily tap-to-earn mining nodes on Base L2.
          </p>
          <div style={{ marginTop: "10px" }}>
            <span style={{ fontSize: "10px", background: surface === 'warpcast' ? '#8a2be2' : '#0052ff', color: '#fff', padding: "3px 8px", borderRadius: "4px" }}>
              Runtime: {surface === 'warpcast' ? 'Farcaster Frame v2' : 'Standalone Web / Base App'}
            </span>
          </div>
        </header>

        {/* Wallet Connection / Chain Warning */}
        {surface === 'browser' && !walletAddress && (
          <div style={{ marginBottom: "15px" }}>
            <button
              onClick={connectWallet}
              style={{ width: "100%", minHeight: "48px", background: "#00f0ff", color: "#000", fontWeight: "bold", border: "none", borderRadius: "6px", cursor: "pointer" }}
            >
              ⚡ Connect Web3 Wallet
            </button>
          </div>
        )}

        {chainId && chainId !== '0x2105' && (
          <div style={{ background: "#2a1500", border: "1px solid #ffb700", padding: "12px", borderRadius: "8px", marginBottom: "15px", textAlign: "center" }}>
            <p style={{ fontSize: "12px", color: "#ffb700", margin: "0 0 8px 0" }}>⚠️ Connected to wrong network. Please switch to Base Mainnet.</p>
            <button onClick={switchToBase} style={{ padding: "8px 16px", background: "#ffb700", border: "none", fontWeight: "bold", borderRadius: "4px", cursor: "pointer" }}>
              Switch to Base L2
            </button>
          </div>
        )}

        {/* Sentinel Node Active Badge */}
        <div style={{ border: "1px solid #00f0ff", padding: "15px", background: "#141414", borderRadius: "8px", marginBottom: "15px" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <span style={{ color: "#00f0ff", fontWeight: "bold" }}>⚡ RCS Sentinel Node Active</span>
            <span style={{ fontSize: "11px", color: "#00ffcc", background: "#003322", padding: "3px 8px", borderRadius: "4px" }}>Base L2 Live</span>
          </div>
          {fcContext?.user && (
            <p style={{ fontSize: "12px", color: "#888", margin: "8px 0 0 0" }}>
              Farcaster User: @{fcContext.user.username || fcContext.user.fid} (FID: {fcContext.user.fid})
            </p>
          )}
          {walletAddress && (
            <p style={{ fontSize: "12px", color: "#00ffcc", margin: "8px 0 0 0" }}>
              Wallet: {walletAddress.slice(0,6)}...{walletAddress.slice(-4)}
            </p>
          )}
        </div>

        {/* Mobile Navigation Tabs */}
        <div style={{ display: "flex", gap: "10px", marginBottom: "15px" }}>
          <button
            onClick={() => setActiveTab("storefront")}
            style={{
              flex: 1,
              minHeight: "48px",
              background: activeTab === "storefront" ? "#00f0ff" : "#1a1a1a",
              color: activeTab === "storefront" ? "#000" : "#fff",
              border: "1px solid #00f0ff",
              fontWeight: "bold",
              borderRadius: "6px",
              cursor: "pointer",
            }}
          >
            🛒 Gold Storefront
          </button>
          <button
            onClick={() => setActiveTab("nara")}
            style={{
              flex: 1,
              minHeight: "48px",
              background: activeTab === "nara" ? "#00f0ff" : "#1a1a1a",
              color: activeTab === "nara" ? "#000" : "#fff",
              border: "1px solid #00f0ff",
              fontWeight: "bold",
              borderRadius: "6px",
              cursor: "pointer",
            }}
          >
            🏛️ NARA Gateway
          </button>
        </div>

        {/* Tab 1: Storefront & $0.75 Minting Pass Gate */}
        {activeTab === "storefront" && (
          <section style={{ border: "1px solid #333", padding: "20px", background: "#0a0a0a", borderRadius: "8px" }}>
            <h3 style={{ color: "#ffb700", marginTop: 0 }}>Certified 1g Gold Bullion — $75.00</h3>
            <p style={{ fontSize: "13px", color: "#ccc", lineHeight: "1.5" }}>
              Physical delivery backed by NARA supply chain verification and secure direct checkout.
            </p>
            <div style={{ border: "1px solid #ffb700", padding: "15px", background: "#1a1500", borderRadius: "6px", marginTop: "15px" }}>
              <h4 style={{ color: "#ffb700", margin: "0 0 8px 0" }}>⚡ HTTP 402 Sovereign Boost Gate</h4>
              <p style={{ fontSize: "12px", color: "#aaa", margin: "0 0 12px 0" }}>
                Unlock full minting pass and gas fulfillment fee ($0.75 equivalent in ETH).
              </p>
              <button
                onClick={handleUnlockPass}
                disabled={txPending}
                style={{
                  width: "100%",
                  minHeight: "48px",
                  background: txPending ? "#555" : "linear-gradient(135deg, #ffb700, #ff8800)",
                  color: "#000",
                  border: "none",
                  fontWeight: "bold",
                  borderRadius: "6px",
                  cursor: txPending ? "not-allowed" : "pointer",
                  fontSize: "14px",
                }}
              >
                {txPending ? "PROCESSING..." : "UNLOCK PASS ($0.75 Micro-Fee)"}
              </button>
              {txStatus && (
                <p style={{ fontSize: "11px", color: "#00f0ff", marginTop: "10px", wordBreak: "break-all" }}>
                  {txStatus}
                </p>
              )}
            </div>
          </section>
        )}

        {/* Tab 2: NARA Archival Gateway */}
        {activeTab === "nara" && (
          <section style={{ border: "1px solid #333", padding: "20px", background: "#0a0a0a", borderRadius: "8px" }}>
            <h3 style={{ color: "#e5c07b", marginTop: 0 }}>🏛️ NARA Archival Gateway</h3>
            <p style={{ fontSize: "13px", color: "#aaa" }}>
              Decentralized proof ledger and supply chain audit indexer connected to Base mainnet nodes.
            </p>
            <div style={{ background: "#181818", padding: "15px", borderLeft: "3px solid #e5c07b", marginTop: "15px", fontSize: "12px" }}>
              <code>Status: Online | Verified Ledger Sync Active</code>
            </div>
          </section>
        )}

        {/* Legal Trust Signals Footer */}
        <footer style={{ marginTop: "40px", paddingTop: "20px", borderTop: "1px solid #222", textAlign: "center", fontSize: "11px", color: "#777" }}>
          <p style={{ margin: "0 0 8px 0", fontWeight: "bold", color: "#999" }}>RCS Distribution and Retail, LLC</p>
          <p style={{ margin: 0 }}>
            <a href="/terms.html" style={{ color: "#00f0ff", marginRight: "12px", textDecoration: "none" }}>Terms of Service</a>
            <a href="/privacy.html" style={{ color: "#00f0ff", marginRight: "12px", textDecoration: "none" }}>Privacy Policy</a>
            <a href="/refund.html" style={{ color: "#00f0ff", textDecoration: "none" }}>Refund Policy</a>
          </p>
          <p style={{ marginTop: "12px", color: "#555" }}>Secure Web3 Gateway &bull; Powered by Base L2</p>
        </footer>

      </main>
    </div>
  );
}

module.exports = App;
