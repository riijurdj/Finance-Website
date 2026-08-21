import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['apple-touch-icon.png'],
      // No runtimeCaching entries for /api/* — financial data must always hit
      // the network fresh, never serve a stale cached balance or price. Only
      // the app shell (JS/CSS/fonts) is precached, via the default globPatterns.
      manifest: {
        name: 'FinanceAI — AI-Powered Personal Finance',
        short_name: 'FinanceAI',
        description: 'AI-powered personal finance: portfolio, expenses, budgets, and trading signals.',
        theme_color: '#0a6cff',
        background_color: '#f5f5f7',
        display: 'standalone',
        start_url: '/dashboard',
        scope: '/',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
    }),
  ],
  server: {
    port: 5173,
  },
});
