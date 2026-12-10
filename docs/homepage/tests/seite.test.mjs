import { test } from 'node:test';
import assert from 'node:assert/strict';
import { seite, zurWurzel } from '../bau/seite.mjs';

test('relative pfade aus unterordner', () => {
  const html = seite({ titel: 'A', pfad: 'handbuch/a.html', inhalt: '<p>x</p>' });
  assert.match(html, /href="\.\.\/stil\/seite\.css"/);
  assert.match(html, /<html lang="de">/);
});
test('zur wurzel', () => {
  assert.equal(zurWurzel('index.html'), '');
  assert.equal(zurWurzel('handbuch/a.html'), '../');
});
test('titel wird escaped', () =>
  assert.match(
    seite({ titel: 'a<b', pfad: 'index.html', inhalt: '' }),
    /<title>a&lt;b – abgen<\/title>/,
  ));
test('aktiver navigationspunkt', () => {
  const html = seite({ titel: 'V', pfad: 'videos/index.html', inhalt: '' });
  assert.match(html, /<a href="index\.html" aria-current="page">Videos<\/a>/);
  assert.equal((html.match(/aria-current/g) ?? []).length, 1);
});
