import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const repo = fileURLToPath(new URL('../../..', import.meta.url));
const ignoriert = (p) =>
  spawnSync('git', ['check-ignore', '-q', '--no-index', p], { cwd: repo }).status === 0;

for (const p of [
  'docs/homepage/dist/index.html',
  'docs/homepage/materialien/x.ablatt',
  'docs/homepage/materialien/materialien.json',
  'docs/homepage/konfig.json',
  'docs/homepage/fotos/ausgabe/a.png',
])
  test(`ignoriert ${p}`, () => assert.ok(ignoriert(p)));

for (const p of [
  'docs/homepage/konfig.beispiel.json',
  'docs/homepage/handbuch/kapitel.json',
  'docs/homepage/bau/bau.mjs',
])
  test(`nicht ignoriert ${p}`, () => assert.ok(!ignoriert(p)));
