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
