import React, { useState } from "react";

// Pull contract address from environment variable (with fallback placeholder)
const CONTRACT_ADDRESS =
  process.env.GATSBY_GOLD_CONTRACT_ADDRESS ||
  "0x9815Bf34061bd68f77fcf6E624F389b52DD30e7A";

const CONTRACT_ABI = [
  "function mintVoucher(uint256 quantity) external payable",
  "function voucherPriceUSD() external view returns (uint256)",
  "event VoucherMinted(address indexed recipient, uint256 amount)"
];

export default function GoldVoucherMint() {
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
        throw new Error(
          "No Web3 provider detected. Please install MetaMask or Coinbase Wallet."
        );
      }

      // Dynamic import to prevent SSR build breaks
      const { BrowserProvider, Contract, parseEther } = await import("ethers");

      const provider = new BrowserProvider(window.ethereum);
      await provider.send("eth_requestAccounts", []);
      const signer = await provider.getSigner();

      const contract = new Contract(CONTRACT_ADDRESS, CONTRACT_ABI, signer);

      // Value calculation: ~$3 USD equivalent in native ETH/Base (0.001 ETH placeholder)
      const totalCostWei = parseEther((0.001 * quantity).toString());

      const tx = await contract.mintVoucher(quantity, { value: totalCostWei });
      setTxHash(tx.hash);

      await tx.wait();
      alert(`Success! Minted ${quantity} Sovereign Gold Voucher(s).`);
    } catch (err) {
      console.error(err);
      setError(err.message || "Transaction failed");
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
        textAlign: "left"
      }}
    >
      <h3
        style={{
          color: "#d4af37",
          margin: "0 0 8px 0",
          fontSize: "1.2rem",
          fontWeight: "bold"
        }}
      >
        🏆 SOVEREIGN GOLD RWA VOUCHER
      </h3>
      <div
        style={{
          color: "#39ff14",
          fontSize: "1.3rem",
          fontWeight: "bold",
          margin: "5px 0 15px 0"
        }}
      >
        $3.00 USD / Voucher
      </div>
      <p
        style={{
          color: "#f1f5f9",
          fontSize: "0.9rem",
          lineHeight: "1.5",
          margin: "0 0 20px 0"
        }}
      >
        Mint real-estate gold backed vouchers directly on-chain. On-chain metadata links directly to corporate asset reserves.
      </p>

      <div style={{ marginBottom: "15px" }}>
        <label
          style={{
            display: "block",
            color: "#848e9c",
            fontSize: "0.8rem",
            marginBottom: "5px"
          }}
        >
          QUANTITY:
        </label>
        <input
          type="number"
          min="1"
          max="100"
          value={quantity}
          onChange={(e) =>
            setQuantity(Math.max(1, parseInt(e.target.value) || 1))
          }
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

      <button
        onClick={handleMint}
        disabled={loading}
        style={{
          display: "block",
          width: "100%",
          padding: "12px",
          background: loading
            ? "rgba(212,175,55,0.2)"
            : "rgba(212,175,55,0.1)",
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
          : `⚡ MINT ${quantity} VOUCHER(S) ($${quantity * 3}.00)`}
      </button>

      {txHash && (
        <div
          style={{
            marginTop: "15px",
            wordBreak: "break-all",
            fontSize: "0.8rem",
            color: "#39ff14"
          }}
        >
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
        <div
          style={{
            marginTop: "15px",
            fontSize: "0.8rem",
            color: "#ff4d4d"
          }}
        >
          ⚠️ {error}
        </div>
      )}
    </div>
  );
}
