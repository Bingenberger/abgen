// Materialien: eigene .ablatt-Dateien der Lehrkraft zum Herunterladen und direkt Öffnen.
// Quelle: docs/homepage/materialien/ (nicht im Repo) mit materialien.json und den Dateien.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import { escape, anker } from './md.mjs';
import { LINKS } from './seite.mjs';

const REPO = path.resolve(import.meta.dirname, '../../..');
const PFLICHT = ['datei', 'titel', 'klassen', 'fach', 'beschreibung'];

let pruefer;
async function ladePruefer() {
  if (pruefer) return pruefer;
  const modell = path.join(REPO, 'packages/model/dist/index.js');
  if (!fs.existsSync(modell))
    throw new Error('packages/model ist nicht gebaut – erst „pnpm build“ ausführen.');
  const generatoren = path.join(REPO, 'packages/generators/dist/index.js');
  if (!fs.existsSync(generatoren))
    throw new Error('packages/generators ist nicht gebaut – erst „pnpm build“ ausführen.');
  const { parseIncomingDocument } = await import(pathToFileURL(modell).href);
  // Wie beim Einlesen in abgen: Übungen, die nur Vorgaben haben, werden erzeugt.
  const { fillTasks } = await import(pathToFileURL(generatoren).href);
  const { unzipSync, strFromU8 } = createRequire(path.join(REPO, 'apps/web/package.json'))(
    'fflate',
  );
  pruefer = (bytes) => {
    try {
      const zip = unzipSync(new Uint8Array(bytes));
      const dokument = JSON.parse(strFromU8(zip['document.json']));
      const fehlend = Object.values(dokument.assets ?? {}).filter((a) => !zip[`assets/${a.hash}`]);
      return parseIncomingDocument(dokument, fillTasks).ok && fehlend.length === 0;
    } catch {
      return false;
    }
  };
  return pruefer;
}

export async function ladeMaterialien(ordner) {
  const beschreibung = path.join(ordner, 'materialien.json');
  if (!fs.existsSync(beschreibung)) return { eintraege: [], fehler: [] };
  let liste;
  try {
    liste = JSON.parse(fs.readFileSync(beschreibung, 'utf8'));
  } catch (e) {
    return { eintraege: [], fehler: [`materialien.json ist kein gültiges JSON: ${e.message}`] };
  }
  if (!Array.isArray(liste))
    return { eintraege: [], fehler: ['materialien.json muss eine Liste [ … ] sein'] };
  const gueltig = await ladePruefer();
  const fehler = [];
  liste.forEach((e, i) => {
    const wer = `materialien.json: Eintrag ${i + 1} („${e?.titel ?? '?'}“)`;
    const vorher = fehler.length;
    for (const feld of PFLICHT)
      if (e?.[feld] === undefined || e[feld] === '') fehler.push(`${wer}: ${feld} fehlt`);
    if (fehler.length > vorher) return;
    if (
      !Array.isArray(e.klassen) ||
      !e.klassen.length ||
      !e.klassen.every((k) => [1, 2, 3, 4].includes(k))
    )
      fehler.push(`${wer}: klassen muss eine Liste mit Zahlen von 1 bis 4 sein, z. B. [1, 2]`);
    if (path.basename(e.datei) !== e.datei)
      return fehler.push(`${wer}: datei darf nur ein Dateiname sein`);
    if (e.vorschau && path.basename(e.vorschau) !== e.vorschau)
      fehler.push(`${wer}: vorschau darf nur ein Dateiname sein`);
    else if (e.vorschau && !fs.existsSync(path.join(ordner, e.vorschau)))
      fehler.push(`${wer}: Vorschaubild fehlt: ${e.vorschau}`);
    const datei = path.join(ordner, e.datei);
    if (!fs.existsSync(datei)) return fehler.push(`${wer}: Datei fehlt: ${e.datei}`);
    if (!gueltig(fs.readFileSync(datei)))
      fehler.push(`${wer}: ${e.datei}: kein gültiges Arbeitsblatt`);
  });
  return { eintraege: fehler.length ? [] : liste, fehler };
}

export const htaccessMaterialien =
  () => `# Arbeitsblätter dürfen von abgen (GitHub Pages) geladen werden – für „In abgen öffnen“.
<FilesMatch "\\.ablatt$">
  ForceType application/octet-stream
  <IfModule mod_headers.c>
    Header set Access-Control-Allow-Origin "https://bingenberger.github.io"
    Header set Content-Disposition "attachment"
  </IfModule>
</FilesMatch>
`;

export function kopiereMaterialien(eintraege, ordner, ziel) {
  const dateien = path.join(ziel, 'materialien/dateien');
  fs.mkdirSync(dateien, { recursive: true });
  for (const e of eintraege) {
    fs.copyFileSync(path.join(ordner, e.datei), path.join(dateien, e.datei));
    if (e.vorschau) {
      fs.mkdirSync(path.join(ziel, 'materialien/vorschau'), { recursive: true });
      fs.copyFileSync(
        path.join(ordner, e.vorschau),
        path.join(ziel, 'materialien/vorschau', e.vorschau),
      );
    }
  }
  fs.writeFileSync(path.join(dateien, '.htaccess'), htaccessMaterialien());
}

function klassenText(klassen) {
  const k = [...klassen].sort((a, b) => a - b);
  const zusammenhaengend = k.every((x, i) => i === 0 || x === k[i - 1] + 1);
  if (k.length === 1) return `Klasse ${k[0]}`;
  return zusammenhaengend ? `Klasse ${k[0]}–${k.at(-1)}` : `Klasse ${k.join(', ')}`;
}

export function materialSeite(eintraege, basisUrl = LINKS.basis) {
  const kopf = `<div class="seitenkopf"><h1>Materialien</h1>
<p class="einleitung">Fertige Arbeitsblätter für abgen. Lade sie herunter oder öffne sie direkt in abgen und passe sie an deine Klasse an.</p></div>`;
  if (!eintraege.length)
    return `${kopf}<p class="leer">Hier entstehen gerade Materialien zum Herunterladen. Schau bald wieder vorbei.</p>`;
  const faecher = [...new Set(eintraege.map((e) => e.fach))].sort((a, b) =>
    a.localeCompare(b, 'de'),
  );
  const abschnitte = faecher.map((fach) => {
    const liste = eintraege
      .filter((e) => e.fach === fach)
      .sort(
        (a, b) =>
          Math.min(...a.klassen) - Math.min(...b.klassen) || a.titel.localeCompare(b.titel, 'de'),
      );
    const karten = liste.map((e) => {
      const href = `dateien/${encodeURIComponent(e.datei)}`;
      const absolut = `${basisUrl}/materialien/dateien/${encodeURIComponent(e.datei)}`;
      const oeffnen = `${LINKS.app}?oeffnen=${encodeURIComponent(absolut)}`;
      const bild = e.vorschau
        ? `<img src="vorschau/${encodeURIComponent(e.vorschau)}" alt="" loading="lazy">`
        : '';
      return `<li class="material">${bild}<h3>${escape(e.titel)}</h3>
<p class="merkmale"><span>${klassenText(e.klassen)}</span>${e.thema ? `<span>${escape(e.thema)}</span>` : ''}</p>
<p>${escape(e.beschreibung)}</p>
<p class="aktionen"><a class="knopf klein" href="${href}" download>Herunterladen</a><a class="knopf klein haupt" href="${escape(oeffnen)}">In abgen öffnen</a></p></li>`;
    });
    return `<section><h2 id="${anker(fach)}">${escape(fach)}</h2><ul class="materialien">${karten.join('\n')}</ul></section>`;
  });
  return `${kopf}${abschnitte.join('\n')}
<p class="leise">„In abgen öffnen“ startet abgen auf GitHub und lädt das Blatt von diesem Server. Heruntergeladene Dateien öffnest du in abgen über „Arbeitsblatt einlesen“.</p>`;
}
