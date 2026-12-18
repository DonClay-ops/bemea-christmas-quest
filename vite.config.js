import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';
// `npm run build` -> multi-file dist for hosting. `npm run build:single` -> one portable HTML file.
export default defineConfig(({ mode }) => ({
  base: './',
  plugins: mode === 'single' ? [viteSingleFile()] : [],
  build: { outDir: mode === 'single' ? 'dist-single' : 'dist', chunkSizeWarningLimit: 1500 },
}));
