import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'
import { execSync } from 'node:child_process'
import { readFileSync } from 'node:fs'

const version = (JSON.parse(readFileSync('package.json', 'utf8')) as { version: string }).version
const commit = (() => {
  try {
    return execSync('git rev-parse --short HEAD').toString().trim()
  } catch {
    return 'dev'
  }
})()

// La CLI de Tauri define TAURI_ENV_PLATFORM al correr `tauri dev` / `tauri build`.
const tauri = !!process.env.TAURI_ENV_PLATFORM

export default defineConfig({
  // Tauri imprime su propio progreso; limpiar la pantalla lo borraría.
  clearScreen: false,
  // Puerto fijo para que coincida con `devUrl` en src-tauri/tauri.conf.json.
  server: tauri ? { port: 1420, strictPort: true, watch: { ignored: ['**/src-tauri/**'] } } : undefined,
  envPrefix: ['VITE_', 'TAURI_ENV_'],
  // Versión y commit para Acerca de, Desarrollador y los reportes.
  define: { __APP_VERSION__: JSON.stringify(version), __COMMIT__: JSON.stringify(commit) },
  plugins: [
    react(),
    tailwindcss(),
    // En escritorio no hace falta service worker: la app ya viene empaquetada.
    !tauri &&
      VitePWA({
        registerType: 'autoUpdate',
        includeAssets: ['icon.svg'],
        workbox: { globPatterns: ['**/*.{js,css,html,svg,png,woff2}'], globIgnores: ['**/icon-mac-*.png'] },
        manifest: {
          name: 'Dreambook',
          short_name: 'Dreambook',
          description: 'Tableros de inspiración para cualquier cosa que puedas copiar',
          lang: 'es',
          display: 'standalone',
          background_color: '#09090C',
          theme_color: '#09090C',
          icons: [
            { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
            { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
            { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
          ],
        },
      }),
  ],
})
