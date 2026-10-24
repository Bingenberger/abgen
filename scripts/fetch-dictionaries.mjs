#!/usr/bin/env node
/**
 * Kopiert die Hunspell-Wörterbücher (igerman98) aus den npm-Paketen nach
 * `assets/dictionaries/<id>/`, jeweils mit Lizenzdatei. Sie werden zur
 * Laufzeit nachgeladen und nicht in das Programm gebündelt.
 *
 *   node scripts/fetch-dictionaries.mjs
 */
import { copyFile, mkdir, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const target = join(root, 'assets/dictionaries');

/** Wörterbücher je Sprachraum (Anhang: Rechtschreibprüfung de_DE/de_AT/de_CH). */
export const DICTIONARIES = {
  'de-DE': { package: 'dictionary-de', label: 'Deutsch (Deutschland)' },
  'de-AT': { package: 'dictionary-de-at', label: 'Deutsch (Österreich)' },
  'de-CH': { package: 'dictionary-de-ch', label: 'Deutsch (Schweiz)' },
};

let failed = 0;
for (const [id, entry] of Object.entries(DICTIONARIES)) {
  const directory = join(target, id);
  try {
    // Die Pakete geben nur ihren Einstiegspunkt frei; die Dateien liegen daneben.
    const source = join(root, 'node_modules', entry.package);
    await mkdir(directory, { recursive: true });
    for (const file of ['index.aff', 'index.dic', 'license']) {
      const from = join(source, file);
      if (!existsSync(from)) throw new Error(`${file} fehlt in ${entry.package}`);
      await copyFile(from, join(directory, file));
    }
    await writeFile(
      join(directory, 'HERKUNFT.txt'),
      [
        `${entry.label}`,
        `Quelle: npm-Paket ${entry.package} (igerman98, Björn Jacke)`,
        'Lizenz: GPL-2.0 oder GPL-3.0 – siehe license in diesem Verzeichnis.',
        'Die Dateien werden unverändert ausgeliefert und zur Laufzeit geladen.',
        '',
      ].join('\n'),
      'utf8',
    );
    console.info(`${id}: kopiert`);
  } catch (error) {
    failed += 1;
    console.error(`${id}: ${error instanceof Error ? error.message : String(error)}`);
  }
}

if (failed > 0) process.exit(1);
console.info('\nFertig. Die Wörterbücher liegen in assets/dictionaries/.');
