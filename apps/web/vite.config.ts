import { cp } from 'node:fs/promises';
import { createReadStream, existsSync } from 'node:fs';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { IncomingMessage, ServerResponse } from 'node:http';
import react from '@vitejs/plugin-react';
import { readFileSync } from 'node:fs';
import { defineConfig, type Plugin } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

const fontsDir = fileURLToPath(new URL('../../assets/fonts', import.meta.url));
const dictionariesDir = fileURLToPath(new URL('../../assets/dictionaries', import.meta.url));

const MIME: Record<string, string> = {
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
  '.otf': 'font/otf',
  '.txt': 'text/plain; charset=utf-8',
  '.aff': 'text/plain; charset=utf-8',
  '.dic': 'text/plain; charset=utf-8',
};

/**
 * Liefert Schriften und Wörterbücher aus `assets/` unter `/fonts/…` und
 * `/dictionaries/…` aus – im Entwicklungsserver direkt aus dem Repository,
 * beim Build als Kopie. Lizenzdateien kommen mit (Rahmenbedingung 3 und 4).
 */
function staticAssets(): Plugin {
  const serve =
    (directory: string) =>
    (req: IncomingMessage, res: ServerResponse, next: (error?: unknown) => void) => {
      const relative = normalize(decodeURIComponent((req.url ?? '/').split('?')[0] ?? '/'));
      if (relative.includes('..')) {
        res.statusCode = 403;
        res.end('Verboten');
        return;
      }
      const file = join(directory, relative);
      if (!existsSync(file)) {
        next();
        return;
      }
      res.setHeader('Content-Type', MIME[extname(file)] ?? 'application/octet-stream');
      res.setHeader('Cache-Control', 'no-cache');
      createReadStream(file).pipe(res);
    };

  return {
    name: 'abgen-static-assets',
    configureServer(server) {
      server.middlewares.use('/fonts', serve(fontsDir));
      server.middlewares.use('/dictionaries', serve(dictionariesDir));
    },
    configurePreviewServer(server) {
      server.middlewares.use('/fonts', serve(fontsDir));
      server.middlewares.use('/dictionaries', serve(dictionariesDir));
    },
    async closeBundle() {
      for (const [source, name] of [
        [fontsDir, 'fonts'],
        [dictionariesDir, 'dictionaries'],
      ] as const) {
        if (!existsSync(source)) continue;
        await cp(source, fileURLToPath(new URL(`./dist/${name}`, import.meta.url)), {
          recursive: true,
        });
      }
    },
  };
}

/**
 * `#backend`: Server-Fassung (`src/backend/server.ts`) oder – mit `--mode html` – die
 * HTML-Fassung ohne Server (`src/backend/browser/index.ts`).
 */
export function backendAlias(mode: string): Record<string, string> {
  const file = mode === 'html' ? './src/backend/browser/index.ts' : './src/backend/server.ts';
  return { '#backend': fileURLToPath(new URL(file, import.meta.url)) };
}

/**
 * HTML-Fassung: keine Web-App-Hülle (Manifest, Service Worker), das Symbol eingebettet –
 * alles muss in der einen Datei stecken.
 */
function htmlEdition(): Plugin {
  const icon = readFileSync(fileURLToPath(new URL('./public/icon.svg', import.meta.url)), 'utf8');
  return {
    name: 'abgen-html-edition',
    transformIndexHtml: (html) =>
      html
        .replace(/\s*<link rel="manifest"[^>]*>/, '')
        .replace(
          /href="\/icon\.svg"/,
          `href="data:image/svg+xml;charset=utf-8,${encodeURIComponent(icon)}"`,
        )
        .replace(
          '<title>Arbeitsblatt-Editor</title>',
          '<title>abgen – Arbeitsblätter gestalten</title>',
        ),
  };
}

export default defineConfig(({ mode }) => ({
  plugins:
    mode === 'html'
      ? [react(), htmlEdition(), viteSingleFile({ removeViteModuleLoader: true })]
      : [react(), staticAssets()],
  resolve: { alias: backendAlias(mode) },
  ...(mode === 'html' ? { publicDir: false as const } : {}),
  server: {
    port: 5173,
    proxy: {
      // `ws` erlaubt das gemeinsame Bearbeiten über WebSocket (Phase 8.4).
      '/api': { target: 'http://127.0.0.1:3000', changeOrigin: true, ws: true },
    },
  },
  // Auch die Vorschau (und damit die E2E-Tests) sprechen mit der API.
  preview: {
    port: 4173,
    proxy: {
      // `ws` erlaubt das gemeinsame Bearbeiten über WebSocket (Phase 8.4).
      '/api': { target: 'http://127.0.0.1:3000', changeOrigin: true, ws: true },
    },
  },
  build:
    mode === 'html'
      ? { outDir: 'dist-html', sourcemap: false, emptyOutDir: true }
      : { outDir: 'dist', sourcemap: true },
}));
