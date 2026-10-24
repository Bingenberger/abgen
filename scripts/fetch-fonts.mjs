#!/usr/bin/env node
/**
 * Lädt die Allowlist-Schriften von ihren Originalquellen nach
 * `assets/fonts/<id>/` und erzeugt daraus WOFF2 für den Editor.
 *
 *   node scripts/fetch-fonts.mjs [<id> …]
 */
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { FONT_SOURCES, MANUAL_FONTS } from './font-sources.mjs';

const fontsRoot = fileURLToPath(new URL('../assets/fonts', import.meta.url));
const wanted = process.argv.slice(2);

async function download(url) {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`${response.status} ${response.statusText} für ${url}`);
  }
  return Buffer.from(await response.arrayBuffer());
}

async function writeIfChanged(path, data) {
  if (existsSync(path)) {
    const existing = await readFile(path);
    if (existing.equals(data)) return 'unverändert';
  }
  await writeFile(path, data);
  return 'geschrieben';
}

/** TTF/OTF → WOFF2 über wawoff2 (reines JS, keine Systemabhängigkeit). */
async function toWoff2(input) {
  const { compress } = await import('wawoff2');
  return Buffer.from(await compress(input));
}

async function fetchEntry(id, source, dir) {
  await mkdir(dir, { recursive: true });
  const licenseData = await download(source.license.url);
  const licenseState = await writeIfChanged(join(dir, source.license.name), licenseData);
  console.info(`  ${source.license.name}: ${licenseState}`);

  for (const [name, url] of Object.entries(source.files)) {
    const data = await download(url);
    console.info(`  ${name}: ${await writeIfChanged(join(dir, name), data)}`);
    const woff2Name = name.replace(/\.(ttf|otf)$/, '.woff2');
    if (source.woff2?.[woff2Name]) continue; // kommt direkt von der Quelle
    const woff2 = await toWoff2(data);
    console.info(`  ${woff2Name}: ${await writeIfChanged(join(dir, woff2Name), woff2)} (erzeugt)`);
  }

  for (const [name, url] of Object.entries(source.woff2 ?? {})) {
    const data = await download(url);
    console.info(`  ${name}: ${await writeIfChanged(join(dir, name), data)}`);
  }

  if (source.extra) {
    await fetchEntry(id, source.extra, dir);
  }
}

let failed = 0;
for (const [id, source] of Object.entries(FONT_SOURCES)) {
  if (wanted.length > 0 && !wanted.includes(id)) continue;
  console.info(`\n${id}`);
  try {
    await fetchEntry(id, source, join(fontsRoot, id));
  } catch (error) {
    failed += 1;
    console.error(`  Fehler: ${error instanceof Error ? error.message : String(error)}`);
  }
}

if (wanted.length === 0) {
  console.info('\nManuell zu beschaffen (Anhang D):');
  for (const [id, hint] of Object.entries(MANUAL_FONTS)) {
    console.info(`  ${id}: ${hint}`);
  }
}

if (failed > 0) {
  console.error(`\n${failed} Schrift(en) konnten nicht geladen werden.`);
  process.exit(1);
}
console.info('\nFertig. Prüfung mit: pnpm fonts:check');
