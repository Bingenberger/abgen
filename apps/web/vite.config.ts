import { cp } from 'node:fs/promises';
import { createReadStream, existsSync } from 'node:fs';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import react from '@vitejs/plugin-react';
import { defineConfig, type Plugin } from 'vite';

const fontsDir = fileURLToPath(new URL('../../assets/fonts', import.meta.url));

const MIME: Record<string, string> = {
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
  '.otf': 'font/otf',
  '.txt': 'text/plain; charset=utf-8',
};

/**
 * Liefert die Schriften aus `assets/fonts` unter `/fonts/…` aus – im
 * Entwicklungsserver direkt aus dem Repository, beim Build als Kopie.
 * Lizenzdateien werden mitkopiert (Rahmenbedingung 3).
 */
function fontAssets(): Plugin {
  return {
    name: 'abgen-font-assets',
    configureServer(server) {
      server.middlewares.use('/fonts', (req, res, next) => {
        const relative = normalize(decodeURIComponent((req.url ?? '/').split('?')[0] ?? '/'));
        if (relative.includes('..')) {
          res.statusCode = 403;
          res.end('Verboten');
          return;
        }
        const file = join(fontsDir, relative);
        if (!existsSync(file)) {
          next();
          return;
        }
        res.setHeader('Content-Type', MIME[extname(file)] ?? 'application/octet-stream');
        res.setHeader('Cache-Control', 'no-cache');
        createReadStream(file).pipe(res);
      });
    },
    async closeBundle() {
      if (!existsSync(fontsDir)) return;
      await cp(fontsDir, fileURLToPath(new URL('./dist/fonts', import.meta.url)), {
        recursive: true,
      });
    },
  };
}

export default defineConfig({
  plugins: [react(), fontAssets()],
  server: {
    port: 5173,
    proxy: {
      '/api': { target: 'http://127.0.0.1:3000', changeOrigin: true },
    },
  },
  // Auch die Vorschau (und damit die E2E-Tests) sprechen mit der API.
  preview: {
    port: 4173,
    proxy: {
      '/api': { target: 'http://127.0.0.1:3000', changeOrigin: true },
    },
  },
  build: {
    outDir: 'dist',
    sourcemap: true,
  },
});
