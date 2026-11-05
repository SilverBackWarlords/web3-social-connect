import React, { useState } from 'react';

export default function PuzzleModal({ isOpen, onClose, userFid, userWalletAddress, onGoldRewarded }) {
  const [answer, setAnswer] = useState('');
  const [status, setStatus] = useState({ loading: false, message: '', isError: false });

  if (!isOpen) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!answer.trim()) return;

    setStatus({ loading: true, message: 'Verifying cipher answer...', isError: false });

    try {
      const response = await fetch('/api/puzzle/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          answer: answer.trim(),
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

        <p style={styles.description}>
          Solve today's active Web3 riddle broadcast on Farcaster to unlock <b>+50.00 Sovereign Gold</b>.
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
    position: 'absolute',
    top: 0,
    left: 0,
    width: '100%',
    height: '100%',
    backgroundColor: 'rgba(0, 0, 0, 0.75)',
    backdropFilter: 'blur(4px)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 1000,
  },
  modal: {
    background: '#0d1117',
    border: '1px solid #30363d',
    boxShadow: '0 0 25px rgba(0, 229, 255, 0.25)',
    borderRadius: '12px',
    padding: '24px',
    width: '90%',
    maxWidth: '420px',
    color: '#f0f6fc',
    fontFamily: 'sans-serif',
  },
  header: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: '12px',
  },
  title: {
    margin: 0,
    fontSize: '1.2rem',
    color: '#58a6ff',
    letterSpacing: '0.5px',
  },
  closeBtn: {
    background: 'none',
    border: 'none',
    color: '#8b949e',
    fontSize: '1.2rem',
    cursor: 'pointer',
  },
  description: {
    color: '#8b949e',
    fontSize: '0.9rem',
    lineHeight: '1.4',
    marginBottom: '16px',
  },
  form: {
    display: 'flex',
    flexDirection: 'column',
    gap: '12px',
  },
  input: {
    padding: '12px',
    borderRadius: '6px',
    border: '1px solid #30363d',
    background: '#161b22',
    color: '#fff',
    fontSize: '1rem',
    outline: 'none',
  },
  submitBtn: {
    padding: '12px',
    borderRadius: '6px',
    border: 'none',
    background: 'linear-gradient(135deg, #238636 0%, #2ea043 100%)',
    color: '#fff',
    fontWeight: 'bold',
    fontSize: '0.95rem',
    cursor: 'pointer',
    letterSpacing: '1px',
  },
  successBanner: {
    marginTop: '16px',
    padding: '10px',
    borderRadius: '6px',
    backgroundColor: 'rgba(46, 160, 67, 0.15)',
    border: '1px solid #2ea043',
    color: '#3fb950',
    fontSize: '0.85rem',
    textAlign: 'center',
  },
  errorBanner: {
    marginTop: '16px',
    padding: '10px',
    borderRadius: '6px',
    backgroundColor: 'rgba(248, 81, 73, 0.15)',
    border: '1px solid #f85149',
    color: '#f85149',
    fontSize: '0.85rem',
    textAlign: 'center',
  },
};
