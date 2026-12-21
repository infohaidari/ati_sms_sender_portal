import path from 'path';
import react from '@vitejs/plugin-react';
import {defineConfig} from 'vite';

const phpProxyTarget = process.env.PHP_API_TARGET?.trim();

export default defineConfig(() => {
  return {
    root: path.resolve(__dirname, 'frontend'),
    base: process.env.VITE_APP_BASE || '/',
    plugins: [react()],
    optimizeDeps: {
      include: ['react', 'react-dom', 'react-dom/client', 'react-router-dom'],
    },
    resolve: {
      dedupe: ['react', 'react-dom'],
    },
    server: {
      port: 3000,
      host: '0.0.0.0',
      hmr: process.env.DISABLE_HMR !== 'true',
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
      ...(phpProxyTarget
        ? {
            proxy: {
              '/api': {
                target: phpProxyTarget,
                changeOrigin: true,
              },
              '/uploads': {
                target: phpProxyTarget,
                changeOrigin: true,
              },
            },
          }
        : {}),
    },
    build: {
      outDir: path.resolve(__dirname, 'dist'),
      emptyOutDir: true,
    },
  };
});
