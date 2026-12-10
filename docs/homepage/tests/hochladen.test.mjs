import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { zielAusKonfig } from '../bau/konfig-pruefen.mjs';
import { pruefen } from '../bau/pruefen.mjs';
import { tempOrdner, KONFIG } from './hilfe.mjs';

const HOMEPAGE = fileURLToPath(new URL('..', import.meta.url));
const SKRIPT = path.join(HOMEPAGE, 'bau/hochladen.sh');

function hochladen(konfig, materialien = tempOrdner({ 'materialien.json': '[]' })) {
  const ordner = tempOrdner({ 'konfig.json': JSON.stringify(konfig) });
  // Ersatz für rsync: schreibt nur eine Markierung, damit der Test sieht, ob hochgeladen würde.
  const bin = tempOrdner({ rsync: `#!/bin/sh\ntouch "${ordner}/rsync-lief"\n` });
  fs.chmodSync(path.join(bin, 'rsync'), 0o755);
  const lauf = spawnSync('bash', [SKRIPT, '--probe'], {
    encoding: 'utf8',
    env: {
      ...process.env,
      ABGEN_HOMEPAGE_KONFIG: path.join(ordner, 'konfig.json'),
      ABGEN_HOMEPAGE_MATERIALIEN: materialien,
      PATH: `${bin}:${process.env.PATH}`,
    },
  });
  return { ...lauf, rsyncLief: fs.existsSync(path.join(ordner, 'rsync-lief')) };
}

test('ziel fehlt: abbruch vor rsync', () => {
  const { status, stderr, rsyncLief } = hochladen({ ...KONFIG, hochladen: {} });
  assert.notEqual(status, 0);
  assert.match(stderr, /hochladen\.ziel fehlt in konfig\.json/);
  assert.equal(rsyncLief, false);
});
test('materialien.json fehlt: abbruch vor rsync (sonst löscht --delete die Materialien)', () => {
  const { status, stderr, rsyncLief } = hochladen(KONFIG, tempOrdner({}));
  assert.notEqual(status, 0);
  assert.match(stderr, /materialien\.json fehlt/);
  assert.equal(rsyncLief, false);
});
test('tests rot: abbruch zeigt die fehler', () => {
  const skript = fs.readFileSync(SKRIPT, 'utf8');
  assert.ok(!skript.includes("*.test.mjs' > /dev/null"), 'Testausgabe darf nicht verworfen werden');
});
test('platzhalter offen: abbruch vor rsync', () => {
  const beispiel = JSON.parse(fs.readFileSync(path.join(HOMEPAGE, 'konfig.beispiel.json'), 'utf8'));
  const { status, stderr, rsyncLief } = hochladen(beispiel);
  assert.notEqual(status, 0);
  assert.match(stderr, /Platzhalter offen/);
  assert.equal(rsyncLief, false);
});
test('ziel aus gültiger konfig', () =>
  assert.equal(zielAusKonfig(KONFIG), 'nutzer@server:/var/www/abgen/'));
test('ziel muss mit / enden', () =>
  assert.throws(() => zielAusKonfig({ ...KONFIG, hochladen: { ziel: 'a:/b' } }), /mit \/ enden/));
test('strenge prüfung meldet platzhalter', () => {
  const ordner = tempOrdner({
    'index.html': '<!doctype html><html lang="de"><body><p>[NAME]</p></body></html>',
  });
  assert.match(pruefen(ordner, { platzhalterErlaubt: false }).join(), /Platzhalter offen/);
});
