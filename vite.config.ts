import { defineConfig } from 'vite';
import { pwa } from './build/pwa-plugin';
// Relative asset paths by default, so the same build runs at /mahjong-solitaire/ or /play/mahjong-solitaire/.
export default defineConfig({
  base: process.env.BASE_PATH || './',
  plugins: [pwa('mahjong-solitaire')],
  server: { host: '127.0.0.1', port: 5441, strictPort: true },
  preview: { host: '127.0.0.1', port: 5442, strictPort: true },
});
