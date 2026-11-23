import { createConfig, http } from 'wagmi';
import { base } from 'wagmi/chains';
import { baseAccount, walletConnect } from 'wagmi/connectors';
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

const webConnectors = [
  baseAccount({ appName: 'RCS Sovereign Connect' }),
  ...(projectId ? [walletConnect({ projectId })] : []),
];

const connectors = isMiniAppHost()
  ? [farcasterMiniApp(), ...webConnectors]
  : [...webConnectors, farcasterMiniApp()];

export const config = createConfig({
  connectors,
  chains: [base],
  transports: {
    [base.id]: http(),
  },
  ssr: false,
});
