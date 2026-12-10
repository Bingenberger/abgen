import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  ladeMaterialien,
  materialSeite,
  htaccessMaterialien,
  kopiereMaterialien,
} from '../bau/materialien.mjs';
import { tempOrdner, beispielAblatt } from './hilfe.mjs';

const BASIS = 'https://abgen.foerster.rocks';
const eintrag = (felder) => ({
  datei: 'a.ablatt',
  titel: 'Der Igel',
  klassen: [2],
  fach: 'Deutsch',
  beschreibung: 'Lesetext',
  ...felder,
});
function ordnerMit(eintraege, dateien = ['a.ablatt']) {
  const ordner = tempOrdner({ 'materialien.json': JSON.stringify(eintraege) });
  for (const d of dateien) beispielAblatt(path.join(ordner, d));
  return ordner;
}

test('fehlender ordner: leer, kein fehler, hinweis', async () => {
  const { eintraege, fehler } = await ladeMaterialien('/gibt/es/nicht');
  assert.deepEqual([eintraege, fehler], [[], []]);
  assert.match(materialSeite([], BASIS), /Hier entstehen gerade Materialien/);
});
test('gültiger eintrag', async () => {
  const { eintraege, fehler } = await ladeMaterialien(ordnerMit([eintrag()]));
  assert.deepEqual(fehler, []);
  assert.equal(eintraege[0].titel, 'Der Igel');
});
test('pflichtfeld fehlt', async () => {
  const { fehler } = await ladeMaterialien(ordnerMit([eintrag({ fach: undefined })]));
  assert.ok(fehler.includes('materialien.json: Eintrag 1 („Der Igel“): fach fehlt'), fehler.join());
});
test('klassen müssen 1 bis 4 sein', async () => {
  const { fehler } = await ladeMaterialien(ordnerMit([eintrag({ klassen: [7] })]));
  assert.match(fehler.join(), /klassen/);
});
test('rechenblatt mit nur vorgaben ist gültig (wie beim einlesen in abgen)', async () => {
  const ordner = tempOrdner({ 'materialien.json': JSON.stringify([eintrag()]) });
  beispielAblatt(path.join(ordner, 'a.ablatt'), 2);
  const { fehler } = await ladeMaterialien(ordner);
  assert.deepEqual(fehler, []);
});
test('datei fehlt', async () => {
  const { fehler } = await ladeMaterialien(ordnerMit([eintrag({ datei: 'b.ablatt' })]));
  assert.match(fehler.join(), /Datei fehlt: b\.ablatt/);
});
test('kein pfad im dateinamen', async () => {
  const { fehler } = await ladeMaterialien(ordnerMit([eintrag({ datei: '../a.ablatt' })]));
  assert.match(fehler.join(), /nur ein Dateiname/);
});
test('kaputte ablatt', async () => {
  const ordner = tempOrdner({
    'materialien.json': JSON.stringify([eintrag()]),
    'a.ablatt': 'kaputt',
  });
  const { fehler } = await ladeMaterialien(ordner);
  assert.match(fehler.join(), /a\.ablatt: kein gültiges Arbeitsblatt/);
});
test('kaputte beschreibungsdatei', async () => {
  const { fehler } = await ladeMaterialien(tempOrdner({ 'materialien.json': '{kaputt' }));
  assert.match(fehler.join(), /materialien\.json ist kein gültiges JSON/);
});
test('sonderzeichen im dateinamen', async () => {
  const datei = 'Einmaleins Übung 1.ablatt';
  const { eintraege } = await ladeMaterialien(ordnerMit([eintrag({ datei })], [datei]));
  const html = materialSeite(eintraege, BASIS);
  assert.ok(html.includes('href="dateien/Einmaleins%20%C3%9Cbung%201.ablatt"'), html);
  assert.ok(
    html.includes('%2Fmaterialien%2Fdateien%2FEinmaleins%2520%25C3%259Cbung%25201.ablatt'),
    html,
  );
  assert.ok(
    html.includes(
      'https://bingenberger.github.io/abgen/?oeffnen=https%3A%2F%2Fabgen.foerster.rocks',
    ),
  );
});
test('gruppiert nach fach, dann klasse', async () => {
  const liste = [
    eintrag({ titel: 'M3', fach: 'Mathematik', klassen: [3] }),
    eintrag({ titel: 'M1', fach: 'Mathematik', klassen: [1] }),
    eintrag({ titel: 'D2', fach: 'Deutsch', klassen: [2] }),
  ];
  const { eintraege } = await ladeMaterialien(ordnerMit(liste));
  const html = materialSeite(eintraege, BASIS);
  const lage = (t) => html.indexOf(t);
  assert.ok(lage('D2') < lage('M1') && lage('M1') < lage('M3'));
  assert.ok(lage('<h2 id="deutsch">Deutsch</h2>') >= 0);
});
test('kopiert dateien', async () => {
  const ordner = ordnerMit([eintrag()]);
  const { eintraege } = await ladeMaterialien(ordner);
  const ziel = tempOrdner();
  kopiereMaterialien(eintraege, ordner, ziel);
  assert.ok(fs.existsSync(path.join(ziel, 'materialien/dateien/a.ablatt')));
  assert.ok(fs.existsSync(path.join(ziel, 'materialien/dateien/.htaccess')));
});
test('htaccess erlaubt nur abgen auf github pages', () => {
  const h = htaccessMaterialien();
  assert.match(h, /Access-Control-Allow-Origin "https:\/\/bingenberger\.github\.io"/);
  assert.match(h, /mod_headers/);
});
