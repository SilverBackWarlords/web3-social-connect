import React from 'react';
import { GoogleWalletButton } from '../components/wallet/GoogleWalletButton';

const WalletTestPage: React.FC = () => {
  // Production-ready mock payload data mimicking an authentic platform log
  const mockUserPayload = {
    userId: "W3SC-064164611-X99",
    fullName: "Apex Founder Alpha",
    verificationTier: "Elite VIP" as const,
    cryptoWalletAddress: "0x71C7656EC7ab88b098defB751B7401B5f6d1476B"
  };

  return (
    <main style={{
      background: '#03060f',
      color: '#ffffff',
      minHeight: '100vh',
      display: 'flex',
      flexDirection: 'column',
      justifyContent: 'center',
      alignItems: 'center',
      fontFamily: 'sans-serif',
      padding: '24px'
    }}>
      <div style={{
        background: '#0a101f',
        border: '1px solid #1e293b',
        borderRadius: '12px',
        padding: '32px',
        maxWidth: '440px',
        width: '100%',
        boxShadow: '0 10px 25px -5px rgba(0, 0, 0, 0.3)',
        textAlign: 'center'
      }}>
        <h2 style={{ margin: '0 0 8px 0', fontSize: '22px', fontWeight: 600 }}>
          Ecosystem Pass Hub
        </h2>
        <p style={{ color: '#94a3b8', fontSize: '14px', margin: '0 0 24px 0' }}>
          Verify credentials and mint your decentralized ID pass straight to your physical mobile wallet engine.
        </p>

        {/* Integrated Core Action Interface Element */}
        <GoogleWalletButton 
          userId={mockUserPayload.userId}
          fullName={mockUserPayload.fullName}
          verificationTier={mockUserPayload.verificationTier}
          cryptoWalletAddress={mockUserPayload.cryptoWalletAddress}
        />
      </div>
    </main>
  );
};

export default WalletTestPage;
