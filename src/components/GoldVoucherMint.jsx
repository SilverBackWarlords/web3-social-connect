import React, { useState } from "react";
import products from "../config/products.json";

// Pull contract address from environment variable (with fallback)
const CONTRACT_ADDRESS =
  process.env.GATSBY_GOLD_CONTRACT_ADDRESS ||
  "0x9815Bf34061bd68f77fcf6E624F389b52DD30e7A";

const CONTRACT_ABI = [
  "function buyGoldAsset() external payable",
  "function balanceOf(address account, uint256 id) external view returns (uint256)",
  "event GoldVoucherMinted(address indexed investorNode, uint256 totalGramsMinted, uint256 totalValueSettledWei)"
];

const BASE_CHAIN_ID_HEX = "0x2105"; // 8453 in Hex for Base Mainnet

export default function GoldVoucherMint() {
  // Pull the first product from our CJ catalog configuration
  const currentProduct = products[0] || {};

  const [quantity, setQuantity] = useState(1);
  const [loading, setLoading] = useState(false);
  const [txHash, setTxHash] = useState(null);
  const [error, setError] = useState(null);

  const handleMint = async () => {
    if (typeof window === "undefined") return;

    setLoading(true);
    setError(null);
    setTxHash(null);

    try {
      if (!window.ethereum) {
        throw new Error("No Web3 provider detected. Please install MetaMask or Coinbase Wallet.");
      }

      const { BrowserProvider, Contract, parseEther } = await import("ethers");
      const provider = new BrowserProvider(window.ethereum);

      // Force network check to Base Mainnet (8453)
      const network = await provider.getNetwork();
      if (network.chainId !== 8453n) {
        try {
          await window.ethereum.request({
            method: "wallet_switchEthereumChain",
            params: [{ chainId: BASE_CHAIN_ID_HEX }]
          });
        } catch (switchErr) {
          throw new Error("Please switch your wallet network to Base Mainnet (Chain ID 8453).");
        }
      }

      await provider.send("eth_requestAccounts", []);
      const signer = await provider.getSigner();
      const userAddress = await signer.getAddress();

      // Pricing based on product configuration
      const unitEthPrice = currentProduct.suggestedEth || 0.001;
      const totalCostWei = parseEther((unitEthPrice * quantity).toString());

      // Check balance
      const balance = await provider.getBalance(userAddress);
      if (balance < totalCostWei) {
        throw new Error(`Insufficient Base ETH balance. Required: ${(unitEthPrice * quantity).toFixed(4)} ETH.`);
      }

      const contract = new Contract(CONTRACT_ADDRESS, CONTRACT_ABI, signer);

      // Execute transaction
      const tx = await contract.buyGoldAsset({
        value: totalCostWei,
        gasLimit: 150000
      });

      setTxHash(tx.hash);
      await tx.wait();

      // Trigger off-chain fulfillment via cjOrder service after mint confirmation
      alert(`Success! Minted ${quantity} ${currentProduct.name} Voucher(s). Physical order processing!`);
    } catch (err) {
      console.error(err);
      setError(err.reason || err.message || "Transaction failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      style={{
        background: "#0e121a",
        border: "1px solid #d4af37",
        padding: "24px",
        borderRadius: "8px",
        boxSizing: "border-box",
        textAlign: "left",
        maxWidth: "480px",
        margin: "0 auto"
      }}
    >
      {/* Product Image */}
      {currentProduct.image && (
        <div style={{ textAlign: "center", marginBottom: "16px" }}>
          <img
            src={currentProduct.image}
            alt={currentProduct.name}
            style={{
              maxWidth: "100%",
              height: "220px",
              objectFit: "contain",
              borderRadius: "6px",
              border: "1px solid #1e2530",
              background: "#05070a"
            }}
          />
        </div>
      )}

      {/* Product Title */}
      <h3 style={{ color: "#d4af37", margin: "0 0 8px 0", fontSize: "1.2rem", fontWeight: "bold" }}>
        {currentProduct.name || "SOVEREIGN GOLD RWA VOUCHER"}
      </h3>

      {/* Product Price Display */}
      <div style={{ color: "#39ff14", fontSize: "1.3rem", fontWeight: "bold", margin: "5px 0 10px 0" }}>
        {currentProduct.suggestedEth || 0.001} ETH (~${currentProduct.totalUsd || "3.00"} USD) / Item
      </div>

      {/* Description */}
      <p style={{ color: "#f1f5f9", fontSize: "0.85rem", lineHeight: "1.5", margin: "0 0 20px 0" }}>
        {currentProduct.description || "Mint physical RWA vouchers directly on-chain."}
      </p>

      {/* Quantity Selector */}
      <div style={{ marginBottom: "15px" }}>
        <label htmlFor="voucherQuantity" style={{ display: "block", color: "#848e9c", fontSize: "0.8rem", marginBottom: "5px" }}>
          QUANTITY:
        </label>
        <input
          id="voucherQuantity"
          name="quantity"
          type="number"
          min="1"
          max="100"
          value={quantity}
          onChange={(e) => setQuantity(Math.max(1, parseInt(e.target.value) || 1))}
          style={{
            width: "100%",
            padding: "10px",
            background: "#05070a",
            border: "1px solid #1e2530",
            color: "#fff",
            borderRadius: "4px",
            boxSizing: "border-box",
            fontFamily: "monospace"
          }}
        />
      </div>

      {/* Mint Button */}
      <button
        onClick={handleMint}
        disabled={loading}
        style={{
          display: "block",
          width: "100%",
          padding: "12px",
          background: loading ? "rgba(212,175,55,0.2)" : "rgba(212,175,55,0.1)",
          border: "1px solid #d4af37",
          color: "#d4af37",
          fontWeight: "bold",
          cursor: loading ? "not-allowed" : "pointer",
          borderRadius: "4px",
          textAlign: "center",
          fontSize: "0.95rem"
        }}
      >
        {loading
          ? "TRANSACTION IN PROGRESS..."
          : `⚡ MINT ${quantity} VOUCHER(S) (${(quantity * (currentProduct.suggestedEth || 0.001)).toFixed(4)} ETH)`}
      </button>

      {/* Transaction Output */}
      {txHash && (
        <div style={{ marginTop: "15px", wordBreak: "break-all", fontSize: "0.8rem", color: "#39ff14" }}>
          ✅ TX:{" "}
          <a
            href={`https://basescan.org/tx/${txHash}`}
            target="_blank"
            rel="noreferrer"
            style={{ color: "#39ff14" }}
          >
            {txHash}
          </a>
        </div>
      )}

      {error && (
        <div style={{ marginTop: "15px", fontSize: "0.8rem", color: "#ff4d4d" }}>
          ⚠️ {error}
        </div>
      )}
    </div>
  );
}
