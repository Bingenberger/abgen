// Erklärvideos und Reels: Daten aus den Sprechertexten und Reel-Plänen, Dateien aus docs/videos/fertig.
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { escape } from './md.mjs';

export function videoListe(sprecherOrdner) {
  return fs
    .readdirSync(sprecherOrdner)
    .filter((d) => /^\d\d-.*\.json$/.test(d))
    .sort()
    .map((d) => {
      const daten = JSON.parse(fs.readFileSync(path.join(sprecherOrdner, d), 'utf8'));
      const ersterSatz = daten.intro.match(/^.*?[.!?](?=\s|$)/)?.[0] ?? daten.intro;
      const beschreibung = ersterSatz.replace(
        /^In diesem Video (\S+) du /,
        (_, verb) => `Du ${verb} `,
      );
      return {
        name: d.replace(/\.json$/, ''),
        nummer: daten.nummer,
        titel: daten.titel,
        beschreibung,
      };
    });
}

export function reelListe(planOrdner) {
  return fs
    .readdirSync(planOrdner)
    .filter((d) => d.endsWith('.json'))
    .sort()
    .map((d) => {
      const plan = JSON.parse(fs.readFileSync(path.join(planOrdner, d), 'utf8'));
      return {
        name: d.replace(/\.json$/, ''),
        schlagzeile: plan.schlagzeile,
        zeilen: plan.clips.map((c) => c.zeile).filter(Boolean),
      };
    });
}

export function dauer(datei) {
  const s = Number(
    execFileSync(
      'ffprobe',
      ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', datei],
      { encoding: 'utf8' },
    ),
  );
  const gerundet = Math.round(s);
  return `${Math.floor(gerundet / 60)}:${String(gerundet % 60).padStart(2, '0')}`;
}

function poster(video, ziel, sekunde) {
  fs.mkdirSync(path.dirname(ziel), { recursive: true });
  execFileSync('ffmpeg', [
    '-v',
    'error',
    '-y',
    '-ss',
    String(sekunde),
    '-i',
    video,
    '-frames:v',
    '1',
    '-vf',
    'scale=960:-2',
    '-q:v',
    '4',
    ziel,
  ]);
}

function kopiere(von, nach) {
  fs.mkdirSync(path.dirname(nach), { recursive: true });
  fs.copyFileSync(von, nach);
}

/** Kopiert Videos, Untertitel und Reels nach ziel/videos und erzeugt Vorschaubilder in ziel/poster. */
export async function kopiereVideos({ videos, reels, quelle, ziel }) {
  for (const v of videos) {
    const mp4 = path.join(quelle, `${v.name}.mp4`);
    const vtt = path.join(quelle, `${v.name}.vtt`);
    if (!fs.existsSync(mp4)) throw new Error(`Video fehlt: ${mp4}`);
    if (!fs.existsSync(vtt)) throw new Error(`Untertitel fehlen: ${vtt}`);
  }
  for (const r of reels) {
    const mp4 = path.join(quelle, 'reels', `${r.name}.mp4`);
    if (!fs.existsSync(mp4)) throw new Error(`Video fehlt: ${mp4}`);
  }
  for (const v of videos) {
    const mp4 = path.join(quelle, `${v.name}.mp4`);
    kopiere(mp4, path.join(ziel, 'videos', `${v.name}.mp4`));
    kopiere(path.join(quelle, `${v.name}.vtt`), path.join(ziel, 'videos', `${v.name}.vtt`));
    poster(mp4, path.join(ziel, 'poster', `${v.name}.jpg`), 3);
  }
  for (const r of reels) {
    const mp4 = path.join(quelle, 'reels', `${r.name}.mp4`);
    kopiere(mp4, path.join(ziel, 'videos', 'reels', `${r.name}.mp4`));
    poster(mp4, path.join(ziel, 'poster', 'reels', `${r.name}.jpg`), 1.5);
  }
}

/** Ein Erklärvideo. w = Weg zur Wurzel (z. B. '../'); ohne Medien nur Titel und Text. */
export function videoHtml(
  video,
  w,
  { ueberschrift = 'h3', handbuch = '', ohneMedien = false } = {},
) {
  const h = ueberschrift;
  const player = ohneMedien
    ? ''
    : `<video controls preload="none" playsinline poster="${w}poster/${video.name}.jpg" width="1920" height="1080">
<source src="${w}videos/${video.name}.mp4" type="video/mp4">
<track kind="subtitles" srclang="de" label="Deutsch" src="${w}videos/${video.name}.vtt" default>
</video>`;
  const dauerText = video.dauer ? ` <span class="dauer">${video.dauer} min</span>` : '';
  return `<figure class="video" id="${video.name}">
${player}
<figcaption><${h}>${escape(video.titel)}${dauerText}</${h}><p>${escape(video.beschreibung)}</p>${
    handbuch ? `<p><a href="${handbuch}">Im Handbuch nachlesen</a></p>` : ''
  }</figcaption>
</figure>`;
}

export function reelHtml(reel, w, { ohneMedien = false } = {}) {
  const player = ohneMedien
    ? ''
    : `<video controls preload="none" playsinline poster="${w}poster/reels/${reel.name}.jpg" width="1080" height="1920" src="${w}videos/reels/${reel.name}.mp4"></video>`;
  return `<figure class="reel">
${player}
<figcaption><h3>${escape(reel.schlagzeile)}</h3><ul>${reel.zeilen.map((z) => `<li>${escape(z)}</li>`).join('')}</ul><p class="leise">Musik: Pixabay</p></figcaption>
</figure>`;
}

export const reelsLeiste = (reels, w, optionen) =>
  `<div class="reels">${reels.map((r) => reelHtml(r, w, optionen)).join('\n')}</div>`;

export function videosSeite({ videos, reels, kapitelZuVideo = new Map(), ohneMedien = false }) {
  const w = '../';
  const eintrag = (v) =>
    videoHtml(v, w, {
      ohneMedien,
      handbuch: kapitelZuVideo.has(v.name) ? `../handbuch/${kapitelZuVideo.get(v.name)}.html` : '',
    });
  const einstieg = videos.filter((v) => v.nummer === 1);
  const funktionen = videos.filter((v) => v.nummer > 1 && v.nummer < 17);
  const server = videos.filter((v) => v.nummer === 17);
  return `<div class="seitenkopf">
<h1>Videos</h1>
<p class="einleitung">Kurze Erklärvideos mit Untertiteln: erst der Einstieg, dann jede Funktion Schritt für Schritt.
Alle Videos liegen auf diesem Server und starten erst, wenn du auf Abspielen tippst.</p>
</div>
<section><h2>Für den Einstieg</h2><div class="videos eins">${einstieg.map(eintrag).join('\n')}</div></section>
<section><h2>Alle Funktionen</h2><div class="videos">${funktionen.map(eintrag).join('\n')}</div></section>
<section><h2>Nur in der Serverfassung</h2><div class="videos eins">${server.map(eintrag).join('\n')}</div></section>
<section><h2>Kurz gezeigt</h2>${reelsLeiste(reels, w, { ohneMedien })}</section>`;
}
