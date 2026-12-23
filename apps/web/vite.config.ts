import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.ico', 'icon-192.png', 'icon-512.png'],
      manifest: {
        name: 'ZOULA Creative Studio',
        short_name: 'ZOULA',
        description: 'AI-powered creative production studio',
        theme_color: '#7C3AED',
        background_color: '#030308',
        display: 'standalone',
        orientation: 'any',
        start_url: '/',
        icons: [
          { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: '/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any maskable' },
        ],
        categories: ['productivity', 'entertainment'],
        lang: 'he',
        dir: 'rtl',
        shortcuts: [
          { name: 'פרויקט חדש', short_name: 'חדש', description: 'צור פרויקט חדש', url: '/projects?create=music_video', icons: [{ src: '/icon-192.png', sizes: '192x192' }] },
          { name: 'המשימות שלי', short_name: 'משימות', description: 'ראה כל המשימות', url: '/jobs', icons: [{ src: '/icon-192.png', sizes: '192x192' }] },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,ico,png,svg,woff2}'],
        runtimeCaching: [
          {
            urlPattern: /^\/api\//,
            handler: 'NetworkFirst',
            options: { cacheName: 'api-cache', expiration: { maxEntries: 50, maxAgeSeconds: 300 } },
          },
        ],
      },
    }),
  ],
  server: {
    host: true,
    port: 5200,
    proxy: {
      '/api': 'http://127.0.0.1:4100',
      '/health': 'http://127.0.0.1:4100',
    },
  },
});
