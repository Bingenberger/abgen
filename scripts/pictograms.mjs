#!/usr/bin/env node
/**
 * Übernimmt die Piktogramme aus Tabler Icons (MIT) in das Render-Paket.
 *
 * Liest die Outline-Symbole der Zuordnung unten, wirft das unsichtbare
 * Hintergrundrechteck weg, verbindet die Pfade zu einem `d` und schreibt
 * `packages/render/src/fields/pictograms.generated.ts`. Die Datei wird
 * eingecheckt; zur Laufzeit wird nichts nachgeladen.
 *
 * Bricht mit Code 1 ab, wenn die Tabler-Version nicht stimmt, ein Symbol fehlt
 * oder ein Symbol andere Elemente als <path> enthält.
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as prettier from 'prettier';

const VERSION = '3.55.0';
const repoRoot = fileURLToPath(new URL('..', import.meta.url));
const tablerRoot = join(repoRoot, 'node_modules/@tabler/icons');
const target = join(repoRoot, 'packages/render/src/fields/pictograms.generated.ts');

/** Schlüssel im Modell → Tabler-Name (Reihenfolge wie PICTOGRAM_SYMBOLS). */
const TABLER = {
  single: 'user',
  partner: 'users',
  group: 'users-group',
  present: 'presentation',
  quiet: 'volume-off',
  read: 'book',
  write: 'pencil',
  paint: 'brush',
  cut: 'scissors',
  listen: 'ear',
  speak: 'message-circle',
  think: 'bubble',
  check: 'circle-check',
  tick: 'square-check',
  underline: 'underline',
  connect: 'line',
  calculate: 'math-symbols',
  lay: 'puzzle',
  point: 'hand-finger',
  lookup: 'search',
  computer: 'device-laptop',
  ruler: 'ruler-2',
  eraser: 'eraser',
  notebook: 'notebook',
  book: 'book-2',
  dictionary: 'abc',
  abacus: 'abacus',
  dice: 'dice-5',
  counters: 'circles',
  tablet: 'device-tablet',
  headphones: 'headphones',
  time: 'hourglass',
  tip: 'bulb',
  extra: 'star',
  homework: 'home',
};

const BACKGROUND = 'M0 0h24v24H0z';

function fail(message) {
  console.error(`Piktogramme: ${message}`);
  process.exit(1);
}

const pkg = JSON.parse(readFileSync(join(tablerRoot, 'package.json'), 'utf8'));
if (pkg.version !== VERSION) fail(`@tabler/icons ${pkg.version} statt ${VERSION}`);

const lines = Object.entries(TABLER).map(([key, name]) => {
  const file = join(tablerRoot, 'icons/outline', `${name}.svg`);
  if (!existsSync(file)) fail(`Tabler-Symbol „${name}“ fehlt`);
  const svg = readFileSync(file, 'utf8');
  const inner = svg.slice(svg.indexOf('>', svg.indexOf('<svg')) + 1, svg.lastIndexOf('</svg>'));
  const elements = [...inner.matchAll(/<([a-z]+)\b/g)].map((match) => match[1]);
  const foreign = elements.filter((tag) => tag !== 'path');
  if (foreign.length) fail(`„${name}“ enthält <${foreign.join('>, <')}>`);
  const paths = [...inner.matchAll(/<path\b[^>]*\sd="([^"]+)"/g)]
    .map((match) => match[1])
    .filter((d) => d !== BACKGROUND);
  if (!paths.length) fail(`„${name}“ hat keine Pfade`);
  return `  ${key}: '${paths.join(' ')}', // ${name}`;
});

const source = `// Erzeugt von scripts/pictograms.mjs aus @tabler/icons ${VERSION}
// (MIT, © Paweł Kuna, https://tabler.io/icons) – nicht von Hand ändern.
// Lizenztext: docs/lizenzen/tabler-icons.txt

/** Pfade der Tabler-Piktogramme im Raster 24 × 24. */
export const TABLER_PATHS = {
${lines.join('\n')}
} as const;
`;
// Wie das übrige Projekt formatiert, damit ein zweiter Lauf nichts ändert.
const options = (await prettier.resolveConfig(target)) ?? {};
writeFileSync(target, await prettier.format(source, { ...options, filepath: target }));
console.log(`Piktogramme: ${lines.length} Symbole nach ${target.slice(repoRoot.length)}`);
