import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pruefen } from '../bau/pruefen.mjs';
import { tempOrdner } from './hilfe.mjs';

const doc = (body, head = '') =>
  `<!doctype html><html lang="de"><head>${head}</head><body>${body}</body></html>`;
const fehlerFuer = (dateien, optionen) => pruefen(tempOrdner(dateien), optionen);

test('saubere seite', () =>
  assert.deepEqual(
    fehlerFuer({ 'index.html': doc('<a href="b.html">b</a>'), 'b.html': doc('') }),
    [],
  ));
test('fremdes skript', () =>
  assert.equal(
    fehlerFuer({ 'index.html': doc('<script src="https://x.example/a.js"></script>') }).length,
    1,
  ));
test('google fonts', () =>
  assert.match(
    fehlerFuer({
      'index.html': doc('', '<link rel="stylesheet" href="https://fonts.googleapis.com/css">'),
    }).join(),
    /fonts\.googleapis/,
  ));
test('fremdes bild und poster', () =>
  assert.equal(
    fehlerFuer({
      'index.html': doc('<img src="//cdn.example/a.png"><video poster="http://x/p.jpg"></video>'),
    }).length,
    2,
  ));
test('css url und import', () =>
  assert.equal(
    fehlerFuer({
      'index.html': doc(''),
      's.css': '@import "https://x/a.css"; a{background:url(https://x/b.png)}',
    }).length,
    2,
  ));
test('cookie und storage in js', () =>
  assert.equal(
    fehlerFuer({
      'index.html': doc(''),
      'a.js': 'document.cookie="a";localStorage.x=1;sessionStorage.y=2',
    }).length,
    3,
  ));
test('inline-skript, on-attribut, style-attribut', () =>
  assert.equal(
    fehlerFuer({
      'index.html': doc('<script>x()</script><b onclick="y()">a</b><i style="color:red">b</i>'),
    }).length,
    3,
  ));
test('interner link auf fehlende datei', () =>
  assert.match(
    fehlerFuer({ 'index.html': doc('<a href="fehlt.html#x">x</a>') }).join(),
    /fehlt\.html/,
  ));
test('ordnerlink braucht index.html', () => {
  assert.equal(fehlerFuer({ 'index.html': doc('<a href="videos/">v</a>') }).length, 1);
  assert.deepEqual(
    fehlerFuer({ 'index.html': doc('<a href="videos/">v</a>'), 'videos/index.html': doc('') }),
    [],
  );
});
test('erlaubte externe links', () =>
  assert.deepEqual(
    fehlerFuer({
      'index.html': doc(
        '<a href="https://github.com/Bingenberger/abgen">g</a><a href="https://bingenberger.github.io/abgen/">a</a><a href="mailto:a@b.de">m</a>',
      ),
    }),
    [],
  ));
test('unbekannter externer link', () =>
  assert.equal(
    fehlerFuer({ 'index.html': doc('<a href="https://tracker.example/">t</a>') }).length,
    1,
  ));
test('platzhalter', () => {
  const dateien = { 'index.html': doc('<p>[NAME]</p>') };
  assert.match(fehlerFuer(dateien).join(), /Platzhalter offen: \[NAME\]/);
  assert.deepEqual(fehlerFuer(dateien, { platzhalterErlaubt: true }), []);
});
