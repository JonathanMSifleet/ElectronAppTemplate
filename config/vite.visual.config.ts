import { resolve } from 'node:path';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  root: resolve(__dirname, '../src/renderer'),
  plugins: [tailwindcss(), react()],
  resolve: {
    alias: {
      '@renderer': resolve(__dirname, '../src/renderer'),
      '@features/renderer-views': resolve(__dirname, '../src/renderer/views/registry/all.ts'),
    },
  },
  build: {
    outDir: resolve(__dirname, '../.e2e-dist'),
    emptyOutDir: true,
  },
  preview: {
    host: '127.0.0.1',
    port: 4173,
    strictPort: true,
  },
  server: {
    host: '127.0.0.1',
    port: 4173,
    strictPort: true,
  },
});
