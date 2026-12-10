import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  ladeHandbuch,
  kapitelSeite,
  inhaltSeite,
  druckSeite,
  fotoNamen,
} from '../bau/handbuch.mjs';
import { videoListe } from '../bau/videos.mjs';
import { tempOrdner } from './hilfe.mjs';

const HOMEPAGE = fileURLToPath(new URL('..', import.meta.url));
const VIDEOS = [{ name: '01-erstes-blatt', titel: 'Dein erstes Arbeitsblatt', beschreibung: 'B' }];

function handbuch(kapitel, dateien) {
  return tempOrdner({ 'kapitel.json': JSON.stringify(kapitel), ...dateien });
}
const zwei = () =>
  handbuch(
    [
      { datei: 'a.md', titel: 'A' },
      { datei: 'b.md', titel: 'B', video: '01-erstes-blatt' },
    ],
    {
      'a.md':
        '# A\n\n## Erster Schritt\n\nSiehe [B](kapitel:b#los).\n\n![Die Übersicht](bild:uebersicht)',
      'b.md': '# B\n\n## Los\n\nText.',
    },
  );

test('gültiges handbuch', () => {
  const { kapitel, fehler } = ladeHandbuch(zwei(), { videos: VIDEOS, fotos: ['uebersicht'] });
  assert.deepEqual(fehler, []);
  assert.equal(kapitel[0].slug, 'a');
  assert.match(kapitel[0].html, /<a href="b\.html#los">B<\/a>/);
  assert.match(
    kapitel[0].html,
    /<figure class="foto"><a href="bilder\/uebersicht\.png"><img src="bilder\/uebersicht\.png" alt="Die Übersicht"/,
  );
  assert.equal(kapitel[1].video.name, '01-erstes-blatt');
});
test('unbekanntes video', () => {
  const ordner = handbuch([{ datei: 'a.md', titel: 'A', video: '99-gibts-nicht' }], {
    'a.md': '# A',
  });
  assert.match(
    ladeHandbuch(ordner, { videos: VIDEOS, fotos: [] }).fehler.join(),
    /a\.md: Video „99-gibts-nicht“ gibt es nicht/,
  );
});
test('fehlendes foto', () => {
  const ordner = handbuch([{ datei: 'a.md', titel: 'A' }], {
    'a.md': '# A\n\n![x](bild:gibtsnicht)',
  });
  assert.match(
    ladeHandbuch(ordner, { videos: VIDEOS, fotos: [] }).fehler.join(),
    /Bildschirmfoto „gibtsnicht“ fehlt in fotos\.py/,
  );
});
test('unbekanntes kapitel im link', () => {
  const ordner = handbuch([{ datei: 'a.md', titel: 'A' }], { 'a.md': '# A\n\n[x](kapitel:nix)' });
  assert.match(
    ladeHandbuch(ordner, { videos: VIDEOS, fotos: [] }).fehler.join(),
    /a\.md: Kapitel „nix“ gibt es nicht/,
  );
});
test('unbekannter anker im link', () => {
  const ordner = handbuch([{ datei: 'a.md', titel: 'A' }], {
    'a.md': '# A\n\n[x](kapitel:a#gibtsnicht)',
  });
  assert.match(
    ladeHandbuch(ordner, { videos: VIDEOS, fotos: [] }).fehler.join(),
    /Abschnitt „a#gibtsnicht“/,
  );
});
test('fehlende kapiteldatei', () => {
  const ordner = handbuch([{ datei: 'a.md', titel: 'A' }], {});
  assert.match(ladeHandbuch(ordner, { videos: VIDEOS, fotos: [] }).fehler.join(), /a\.md fehlt/);
});
test('kapitelseite: video, nachbarn, arasaac', () => {
  const { kapitel } = ladeHandbuch(zwei(), { videos: VIDEOS, fotos: ['uebersicht'] });
  const html = kapitelSeite(kapitel, 1, { ohneMedien: false });
  assert.match(html, /Das Video dazu/);
  assert.match(html, /\.\.\/videos\/01-erstes-blatt\.mp4/);
  assert.match(html, /href="a\.html"/);
  assert.match(html, /ARASAAC/);
});
test('inhaltsverzeichnis mit unterpunkten und pdf', () => {
  const { kapitel } = ladeHandbuch(zwei(), { videos: VIDEOS, fotos: ['uebersicht'] });
  const html = inhaltSeite(kapitel, { mitPdf: true });
  assert.match(html, /href="a\.html#erster-schritt"/);
  assert.match(html, /href="abgen-handbuch\.pdf"/);
});
test('druckseite enthält alle kapitel und keine videos', () => {
  const { kapitel } = ladeHandbuch(zwei(), { videos: VIDEOS, fotos: ['uebersicht'] });
  const html = druckSeite(kapitel);
  assert.match(html, /<h1[^>]*>A<\/h1>/);
  assert.match(html, /<h1[^>]*>B<\/h1>/);
  assert.ok(!html.includes('<video'));
  assert.match(html, /Video: Dein erstes Arbeitsblatt/);
  assert.match(html, /ARASAAC/);
  // Querverweise zeigen in der Druckfassung auf Abschnitte derselben Seite
  assert.match(html, /href="#b--los"/);
});
test('echtes handbuch: alle dateien und videos vorhanden', () => {
  const videos = videoListe(path.join(HOMEPAGE, '../videos/sprecher'));
  const { fehler } = ladeHandbuch(path.join(HOMEPAGE, 'handbuch'), {
    videos,
    fotos: fotoNamen(path.join(HOMEPAGE, 'fotos/fotos.py')),
  });
  assert.deepEqual(fehler, []);
});
test('fotonamen aus fotos.py', () => {
  const datei = path.join(
    tempOrdner({
      'f.py': 'foto("a-b", "01-x", "s")\nfoto("c", "01-x", "t", ausschnitt="zoom")\n',
    }),
    'f.py',
  );
  assert.deepEqual(fotoNamen(datei), ['a-b', 'c']);
  assert.ok(fs.existsSync(path.join(HOMEPAGE, 'fotos/fotos.py')));
});

function kapitelNummern() {
  return Array.from({ length: 19 }, (_, i) => String(i).padStart(2, '0'));
}

// Inhalt: jedes fertige Kapitel ist ausführlich, bebildert und frei von Platzhaltern.
const FERTIG = kapitelNummern();
const OHNE_FOTO_ERLAUBT = new Set(['17', '18']);
const kapitelListe = JSON.parse(
  fs.readFileSync(path.join(HOMEPAGE, 'handbuch/kapitel.json'), 'utf8'),
);
for (const k of kapitelListe.filter((k) => FERTIG.includes(k.datei.slice(0, 2)))) {
  test(`kapitel ${k.datei} ist fertig`, () => {
    const text = fs.readFileSync(path.join(HOMEPAGE, 'handbuch', k.datei), 'utf8');
    const woerter = text
      .replace(/[#*>`|()[\]!-]/g, ' ')
      .split(/\s+/)
      .filter(Boolean).length;
    assert.ok(woerter >= 250, `${k.datei}: nur ${woerter} Wörter`);
    assert.ok((text.match(/^## /gm) ?? []).length >= 2, `${k.datei}: weniger als zwei Abschnitte`);
    if (!OHNE_FOTO_ERLAUBT.has(k.datei.slice(0, 2)))
      assert.match(text, /\(bild:/, `${k.datei}: kein Bildschirmfoto`);
    assert.doesNotMatch(text, /kostenlos|ohne Anmeldung|TODO|wird gerade geschrieben/i, k.datei);
  });
}
