// Baut die Homepage nach docs/homepage/dist/ (oder ein anderes Ziel) und prüft das Ergebnis.
// Aufruf: node docs/homepage/bau/bau.mjs [--ohne-medien]
// --ohne-medien: schneller Probebau ohne Videos, Bildschirmfotos und PDF (für Tests).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { seite } from './seite.mjs';
import { startInhalt } from './start.mjs';
import { impressum, datenschutz, ladeKonfig, offenePlatzhalter } from './rechtliches.mjs';
import { pruefen } from './pruefen.mjs';
import { ladeHandbuch, kapitelSeite, inhaltSeite, druckSeite, fotoNamen } from './handbuch.mjs';
import { erzeugePdf } from './pdf.mjs';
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

/** konfig.json (oder ABGEN_HOMEPAGE_KONFIG); fehlt sie, die Beispielkonfiguration mit Platzhaltern. */
export function konfigDatei() {
  const eigene = process.env.ABGEN_HOMEPAGE_KONFIG ?? path.join(HOMEPAGE, 'konfig.json');
  return fs.existsSync(eigene) ? eigene : path.join(HOMEPAGE, 'konfig.beispiel.json');
}

export const HTACCESS = `# abgen-Homepage: nur eigene Inhalte, keine Cookies, keine fremden Einbindungen.
Options -Indexes
AddType text/vtt .vtt
AddType application/octet-stream .ablatt
AddDefaultCharset utf-8
<IfModule mod_headers.c>
  Header always set X-Content-Type-Options "nosniff"
  Header always set Referrer-Policy "no-referrer"
  Header always set Content-Security-Policy "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; media-src 'self'; font-src 'self'; object-src 'none'; frame-ancestors 'none'; base-uri 'self'; form-action 'none'"
  Header always set Permissions-Policy "camera=(), microphone=(), geolocation=(), interest-cohort=()"
</IfModule>
`;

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

export async function bau({
  ziel = path.join(HOMEPAGE, 'dist'),
  konfig,
  ohneMedien = false,
  materialOrdner = process.env.ABGEN_HOMEPAGE_MATERIALIEN ?? path.join(HOMEPAGE, 'materialien'),
} = {}) {
  konfig ??= ladeKonfig(konfigDatei());
  fs.rmSync(ziel, { recursive: true, force: true });
  fs.mkdirSync(ziel, { recursive: true });

  fs.writeFileSync(path.join(ziel, '.htaccess'), HTACCESS);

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
  if (!ohneMedien) {
    await kopiereVideos({ videos, reels, quelle: videoQuelle, ziel });
    for (const v of videos) v.dauer = dauer(path.join(videoQuelle, `${v.name}.mp4`));
  }
  const medien = { ohneMedien };

  // Handbuch: Kapitel, Bildschirmfotos
  const fotos = fotoNamen(path.join(HOMEPAGE, 'fotos/fotos.py'));
  const handbuch = ladeHandbuch(path.join(HOMEPAGE, 'handbuch'), { videos, fotos });
  if (handbuch.fehler.length) throw new Error(`Handbuch:\n  ${handbuch.fehler.join('\n  ')}`);
  const { kapitel } = handbuch;
  const benutzt = new Set(
    kapitel.flatMap((k) => [...k.html.matchAll(/src="bilder\/([^"]+)\.png"/g)].map((m) => m[1])),
  );
  if (ohneMedien) {
    // Probebau ohne Fotos: Bilder weglassen, Bildunterschrift bleibt.
    for (const k of kapitel) {
      k.html = k.html.replace(/<a href="bilder\/[^"]*"><img src="bilder\/[^>]*><\/a>/g, '');
      k.druckHtml = k.druckHtml.replace(
        /<a href="bilder\/[^"]*"><img src="bilder\/[^>]*><\/a>/g,
        '',
      );
    }
  } else {
    for (const name of benutzt) {
      const png = path.join(HOMEPAGE, 'fotos/ausgabe', `${name}.png`);
      if (!fs.existsSync(png))
        throw new Error(
          `Bildschirmfoto fehlt: ${name} – erst „uv run --project docs/videos python docs/homepage/fotos/fotos.py“ ausführen`,
        );
      kopiere(png, path.join(ziel, 'handbuch/bilder', `${name}.png`));
    }
  }
  const kapitelDa = new Set(kapitel.map((k) => k.slug));
  const kapitelZuVideo = new Map(kapitel.filter((k) => k.video).map((k) => [k.video.name, k.slug]));
  kopiere(path.join(HOMEPAGE, 'stil/druck.css'), path.join(ziel, 'stil/druck.css'));
  kapitel.forEach((k, i) =>
    schreibe(
      ziel,
      `handbuch/${k.slug}.html`,
      seite({
        titel: k.titel,
        pfad: `handbuch/${k.slug}.html`,
        inhalt: kapitelSeite(kapitel, i, medien),
      }),
    ),
  );
  schreibe(ziel, 'handbuch/druck.html', druckSeite(kapitel));
  if (!ohneMedien)
    await erzeugePdf(
      path.join(ziel, 'handbuch/druck.html'),
      path.join(ziel, 'handbuch/abgen-handbuch.pdf'),
      kapitel,
    );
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
      inhalt: inhaltSeite(kapitel, { mitPdf: !ohneMedien }),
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
  const ohneMedien = process.argv.some((a) => a === '--ohne-medien' || a === '--ohne-videos');
  const ziel = path.join(HOMEPAGE, 'dist');
  try {
    await bau({ ziel, ohneMedien });
  } catch (fehler) {
    console.error(`Bau abgebrochen: ${fehler.message}`);
    process.exit(1);
  }
  const fehler = pruefen(ziel, { platzhalterErlaubt: true });
  for (const f of fehler) console.error(f);
  const offen = offenePlatzhalter(ladeKonfig(konfigDatei()));
  if (offen.length)
    console.warn(
      `Hinweis: Platzhalter offen (${offen.join(', ')}) – vor dem Hochladen konfig.json ausfüllen.`,
    );
  console.info(fehler.length ? 'Prüfung: Fehler gefunden.' : `Fertig: ${ziel}`);
  process.exit(fehler.length ? 1 : 0);
}
