import React, { useState } from "react";

const BASE_SEPOLIA_CHAIN_ID = "0x14a34"; // 84532
const BASE_MAINNET_CHAIN_ID = "0x2105";  // 8453

export default function SovereignSettings() {
  const [network, setNetwork] = useState("Base Mainnet");
  const [paywallEnabled, setPaywallEnabled] = useState(true);

  const handleNetworkChange = async (e) => {
    const selectedNetwork = e.target.value;
    setNetwork(selectedNetwork);

    if (!window.ethereum) {
      alert("MetaMask is not detected in your browser!");
      return;
    }

    try {
      if (selectedNetwork === "Base Sepolia") {
        await window.ethereum.request({
          method: "wallet_switchEthereumChain",
          params: [{ chainId: BASE_SEPOLIA_CHAIN_ID }],
        });
      } else if (selectedNetwork === "Base Mainnet") {
        await window.ethereum.request({
          method: "wallet_switchEthereumChain",
          params: [{ chainId: BASE_MAINNET_CHAIN_ID }],
        });
      }
    } catch (switchError) {
      if (switchError.code === 4902 && selectedNetwork === "Base Sepolia") {
        try {
          await window.ethereum.request({
            method: "wallet_addEthereumChain",
            params: [
              {
                chainId: BASE_SEPOLIA_CHAIN_ID,
                chainName: "Base Sepolia Testnet",
                nativeCurrency: { name: "ETH", symbol: "ETH", decimals: 18 },
                rpcUrls: ["https://sepolia.base.org"],
                blockExplorerUrls: ["https://sepolia.basescan.org"],
              },
            ],
          });
        } catch (addError) {
          console.error("Failed to add Base Sepolia network:", addError);
        }
      } else {
        console.error("Failed to switch network:", switchError);
      }
    }
  };

  return (
    <div style={{
      padding: "20px",
      background: "#0e121a",
      borderRadius: "8px",
      border: "1px solid #00f0ff",
      color: "#fff",
      boxSizing: "border-box"
    }}>
      <h3 style={{ margin: "0 0 15px 0", color: "#00f0ff", fontSize: "1.2rem" }}>⚙️ Sovereign System Settings</h3>
      <div style={{ display: "flex", flexDirection: "column", gap: "15px" }}>
        
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "10px" }}>
          <span style={{ fontSize: "0.9rem" }}>Primary EVM Network:</span>
          <select 
            value={network} 
            onChange={handleNetworkChange}
            aria-label="Primary EVM Network"
            style={{ padding: "6px 12px", background: "#05070a", color: "#00f0ff", border: "1px solid #00f0ff", borderRadius: "4px", cursor: "pointer" }}
          >
            <option value="Base Mainnet">Base Mainnet (8453)</option>
            <option value="Base Sepolia">Base Sepolia (84532)</option>
          </select>
        </div>

        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "10px" }}>
          <span style={{ fontSize: "0.9rem" }}>x402 Micropayment Enforcement:</span>
          <input 
            type="checkbox" 
            checked={paywallEnabled} 
            onChange={(e) => setPaywallEnabled(e.target.checked)} 
            aria-label="x402 Micropayment Enforcement"
            style={{ width: "18px", height: "18px", cursor: "pointer", accentColor: "#00f0ff" }}
          />
        </div>

      </div>
    </div>
  );
}
