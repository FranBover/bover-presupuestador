/// <reference types="vitest/config" />
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'autoUpdate',
      // Para poder probar el service worker sin compilar.
      devOptions: { enabled: true },
      includeAssets: ['favicon.ico'],
      manifest: {
        name: 'Presupuestador Bover Maderas',
        short_name: 'Bover',
        description: 'Presupuestos de muebles de MDF a medida',
        lang: 'es-AR',
        display: 'standalone',
        orientation: 'any',
        start_url: '/',
        scope: '/',
        theme_color: '#0C6C3C',
        background_color: '#FFFFFF',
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
      workbox: {
        navigateFallback: '/index.html',
        cleanupOutdatedCaches: true,
        globPatterns: ['**/*.{js,css,html,png,svg,woff2}'],
        // La fuente del icono pesa 62 KB y no se muestra en ninguna pantalla.
        globIgnores: ['**/icono-fuente*.png'],
      },
    }),
  ],
  test: {
    // El entorno por defecto sigue siendo node. Doscientos y pico de tests
    // puros no tienen por que pagar el costo de montar un DOM: los de
    // componente llevan // @vitest-environment jsdom arriba del archivo.
    environment: 'node',
    include: ['src/**/*.test.{ts,tsx}'],
  },
})
