import { createConfig, http } from 'wagmi';
import { base } from 'wagmi/chains';
import { baseAccount } from 'wagmi/connectors';
import { farcasterMiniApp } from '@farcaster/miniapp-wagmi-connector';

const projectId = import.meta.env.VITE_WALLETCONNECT_PROJECT_ID || '';

const isMiniAppHost = () => {
  if (typeof window === 'undefined') return false;
  try {
    return window.self !== window.top || Boolean(window.ReactNativeWebView);
  } catch {
    return true;
  }
};

const baseConnector = baseAccount({ appName: 'RCS Sovereign Connect' });
const miniAppConnector = farcasterMiniApp();

const connectors = isMiniAppHost()
  ? [miniAppConnector, baseConnector]
  : [baseConnector, miniAppConnector];

export const config = createConfig({
  connectors,
  chains: [base],
  transports: {
    [base.id]: http(),
  },
  ssr: false,
});

let walletConnectPromise = null;

export async function getWalletConnectConnector() {
  if (!projectId) return null;
  if (!walletConnectPromise) {
    walletConnectPromise = import('wagmi/connectors').then(({ walletConnect }) =>
      walletConnect({ projectId })
    );
  }
  return walletConnectPromise;
}
