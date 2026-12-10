import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { bau } from '../bau/bau.mjs';
import { pruefen } from '../bau/pruefen.mjs';
import { ladeKonfig, offenePlatzhalter } from '../bau/rechtliches.mjs';
import { tempOrdner, KONFIG } from './hilfe.mjs';
import { fileURLToPath } from 'node:url';

const HOMEPAGE = fileURLToPath(new URL('..', import.meta.url));
const APP = 'https://bingenberger.github.io/abgen/';
const RELEASE = 'https://github.com/Bingenberger/abgen/releases/latest/download/abgen.html';

let ziel;
test('baut startseite, impressum, datenschutz', async () => {
  ziel = tempOrdner();
  await bau({ ziel, konfig: KONFIG, ohneMedien: true });
  for (const datei of [
    'index.html',
    'impressum.html',
    'datenschutz.html',
    'stil/seite.css',
    'logo.svg',
  ])
    assert.ok(fs.existsSync(path.join(ziel, datei)), datei);
});
test('ausgabe besteht die prüfung', () => assert.deepEqual(pruefen(ziel), []));
test('startseite verlinkt app und neueste html-datei', () => {
  const html = fs.readFileSync(path.join(ziel, 'index.html'), 'utf8');
  assert.ok(html.includes(`href="${APP}"`));
  assert.ok(html.includes(`href="${RELEASE}"`));
});
test('keine unbestätigten versprechen', () => {
  for (const datei of ['index.html', 'datenschutz.html', 'impressum.html']) {
    const html = fs.readFileSync(path.join(ziel, datei), 'utf8').toLowerCase();
    assert.ok(!html.includes('kostenlos') && !html.includes('ohne anmeldung'), datei);
  }
});
test('impressum zeigt konfig', () => {
  const html = fs.readFileSync(path.join(ziel, 'impressum.html'), 'utf8');
  assert.ok(html.includes('Erika Muster') && html.includes('12345 Musterstadt'));
});
test('datenschutz nennt speicherdauer und keine cookies', () => {
  const html = fs.readFileSync(path.join(ziel, 'datenschutz.html'), 'utf8');
  assert.ok(html.includes('14 Tage'));
  assert.match(html, /keine Cookies/);
});
test('beispielkonfig hat offene platzhalter', () => {
  const k = ladeKonfig(path.join(HOMEPAGE, 'konfig.beispiel.json'));
  assert.ok(offenePlatzhalter(k).includes('[NAME]'));
  assert.deepEqual(offenePlatzhalter(KONFIG), []);
});

test('htaccess in der wurzel: strenge csp und mime-typen', () => {
  const h = fs.readFileSync(path.join(ziel, '.htaccess'), 'utf8');
  assert.match(h, /Content-Security-Policy "default-src 'self'/);
  assert.ok(!h.includes('unsafe-inline'));
  assert.match(h, /AddType text\/vtt \.vtt/);
  assert.match(h, /Options -Indexes/);
});
