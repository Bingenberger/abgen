// Gemeinsame Test-Hilfen: temporäre Ordner und Dateien.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

export function tempOrdner(dateien = {}) {
  const ordner = fs.mkdtempSync(path.join(os.tmpdir(), 'homepage-'));
  for (const [name, inhalt] of Object.entries(dateien)) {
    const ziel = path.join(ordner, name);
    fs.mkdirSync(path.dirname(ziel), { recursive: true });
    fs.writeFileSync(ziel, inhalt);
  }
  return ordner;
}

export const KONFIG = {
  impressum: {
    name: 'Erika Muster',
    anschrift: ['Musterweg 1', '12345 Musterstadt'],
    email: 'post@example.org',
  },
  datenschutz: { speicherdauerLogs: '14 Tage' },
  hochladen: { ziel: 'nutzer@server:/var/www/abgen/' },
};

// Gültige .ablatt aus Beispiel 1 der KI-Anleitung (wie docs/videos/aufnahme/demo.py).
import { createRequire } from 'node:module';
const REPO = path.resolve(import.meta.dirname, '../../..');
const { zipSync, strToU8 } = createRequire(path.join(REPO, 'apps/web/package.json'))('fflate');

export function beispielAblatt(ziel, nummer = 1) {
  const anleitung = fs.readFileSync(path.join(REPO, 'docs/ki-anleitung/teil-1.md'), 'utf8');
  const bloecke = [...anleitung.matchAll(/```json ablatt-beispiel\n([\s\S]*?)\n```/g)];
  const dokument = JSON.parse(bloecke[nummer - 1][1]);
  const manifest = {
    format: 'ablatt',
    version: 1,
    title: dokument.meta.title,
    createdAt: dokument.meta.createdAt,
    generator: 'test',
  };
  fs.mkdirSync(path.dirname(ziel), { recursive: true });
  fs.writeFileSync(
    ziel,
    zipSync({
      'manifest.json': strToU8(JSON.stringify(manifest)),
      'document.json': strToU8(JSON.stringify(dokument)),
    }),
  );
  return ziel;
}
