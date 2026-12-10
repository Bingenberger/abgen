import { test } from 'node:test';
import assert from 'node:assert/strict';
import { md, escape } from '../bau/md.mjs';

test('überschrift mit id und umlaut', () =>
  assert.equal(md('## Größe ändern').html, '<h2 id="groesse-aendern">Größe ändern</h2>'));
test('escaped sonderzeichen', () =>
  assert.equal(md('3 < 5 & "a"').html, '<p>3 &lt; 5 &amp; &quot;a&quot;</p>'));
test('rohes html wird escaped', () =>
  assert.ok(!md('<script>x</script>').html.includes('<script>')));
test('liste, fett, link', () =>
  assert.equal(
    md('- **a** [b](c.html)').html,
    '<ul><li><strong>a</strong> <a href="c.html">b</a></li></ul>',
  ));
test('nummerierte liste', () =>
  assert.equal(md('1. eins\n2. zwei').html, '<ol><li>eins</li><li>zwei</li></ol>'));
test('kursiv und code', () =>
  assert.equal(md('*a* und `b<c`').html, '<p><em>a</em> und <code>b&lt;c</code></p>'));
test('bild allein im absatz steht ohne <p>', () =>
  assert.equal(md('![Alt](bild:start)', { bild: (n, a) => `[${n}|${a}]` }).html, '[start|Alt]'));
test('bild im fließtext bleibt im absatz', () =>
  assert.equal(md('a ![Alt](bild:s)', { bild: (n) => `[${n}]` }).html, '<p>a [s]</p>'));
test('link ruft rückruf', () =>
  assert.equal(
    md('[x](kapitel:a)', { link: (z) => z.replace('kapitel:', '') + '.html' }).html,
    '<p><a href="a.html">x</a></p>',
  ));
test('tabelle', () =>
  assert.match(md('| a | b |\n|---|---|\n| 1 | 2 |').html, /<table>.*<th>a<\/th>.*<td>2<\/td>/s));
test('tipp-kasten', () =>
  assert.match(
    md('> **Tipp:** Text').html,
    /<aside class="tipp"><p><strong>Tipp:<\/strong> Text<\/p><\/aside>/,
  ));
test('taste', () =>
  assert.equal(md('[[Strg]] + [[Z]]').html, '<p><kbd>Strg</kbd> + <kbd>Z</kbd></p>'));
test('absätze getrennt durch leerzeile', () =>
  assert.equal(md('a\nb\n\nc').html, '<p>a b</p>\n<p>c</p>'));
test('ueberschriften-liste', () =>
  assert.deepEqual(md('# A\n## B').ueberschriften, [
    { ebene: 1, text: 'A', id: 'a' },
    { ebene: 2, text: 'B', id: 'b' },
  ]));
test('escape', () =>
  assert.equal(escape(`<a href="x">'&`), '&lt;a href=&quot;x&quot;&gt;&#39;&amp;'));
test('id-präfix für sammelseiten', () =>
  assert.equal(md('## A', { idPraefix: 'k--' }).html, '<h2 id="k--a">A</h2>'));

test('code und tasten im linktext', () => {
  assert.equal(
    md('[auf `Speichern` mit [[Strg]]](a.html)').html,
    '<p><a href="a.html">auf <code>Speichern</code> mit <kbd>Strg</kbd></a></p>',
  );
});
