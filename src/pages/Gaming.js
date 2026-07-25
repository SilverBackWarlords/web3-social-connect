import React, { useState } from "react";
import { httpsCallable } from "firebase/functions";
import { functions } from "../firebase";

const Gaming = () => {
  const [wallet, setWallet] = useState("");
  const [loading, setLoading] = useState(false);
  const [nftData, setNftData] = useState(null);

  const handleMint = async (e) => {
    e.preventDefault();
    if (!wallet.startsWith("0x") || wallet.length !== 42) {
      alert("Please enter a valid Ethereum wallet address (0x...)");
      return;
    }
    setLoading(true);
    setNftData(null);
    try {
      const mintFunction = httpsCallable(functions, "mintSilverbackSupport");
      const result = await mintFunction({ walletAddress: wallet });
      setNftData(result.data);
    } catch (err) {
      console.error("Minting error:", err);
      alert("Handshake connection failed.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-3xl p-8 shadow-inner text-white max-w-2xl mx-auto my-8">
      <h2 className="text-3xl font-bold mb-2">🎮 Sovereign Gaming Module</h2>
      <p className="text-slate-400 mb-6">Connect your identity ledger node to authorize your supporter attributes.</p>
      <form onSubmit={handleMint} className="space-y-4">
        <div>
          <label htmlFor="walletAddressInput" className="block text-sm font-mono text-cyan-400 mb-2">ENTER WALLET IDENTITY ADDRESS</label>
          <input id="walletAddressInput" type="text" value={wallet} onChange={(e) => setWallet(e.target.value)} placeholder="0x..." className="w-full bg-slate-950 border border-slate-800 rounded-xl p-4 text-emerald-400 font-mono focus:outline-none focus:border-cyan-500" disabled={loading} />
        </div>
        <button type="submit" className="w-full bg-cyan-600 hover:bg-cyan-500 text-white font-bold p-4 rounded-xl transition duration-200" disabled={loading}>
          {loading ? "⏳ Authorizing Ledger Node..." : "🦍 Claim Sovereign Handshake ($1 Mint)"}
        </button>
      </form>
      {nftData && (
        <div className="mt-8 p-6 bg-slate-950 border border-emerald-800/30 rounded-2xl">
          <h3 className="text-xl font-bold text-emerald-400 mb-2">🎉 Identity Beacon Minted Successfully!</h3>
          <div className="grid grid-cols-3 gap-3 mt-4">
            {nftData.attributes?.map((attr, i) => (
              <div key={i} className="bg-slate-900 border border-slate-800 rounded-xl p-3 text-center">
                <span className="block text-xs text-slate-500 font-mono uppercase">{attr.trait_type}</span>
                <span className="text-sm font-bold text-slate-200">{attr.value}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

export default Gaming;
