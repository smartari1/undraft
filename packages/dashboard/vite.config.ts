import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  envDir: '../..',
  server: {
    port: 5173,
    proxy: {
      '/api': {
        target: 'http://localhost:3001',
        changeOrigin: true,
      },
      '/project': {
        target: 'http://localhost:3001',
        changeOrigin: true,
      },
      '/overlay.js': {
        target: 'http://localhost:3001',
        changeOrigin: true,
      },
      '/blog': {
        target: 'http://localhost:3003',
        changeOrigin: true,
      },
    },
  },
});
