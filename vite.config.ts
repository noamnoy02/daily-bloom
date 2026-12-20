import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { viteSingleFile } from 'vite-plugin-singlefile';

export default defineConfig({
  base: './',
  plugins: [react(), viteSingleFile()],
  server: { port: 5173, host: true },
  build: { target: 'es2020', cssCodeSplit: false, assetsInlineLimit: 100000000 },
  test: { environment: 'node' },
} as any);
