import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { viteSingleFile } from 'vite-plugin-singlefile';
import { fileURLToPath } from 'node:url';

// `npm run dev` and `npm run build` produce a normal multi-file app.
// `npm run build:standalone` (mode "standalone") inlines everything into one HTML file.
export default defineConfig(({ mode }) => ({
  base: './',
  define: { __STANDALONE__: JSON.stringify(mode === 'standalone' || mode === 'livefake') },
  // `--mode livefake` is for automated tests only: it swaps the live-match database for an in-browser fake.
  resolve: mode === 'livefake' ? { alias: [{ find: /^(\.\.?\/)+lib\/liveStore$|^\.\/liveStore$/, replacement: fileURLToPath(new URL('./src/test/liveFake.ts', import.meta.url)) }] } : {},
  plugins: [react(), ...(mode === 'standalone' || mode === 'livefake' ? [viteSingleFile()] : [])],
  build: {
    target: 'es2019',
    outDir: mode === 'standalone' ? 'dist-standalone' : mode === 'livefake' ? 'dist-livefake' : 'dist',
    chunkSizeWarningLimit: 4000,
  },
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
  },
}));
