import { defineConfig, loadEnv, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { viteSingleFile } from 'vite-plugin-singlefile';
import { fileURLToPath } from 'node:url';

// Lets `npm run dev` answer /api/chat the same way Vercel does online (reads GEMINI_API_KEY from .env.local).
function chatApiForDev(mode: string): Plugin {
  return {
    name: 'codepath-chat-api-dev',
    apply: 'serve',
    configureServer(server) {
      Object.assign(process.env, loadEnv(mode, process.cwd(), ''));
      server.middlewares.use('/api/chat', (req, res) => {
        const chunks: Buffer[] = [];
        req.on('data', (c: Buffer) => chunks.push(c));
        req.on('end', async () => {
          const out = {
            status(code: number) { res.statusCode = code; return out; },
            json(body: unknown) { res.setHeader('Content-Type', 'application/json'); res.end(JSON.stringify(body)); },
          };
          try {
            const mod = await server.ssrLoadModule('/api/chat.ts');
            let body: unknown = undefined;
            try { body = JSON.parse(Buffer.concat(chunks).toString('utf8')); } catch { /* invalid JSON -> 400 */ }
            await (mod.default as (a: unknown, b: unknown) => Promise<void>)({ method: req.method, headers: req.headers, body }, out);
          } catch (e) {
            server.config.logger.error(String(e));
            out.status(500).json({ error: 'Something went wrong, please try again' });
          }
        });
      });
    },
  };
}

// `npm run dev` and `npm run build` produce a normal multi-file app.
// `npm run build:standalone` (mode "standalone") inlines everything into one HTML file.
export default defineConfig(({ mode }) => ({
  base: './',
  define: { __STANDALONE__: JSON.stringify(mode === 'standalone' || mode === 'livefake') },
  // `--mode livefake` is for automated tests only: it swaps the live-match database for an in-browser fake.
  resolve: mode === 'livefake' ? { alias: [{ find: /^(\.\.?\/)+lib\/liveStore$|^\.\/liveStore$/, replacement: fileURLToPath(new URL('./src/test/liveFake.ts', import.meta.url)) }] } : {},
  plugins: [react(), chatApiForDev(mode), ...(mode === 'standalone' || mode === 'livefake' ? [viteSingleFile()] : [])],
  build: {
    target: 'es2019',
    outDir: mode === 'standalone' ? 'dist-standalone' : mode === 'livefake' ? 'dist-livefake' : 'dist',
    chunkSizeWarningLimit: 4000,
  },
  test: {
    environment: 'node',
    include: ['src/**/*.test.{ts,tsx}'],
  },
}));
