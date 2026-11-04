import React from 'react';
import ReactDOM from 'react-dom/client';
import posthog from "posthog-js";
import App from './App.jsx';

import '@rainbow-me/rainbowkit/styles.css';
import { RainbowKitProvider } from '@rainbow-me/rainbowkit';
import { WagmiProvider } from 'wagmi';
import { QueryClientProvider, QueryClient } from '@tanstack/react-query';
import { config } from './wagmi.js';

posthog.init(import.meta.env.VITE_PUBLIC_POSTHOG_KEY || "phc_w5JeFXn8pz7Rin8qYJh5xaAs9iyaY3ubHW7zYWhzsyZF", {
  api_host: import.meta.env.VITE_PUBLIC_POSTHOG_HOST || "https://us.i.posthog.com",
  disable_surveys: true,
  enable_recording_console_log: false,
  session_recording: {
    maskAllInputs: true,
    maskTextSelector: "*", // Masks all text by default; unmask safe containers if needed
    recordHeaders: false,
    recordBody: false,
  },
});

const queryClient = new QueryClient();

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <WagmiProvider config={config}>
      <QueryClientProvider client={queryClient}>
        <RainbowKitProvider>
          <App />
        </RainbowKitProvider>
      </QueryClientProvider>
    </WagmiProvider>
  </React.StrictMode>
);
