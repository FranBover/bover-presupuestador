/// <reference types="vitest/config" />
import { execSync } from 'node:child_process'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'

/**
 * De que build es lo que se esta mirando.
 *
 * Existe porque paso de verdad: durante la tarea 3.2 estuve revisando la app en
 * `preview` y un service worker viejo estaba sirviendo un build del hito 0
 * entero desde su cache. Estuve mirando una pantalla de hace tres hitos sin
 * darme cuenta, en dos puertos distintos. Con el hash a la vista se descubre en
 * dos segundos, y eso le va a pasar a Fernando cada vez que se publique una
 * version nueva teniendo la anterior instalada desde el icono.
 *
 * Se calcula al compilar y entra como texto: no hay ninguna llamada de red ni
 * ningun archivo que leer en tiempo de ejecucion. Si git no esta —un tarball,
 * un contenedor pelado— se compila igual y lo dice.
 */
function versionDelBuild(): string {
  const fecha = new Date().toISOString().slice(0, 10)
  try {
    const hash = execSync('git rev-parse --short HEAD', { encoding: 'utf8' }).trim()
    const sucio = execSync('git status --porcelain', { encoding: 'utf8' }).trim() !== ''
    // La marca de sucio importa: un build hecho sobre cambios sin commitear no
    // se puede volver a reproducir a partir del hash que muestra.
    return `${hash}${sucio ? '+' : ''} · ${fecha}`
  } catch {
    return `sin git · ${fecha}`
  }
}

export default defineConfig({
  define: {
    // Texto literal, sustituido al compilar.
    __VERSION_DEL_BUILD__: JSON.stringify(versionDelBuild()),
  },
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
