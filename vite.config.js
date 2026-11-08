import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'path';

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    host: '0.0.0.0',
    proxy: {
      '/api': {
        target: 'http://localhost:3000',
        changeOrigin: true,
        secure: false,
      },
      '/mcp': {
        target: 'http://localhost:3000',
        changeOrigin: true,
        secure: false,
      },
    },
  },
  resolve: {
    alias: {
      process: 'process/browser',
      stream: 'stream-browserify',
      util: 'util',
      https: 'https-browserify',
      http: 'stream-http',
      url: 'url',
      buffer: 'buffer',
    },
  },
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    chunkSizeWarningLimit: 1000,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (!id.includes('node_modules')) return;
          const m = id.match(/.*node_modules\/((?:@[^/]+\/)?[^/]+)/);
          const pkg = m ? m[1] : '';
          if (['react', 'react-dom', 'scheduler'].includes(pkg)) return 'react-vendor';
          if (['viem', 'wagmi', 'ox', '@rainbow-me/rainbowkit'].includes(pkg)) return 'web3-vendor';
          return 'vendor';
        },
      },
    },
  },
});
