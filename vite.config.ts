import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

// https://vite.dev/config/
export default defineConfig({
  // No GitHub Pages a app vive em /<nome-do-repo>/; o workflow define VITE_BASE.
  // Em desenvolvimento e em compilações locais fica '/'.
  base: process.env.VITE_BASE ?? '/',
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.ico', 'apple-touch-icon-180x180.png', 'icon.svg'],
      workbox: {
        // Inclui as letras (woff2) para a app ficar igual sem internet
        globPatterns: ['**/*.{js,css,html,woff2,svg,png,ico}'],
        // Os avisos (push) e o toque neles: public/push.js
        importScripts: ['push.js'],
        runtimeCaching: [
          {
            // Os dados do casal (só leituras). Com internet vêm sempre frescos; sem ela (ou se a
            // rede demorar mais de 6 s) mostra-se a última cópia guardada no telemóvel.
            // Fotos e ficheiros ficam de fora: precisam de internet.
            urlPattern: /^https:\/\/[a-z0-9]+\.supabase\.co\/rest\/v1\//,
            handler: 'NetworkFirst',
            options: {
              cacheName: 'dados-do-casal',
              networkTimeoutSeconds: 6,
              expiration: { maxEntries: 80, maxAgeSeconds: 60 * 60 * 24 * 60 },
              cacheableResponse: { statuses: [200] },
            },
          },
        ],
      },
      manifest: {
        name: 'Guardados dos Momos',
        short_name: 'Momos',
        description: 'O nosso cantinho: tempo juntos, notas, listas e memórias.',
        lang: 'pt-PT',
        display: 'standalone',
        orientation: 'portrait',
        theme_color: '#fff1e2',
        background_color: '#fff1e2',
        icons: [
          { src: 'pwa-64x64.png', sizes: '64x64', type: 'image/png' },
          { src: 'pwa-192x192.png', sizes: '192x192', type: 'image/png' },
          { src: 'pwa-512x512.png', sizes: '512x512', type: 'image/png' },
          {
            src: 'maskable-icon-512x512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
      },
    }),
  ],
})
