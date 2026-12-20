import { fileURLToPath, URL } from 'node:url'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  server: {
    proxy: {
      '/api': {
        // En Docker, Compose define API_PROXY_TARGET como http://backend:8000.
        target: globalThis.process.env.API_PROXY_TARGET ?? 'http://localhost:8000',
        // Conserva el Host del navegador (localhost) para cumplir ALLOWED_HOSTS.
        changeOrigin: false,
      },
    },
  },
})
