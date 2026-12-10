import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import {
  videoListe,
  reelListe,
  videoHtml,
  reelHtml,
  kopiereVideos,
  dauer,
} from '../bau/videos.mjs';
import { tempOrdner } from './hilfe.mjs';

const VIDEOS = fileURLToPath(new URL('../../videos', import.meta.url));

test('17 erklärvideos aus den sprechertexten', () => {
  const liste = videoListe(path.join(VIDEOS, 'sprecher'));
  assert.equal(liste.length, 17);
  assert.equal(liste[0].name, '01-erstes-blatt');
  assert.equal(liste[0].titel, 'Dein erstes Arbeitsblatt');
  assert.equal(liste[0].beschreibung, 'Du gestaltest dein erstes Arbeitsblatt mit abgen.');
});
test('6 reels aus den plänen', () => {
  const liste = reelListe(path.join(VIDEOS, 'reels/plaene'));
  assert.equal(liste.length, 6);
  assert.equal(liste[0].schlagzeile, 'Arbeitsblatt in 60 Sekunden');
  assert.ok(liste[0].zeilen.includes('Titel eingeben'));
  assert.equal(liste[5].schlagzeile, 'Arbeitsblatt per KI-Chat');
});
test('video-html', () => {
  const html = videoHtml(
    { name: '01-erstes-blatt', titel: 'T', beschreibung: 'B', dauer: '1:23' },
    '../',
  );
  assert.match(html, /preload="none"/);
  assert.match(html, /poster="\.\.\/poster\/01-erstes-blatt\.jpg"/);
  assert.match(
    html,
    /<track kind="subtitles" srclang="de" label="Deutsch" src="\.\.\/videos\/01-erstes-blatt\.vtt" default>/,
  );
  assert.ok(!html.includes('autoplay'));
});
test('reel-html mit musik und hinweis', () => {
  const html = reelHtml({ name: '1-a', schlagzeile: 'S', zeilen: ['z1'] }, '');
  assert.ok(!html.includes('ohne-musik'));
  assert.match(html, /src="videos\/reels\/1-a\.mp4"/);
  assert.match(html, /Musik: Pixabay/);
  assert.match(html, /<li>z1<\/li>/);
});
test('fehlendes video bricht ab', async () => {
  const quelle = tempOrdner({ '01-erstes-blatt.mp4': 'x', '01-erstes-blatt.vtt': 'x' });
  await assert.rejects(
    kopiereVideos({
      videos: [{ name: '01-erstes-blatt' }, { name: '02-texte-gestalten' }],
      reels: [],
      quelle,
      ziel: tempOrdner(),
    }),
    /Video fehlt: .*02-texte-gestalten\.mp4/,
  );
});
test('fehlende untertitel brechen ab', async () => {
  const quelle = tempOrdner({ '01-erstes-blatt.mp4': 'x' });
  await assert.rejects(
    kopiereVideos({ videos: [{ name: '01-erstes-blatt' }], reels: [], quelle, ziel: tempOrdner() }),
    /Untertitel fehlen: .*01-erstes-blatt\.vtt/,
  );
});
test('poster und dauer aus echtem video', async () => {
  const quelle = tempOrdner({ 'a.vtt': 'WEBVTT\n' });
  execFileSync('ffmpeg', [
    '-v',
    'error',
    '-f',
    'lavfi',
    '-i',
    'color=c=red:s=320x240:d=4',
    '-c:v',
    'libx264',
    '-pix_fmt',
    'yuv420p',
    path.join(quelle, 'a.mp4'),
  ]);
  const ziel = tempOrdner();
  await kopiereVideos({ videos: [{ name: 'a' }], reels: [], quelle, ziel });
  assert.ok(fs.existsSync(path.join(ziel, 'poster/a.jpg')));
  assert.ok(fs.existsSync(path.join(ziel, 'videos/a.mp4')));
  assert.equal(dauer(path.join(quelle, 'a.mp4')), '0:04');
});
