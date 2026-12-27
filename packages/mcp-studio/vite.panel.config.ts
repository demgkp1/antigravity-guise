import { resolve } from 'node:path';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  base: '/ad-astra-studio/',
  root: resolve(__dirname, 'ui'),
  plugins: [react()],
  build: {
    outDir: resolve(__dirname, 'dist-panel'),
    emptyOutDir: true,
    assetsInlineLimit: 0,
    rollupOptions: {
      input: resolve(__dirname, 'ui/studio.html'),
    },
  },
});
