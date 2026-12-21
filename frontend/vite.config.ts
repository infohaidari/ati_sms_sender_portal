import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

const APP_BASE = '/ati_sms_sender_portal/ati_sms_sender_portal/'

export default defineConfig(({ command }) => ({
  plugins: [react()],
  base: command === 'build' ? APP_BASE : '/',
  server: {
    port: 5173,
    proxy: {
      '/api': {
        target: 'http://localhost/ati_sms_sender_portal/ati_sms_sender_portal',
        changeOrigin: true,
      },
      '/uploads': {
        target: 'http://localhost/ati_sms_sender_portal/ati_sms_sender_portal',
        changeOrigin: true,
      },
    },
  },
  build: {
    outDir: '../dist',
    emptyOutDir: true,
  },
}))
