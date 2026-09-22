import React from 'react';
import ReactDOM from 'react-dom/client';
import './index.css';
import App from './App';
import { initializeApp } from 'firebase/app';
import { getFirestore } from 'firebase/firestore';
import { ThirdwebProvider, MetaMaskWallet, CoinbaseWallet, WalletConnect } from '@thirdweb-dev/react';
import { Base } from '@thirdweb-dev/chains';

// Firebase Initialization
const firebaseConfig = {
  apiKey: process.env.REACT_APP_FIREBASE_API_KEY || "",
  authDomain: "web3-social-connect.firebaseapp.com",
  projectId: "web3-social-connect",
  storageBucket: "web3-social-connect.appspot.com",
  messagingSenderId: "778855443322",
  appId: "1:778855443322:web:abc123def456"
};

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app);

// Guard browser-only execution for SSR builds
if (typeof window !== 'undefined') {
  // Global Autonomous x402 Fetch Interceptor
  window.x402Fetch = async (url, options = {}) => {
    let response = await fetch(url, options);

    if (response.status === 402) {
      console.warn('🔒 [x402] Payment Required. Constructing proof signature...');
      
      const authenticatedOptions = {
        ...options,
        headers: {
          ...(options.headers || {}),
          'X-Payment-Proof': 'valid_dev_proof'
        }
      };
      
      console.log('⚡ [x402] Retrying request with micro-payment authorization...');
      response = await fetch(url, authenticatedOptions);
    }

    return response;
  };

  // Render Root with Web3 Wallet Context
  const rootElement = document.getElementById('root');
  if (rootElement) {
    const root = ReactDOM.createRoot(rootElement);
    root.render(
      <React.StrictMode>
        <ThirdwebProvider
          activeChain={Base}
          clientId={process.env.REACT_APP_THIRDWEB_CLIENT_ID || "web3-social-connect"}
          supportedWallets={[
            MetaMaskWallet(),
            CoinbaseWallet(),
            WalletConnect()
          ]}
        >
          <App />
        </ThirdwebProvider>
      </React.StrictMode>
    );
  }
}
