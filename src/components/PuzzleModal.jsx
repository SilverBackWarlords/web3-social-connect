import React, { useState } from 'react';

// Handcrafted, logical Web3 & Blockchain riddles that rotate dynamically each day
const DAILY_RIDDLES = [
  {
    id: 1,
    riddle: "I am the immutable origin where every chain begins. Without me, no blocks can follow. What block am I?",
    answer: "genesis"
  },
  {
    id: 2,
    riddle: "I am required to compute transactions on Base L2 and Ethereum, burned to fuel the EVM. What am I?",
    answer: "gas"
  },
  {
    id: 3,
    riddle: "I am a secret 256-bit number that controls your wallet. If lost, your sovereign assets are gone forever. What am I?",
    answer: "private key"
  },
  {
    id: 4,
    riddle: "I execute automatically when conditions are met, eliminating middleman trust. What code am I?",
    answer: "smart contract"
  },
  {
    id: 5,
    riddle: "I authored the original Bitcoin whitepaper in 2008 and disappeared into mystery. Who am I?",
    answer: "satoshi"
  },
  {
    id: 6,
    riddle: "I split a network into two distinct branches, changing protocol rules permanently. What am I?",
    answer: "hard fork"
  },
  {
    id: 7,
    riddle: "I broadcast transactions, validate new blocks, and maintain consensus across the global peer-to-peer mesh. What am I?",
    answer: "node"
  },
  {
    id: 8,
    riddle: "I am Coinbase's Layer 2 solution built on the OP Stack, designed to bring millions on-chain. What am I?",
    answer: "base"
  },
  {
    id: 9,
    riddle: "I hold your cryptographic keys, sign your transactions, and connect you to decentralized apps. What am I?",
    answer: "wallet"
  },
  {
    id: 10,
    riddle: "I am a unique, non-fungible digital asset verified on a ledger that proves true ownership. What am I?",
    answer: "nft"
  }
];

/**
 * Deterministically retrieves today's unique riddle based on UTC date
 */
function getTodayRiddle() {
  const now = new Date();
  const dayOfYear = Math.floor((now - new Date(now.getFullYear(), 0, 0)) / 1000 / 60 / 60 / 24);
  const index = dayOfYear % DAILY_RIDDLES.length;
  return DAILY_RIDDLES[index];
}

export default function PuzzleModal({ isOpen, onClose, userFid, userWalletAddress, onGoldRewarded }) {
  const [answer, setAnswer] = useState('');
  const [status, setStatus] = useState({ loading: false, message: '', isError: false });

  if (!isOpen) return null;

  const todayCipher = getTodayRiddle();

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!answer.trim()) return;

    setStatus({ loading: true, message: 'Verifying cipher answer...', isError: false });

    try {
      const response = await fetch('/api/puzzle/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          answer: answer.trim().toLowerCase(),
          puzzleId: todayCipher.id,
          fid: userFid || null,
          walletAddress: userWalletAddress || null,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Failed to verify solution.');
      }

      setStatus({
        loading: false,
        message: data.message || '🧩 Cipher Solved! +50.00 Sovereign Gold Added.',
        isError: false,
      });

      if (onGoldRewarded && data.data?.goldBalance !== undefined) {
        onGoldRewarded(data.data.goldBalance);
      }

      setAnswer('');
    } catch (err) {
      setStatus({
        loading: false,
        message: err.message,
        isError: true,
      });
    }
  };

  return (
    <div style={styles.overlay}>
      <div style={styles.modal}>
        <div style={styles.header}>
          <h2 style={styles.title}>🧠 MIDDAY CIPHER QUEST</h2>
          <button style={styles.closeBtn} onClick={onClose}>✕</button>
        </div>

        {/* 📜 Active Riddle Box */}
        <div style={styles.riddleBox}>
          <div style={styles.riddleBadge}>DAILY CIPHER #{todayCipher.id}</div>
          <p style={styles.riddleText}>"{todayCipher.riddle}"</p>
        </div>

        <p style={styles.description}>
          Solve today's active Web3 riddle to unlock <b>+50.00 Sovereign Gold</b>.
        </p>

        <form onSubmit={handleSubmit} style={styles.form}>
          <input
            type="text"
            placeholder="Enter cipher solution..."
            value={answer}
            onChange={(e) => setAnswer(e.target.value)}
            disabled={status.loading}
            style={styles.input}
            autoFocus
          />

          <button
            type="submit"
            disabled={status.loading || !answer.trim()}
            style={status.loading ? { ...styles.submitBtn, opacity: 0.6 } : styles.submitBtn}
          >
            {status.loading ? 'VERIFYING...' : 'CLAIM 50.00 GOLD'}
          </button>
        </form>

        {status.message && (
          <div style={status.isError ? styles.errorBanner : styles.successBanner}>
            {status.message}
          </div>
        )}
      </div>
    </div>
  );
}

const styles = {
  overlay: {
    position: 'fixed',
    top: 0,
    left: 0,
    width: '100vw',
    height: '100vh',
    backgroundColor: 'rgba(0, 0, 0, 0.82)',
    backdropFilter: 'blur(6px)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 9999,
  },
  modal: {
    background: '#0d1117',
    border: '1px solid rgba(56, 189, 248, 0.4)',
    boxShadow: '0 0 30px rgba(56, 189, 248, 0.25)',
    borderRadius: '16px',
    padding: '24px',
    width: '90%',
    maxWidth: '440px',
    color: '#f0f6fc',
    fontFamily: 'Inter, system-ui, sans-serif',
  },
  header: {
    display: 'flex',
    justify: 'space-between',
    alignItems: 'center',
    marginBottom: '16px',
  },
  title: {
    margin: 0,
    fontSize: '1.2rem',
    color: '#38bdf8',
    fontWeight: '800',
    letterSpacing: '0.5px',
  },
  closeBtn: {
    background: 'none',
    border: 'none',
    color: '#8b949e',
    fontSize: '1.4rem',
    cursor: 'pointer',
  },
  riddleBox: {
    background: 'rgba(15, 23, 42, 0.9)',
    border: '1px solid rgba(251, 191, 36, 0.4)',
    borderRadius: '10px',
    padding: '16px',
    marginBottom: '14px',
    textAlign: 'center',
  },
  riddleBadge: {
    fontSize: '10px',
    fontWeight: '800',
    color: '#fbbf24',
    letterSpacing: '1px',
    marginBottom: '8px',
  },
  riddleText: {
    margin: 0,
    fontSize: '0.95rem',
    color: '#f8fafc',
    fontStyle: 'italic',
    lineHeight: '1.4',
  },
  description: {
    color: '#94a3b8',
    fontSize: '0.85rem',
    lineHeight: '1.4',
    marginBottom: '16px',
  },
  form: {
    display: 'flex',
    flexDirection: 'column',
    gap: '12px',
  },
  input: {
    padding: '12px 14px',
    borderRadius: '8px',
    border: '1px solid #30363d',
    background: '#161b22',
    color: '#fff',
    fontSize: '0.95rem',
    outline: 'none',
  },
  submitBtn: {
    padding: '12px',
    borderRadius: '8px',
    border: 'none',
    background: 'linear-gradient(135deg, #059669 0%, #10b981 100%)',
    color: '#fff',
    fontWeight: 'bold',
    fontSize: '0.95rem',
    cursor: 'pointer',
    letterSpacing: '1px',
    boxShadow: '0 0 12px rgba(16, 185, 129, 0.3)',
  },
  successBanner: {
    marginTop: '16px',
    padding: '10px',
    borderRadius: '8px',
    backgroundColor: 'rgba(16, 185, 129, 0.15)',
    border: '1px solid #10b981',
    color: '#34d399',
    fontSize: '0.85rem',
    textAlign: 'center',
  },
  errorBanner: {
    marginTop: '16px',
    padding: '10px',
    borderRadius: '8px',
    backgroundColor: 'rgba(239, 68, 68, 0.15)',
    border: '1px solid #ef4444',
    color: '#f87171',
    fontSize: '0.85rem',
    textAlign: 'center',
  },
};
