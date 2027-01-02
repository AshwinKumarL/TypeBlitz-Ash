import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';
import { startupPlugin } from './vite-startup.js';

const isSingleFile = process.env.SINGLE_FILE === 'true';
const apiOrigin = process.env.TYPEBLITZ_API_ORIGIN || 'http://127.0.0.1:3001';

export default defineConfig({
  plugins: [startupPlugin({ inlineAssets: isSingleFile }), ...(isSingleFile ? [viteSingleFile()] : [])],
  server: {
    port: 5173,
    proxy: {
      '/api': {
        target: apiOrigin,
        changeOrigin: true,
      },
      '/ws': {
        target: apiOrigin,
        ws: true,
        changeOrigin: true,
      },
    },
  },
  build: {
    target: 'esnext',
    assetsInlineLimit: isSingleFile ? 100000000 : 4096,
    chunkSizeWarningLimit: 100000,
    cssCodeSplit: !isSingleFile,
  },
});
