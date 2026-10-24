#!/usr/bin/env node
/**
 * Prüft die Schriften in `assets/fonts` gegen die Allowlist (Anhang B):
 *
 *  • jede verfügbare Schrift hat alle Dateien (WOFF2 für den Editor,
 *    TTF/OTF für das PDF) und ihre Lizenzdatei,
 *  • keine Schriftdatei ohne Lizenzdatei,
 *  • keine Schrift außerhalb der Allowlist.
 *
 * Bricht mit Code 1 ab, sobald ein Fehler vorliegt – damit scheitert der Build
 * (Akzeptanzkriterium 0.3).
 */
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const repoRoot = fileURLToPath(new URL('..', import.meta.url));
const fontsRoot = join(repoRoot, 'assets/fonts');
const modelDist = join(repoRoot, 'packages/model/dist/index.js');

if (!existsSync(modelDist)) {
  console.info('packages/model ist noch nicht gebaut – wird nachgeholt …');
  execFileSync('pnpm', ['--filter', '@abgen/model', 'build'], {
    cwd: repoRoot,
    stdio: 'inherit',
  });
}

const { FONTS, FONT_IDS } = await import(modelDist);

const errors = [];
const warnings = [];
const FONT_FILE = /\.(woff2|ttf|otf)$/i;

const dirFiles = (dir) =>
  existsSync(dir) && statSync(dir).isDirectory() ? readdirSync(dir) : null;

for (const id of FONT_IDS) {
  const entry = FONTS[id];
  const dir = join(fontsRoot, id);
  const files = dirFiles(dir);
  const label = `${id} (${entry.name})`;

  if (!files) {
    if (entry.status === 'available') {
      errors.push(`${label}: Verzeichnis assets/fonts/${id}/ fehlt`);
    } else {
      warnings.push(`${label}: noch nicht eingebunden – ${entry.pendingReason ?? ''}`);
    }
    continue;
  }

  const hasFontFile = files.some((file) => FONT_FILE.test(file));
  if (hasFontFile && !files.includes(entry.license.file)) {
    errors.push(`${label}: Lizenzdatei ${entry.license.file} fehlt in assets/fonts/${id}/`);
  }

  if (entry.status === 'pending') {
    warnings.push(
      `${label}: als "pending" geführt, aber Dateien liegen vor – Status in packages/model/src/fonts.ts auf "available" setzen`,
    );
    continue;
  }

  for (const file of entry.files) {
    for (const name of [file.woff2, file.print]) {
      if (!files.includes(name)) {
        errors.push(`${label}: Datei ${name} fehlt in assets/fonts/${id}/`);
      }
    }
  }
}

for (const name of dirFiles(fontsRoot) ?? []) {
  if (name.startsWith('.')) continue;
  if (!FONT_IDS.includes(name)) {
    errors.push(
      `assets/fonts/${name}/ gehört nicht zur Allowlist – nur Schriften aus Anhang B sind erlaubt`,
    );
  }
}

const available = FONT_IDS.filter((id) => FONTS[id].status === 'available');
console.info(`Schriften geprüft: ${available.length} von ${FONT_IDS.length} eingebunden.`);
for (const warning of warnings) console.warn(`  Hinweis: ${warning}`);
for (const error of errors) console.error(`  Fehler:  ${error}`);

if (errors.length > 0) {
  console.error(`\n${errors.length} Fehler – Build abgebrochen.`);
  process.exit(1);
}
