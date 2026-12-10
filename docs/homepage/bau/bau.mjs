// Baut die Homepage nach docs/homepage/dist/ (oder ein anderes Ziel) und prüft das Ergebnis.
// Aufruf: node docs/homepage/bau/bau.mjs [--ohne-videos]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { seite } from './seite.mjs';
import { startInhalt } from './start.mjs';
import { impressum, datenschutz, ladeKonfig, offenePlatzhalter } from './rechtliches.mjs';
import { pruefen } from './pruefen.mjs';
import { ladeMaterialien, kopiereMaterialien, materialSeite } from './materialien.mjs';
import {
  videoListe,
  reelListe,
  kopiereVideos,
  dauer,
  videoHtml,
  reelsLeiste,
  videosSeite,
} from './videos.mjs';

export const HOMEPAGE = fileURLToPath(new URL('..', import.meta.url));
export const REPO = path.resolve(HOMEPAGE, '../..');

const SCHRIFTEN = [
  [
    'apps/web/node_modules/@fontsource-variable/nunito/files/nunito-latin-wght-normal.woff2',
    'nunito.woff2',
  ],
  [
    'apps/web/node_modules/@fontsource-variable/nunito/files/nunito-latin-wght-italic.woff2',
    'nunito-kursiv.woff2',
  ],
  ['assets/fonts/playwrite-de-grund/PlaywriteDEGrund[wght].woff2', 'playwrite-de-grund.woff2'],
];

function schreibe(ziel, pfad, inhalt) {
  const datei = path.join(ziel, pfad);
  fs.mkdirSync(path.dirname(datei), { recursive: true });
  fs.writeFileSync(datei, inhalt);
}

function kopiere(von, nach) {
  fs.mkdirSync(path.dirname(nach), { recursive: true });
  fs.copyFileSync(von, nach);
}

const vorlaeufig = (titel, text) =>
  `<article class="text"><h1>${titel}</h1><p>${text}</p></article>`;

export async function bau({
  ziel = path.join(HOMEPAGE, 'dist'),
  konfig,
  ohneVideos = false,
  materialOrdner = path.join(HOMEPAGE, 'materialien'),
} = {}) {
  konfig ??= ladeKonfig(
    fs.existsSync(path.join(HOMEPAGE, 'konfig.json'))
      ? path.join(HOMEPAGE, 'konfig.json')
      : path.join(HOMEPAGE, 'konfig.beispiel.json'),
  );
  fs.rmSync(ziel, { recursive: true, force: true });
  fs.mkdirSync(ziel, { recursive: true });

  // Gestaltung, Schriften, Logo
  kopiere(path.join(HOMEPAGE, 'stil/seite.css'), path.join(ziel, 'stil/seite.css'));
  for (const [von, nach] of SCHRIFTEN)
    kopiere(path.join(REPO, von), path.join(ziel, 'schriften', nach));
  kopiere(path.join(REPO, 'apps/web/public/icon.svg'), path.join(ziel, 'logo.svg'));

  // Materialien zuerst prüfen: Fehler brechen ab, bevor etwas kopiert wird.
  const material = await ladeMaterialien(materialOrdner);
  if (material.fehler.length) throw new Error(`Materialien:\n  ${material.fehler.join('\n  ')}`);
  kopiereMaterialien(material.eintraege, materialOrdner, ziel);

  // Videos und Reels
  const videoQuelle = path.join(REPO, 'docs/videos/fertig');
  const videos = videoListe(path.join(REPO, 'docs/videos/sprecher'));
  const reels = reelListe(path.join(REPO, 'docs/videos/reels/plaene'));
  if (!ohneVideos) {
    await kopiereVideos({ videos, reels, quelle: videoQuelle, ziel });
    for (const v of videos) v.dauer = dauer(path.join(videoQuelle, `${v.name}.mp4`));
  }
  const medien = { ohneMedien: ohneVideos };

  const kapitelDa = new Set();
  const kapitelZuVideo = new Map();
  schreibe(
    ziel,
    'index.html',
    seite({
      titel: 'Start',
      pfad: 'index.html',
      beschreibung:
        'abgen ist ein Editor für Arbeitsblätter in der Grundschule. Er läuft im Browser.',
      inhalt: startInhalt({
        kapitelDa,
        einstieg: videoHtml(videos[0], '', { ...medien, ueberschrift: 'h3' }),
        reels: reelsLeiste(reels, '', medien),
      }),
      klasse: 'start',
    }),
  );
  schreibe(
    ziel,
    'videos/index.html',
    seite({
      titel: 'Videos',
      pfad: 'videos/index.html',
      inhalt: videosSeite({ videos, reels, kapitelZuVideo, ...medien }),
    }),
  );
  schreibe(
    ziel,
    'handbuch/index.html',
    seite({
      titel: 'Handbuch',
      pfad: 'handbuch/index.html',
      inhalt: vorlaeufig('Handbuch', 'Das Handbuch folgt.'),
    }),
  );
  schreibe(
    ziel,
    'materialien/index.html',
    seite({
      titel: 'Materialien',
      pfad: 'materialien/index.html',
      inhalt: materialSeite(material.eintraege),
    }),
  );
  schreibe(
    ziel,
    'impressum.html',
    seite({ titel: 'Impressum', pfad: 'impressum.html', inhalt: impressum(konfig) }),
  );
  schreibe(
    ziel,
    'datenschutz.html',
    seite({ titel: 'Datenschutz', pfad: 'datenschutz.html', inhalt: datenschutz(konfig) }),
  );
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const ohneVideos = process.argv.includes('--ohne-videos');
  const ziel = path.join(HOMEPAGE, 'dist');
  try {
    await bau({ ziel, ohneVideos });
  } catch (fehler) {
    console.error(`Bau abgebrochen: ${fehler.message}`);
    process.exit(1);
  }
  const fehler = pruefen(ziel, { platzhalterErlaubt: true });
  for (const f of fehler) console.error(f);
  const konfigDatei = fs.existsSync(path.join(HOMEPAGE, 'konfig.json'))
    ? 'konfig.json'
    : 'konfig.beispiel.json';
  const offen = offenePlatzhalter(ladeKonfig(path.join(HOMEPAGE, konfigDatei)));
  if (offen.length)
    console.warn(
      `Hinweis: Platzhalter offen (${offen.join(', ')}) – vor dem Hochladen konfig.json ausfüllen.`,
    );
  console.info(fehler.length ? 'Prüfung: Fehler gefunden.' : `Fertig: ${ziel}`);
  process.exit(fehler.length ? 1 : 0);
}
