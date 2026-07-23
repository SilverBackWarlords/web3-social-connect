import React, { useState } from 'react';

interface GoogleWalletButtonProps {
  userId: string;
  fullName: string;
  verificationTier: 'Verified Member' | 'Elite VIP' | 'Founding Node';
  cryptoWalletAddress: string;
}

export const GoogleWalletButton: React.FC<GoogleWalletButtonProps> = ({
  userId,
  fullName,
  verificationTier,
  cryptoWalletAddress
}) => {
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const handleAddToWallet = async () => {
    setLoading(true);
    setError(null);

    try {
      // Direct POST request handshake layer to your Next.js API routing track
      const response = await fetch('/api/wallet/mint-pass', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId, fullName, verificationTier, cryptoWalletAddress })
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Failed to generate secure wallet pass token logs.');
      }

      // Automatically redirect client viewport window straight to official Google Wallet UI wrapper
      if (data.url) {
        // Send custom event parameters straight to your GA4 console
        if (typeof window !== "undefined" && (window as any).gtag) {
          (window as any).gtag('event', 'wallet_mint', {
            'tier': verificationTier,
            'network': 'Base'
          });
        }

        window.location.href = data.url;
      }
    } catch (err: any) {
      console.error('FRONTEND WALLET TRANSACTION EXCEPTION:', err.message);
      setError(err.message || 'An unexpected networking connection exception error occurred.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '12px' }}>
      <button
        onClick={handleAddToWallet}
        disabled={loading}
        style={{
          background: '#000000',
          color: '#ffffff',
          border: '1px solid #5f6368',
          borderRadius: '4px',
          padding: '12px 24px',
          fontFamily: '"Google Sans", Roboto, Helvetica, Arial, sans-serif',
          fontSize: '16px',
          fontWeight: 500,
          cursor: loading ? 'not-allowed' : 'pointer',
          display: 'flex',
          alignItems: 'center',
          gap: '8px',
          transition: 'background 0.2s, box-shadow 0.2s',
          boxShadow: '0 1px 3px rgba(0,0,0,0.3)'
        }}
      >
        {loading ? (
          <span>PROCESSING SECURE MINT ENGINE...</span>
        ) : (
          <>
            <img 
              src="https://wikimedia.org" 
              alt="Google Wallet Badge Vector Graphic Layout" 
              style={{ width: '24px', height: '24px' }}
            />
            <span>Add to Google Wallet</span>
          </>
        )}
      </button>

      {error && (
        <span style={{ color: '#ea4335', fontSize: '14px', fontWeight: 'bold', textAlign: 'center' }}>
          ⚠️ CONFIGURATION ERROR: {error}
        </span>
      )}
    </div>
  );
};
