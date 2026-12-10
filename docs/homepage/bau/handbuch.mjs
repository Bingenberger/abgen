// Handbuch: Kapitel aus Markdown (Reihenfolge in handbuch/kapitel.json), je Kapitel eine Seite,
// ein Inhaltsverzeichnis und eine Druckseite für das PDF.
import fs from 'node:fs';
import path from 'node:path';
import { md, escape, anker } from './md.mjs';
import { videoHtml } from './videos.mjs';
import { LINKS } from './seite.mjs';

export const ARASAAC =
  'Piktogramme in den Bildschirmfotos: Sergio Palao, ARASAAC (arasaac.org), Lizenz CC BY-NC-SA.';

/** Namen der Bildschirmfotos aus fotos.py (Zeilen foto("name", …)). */
export function fotoNamen(datei) {
  return [...fs.readFileSync(datei, 'utf8').matchAll(/^foto\("([^"]+)"/gm)].map((m) => m[1]);
}

const fotoHtml = (name, alt) =>
  `<figure class="foto"><a href="bilder/${name}.png"><img src="bilder/${name}.png" alt="${escape(alt)}" loading="lazy"></a><figcaption>${escape(alt)}</figcaption></figure>`;

export function ladeHandbuch(ordner, { videos, fotos }) {
  const fehler = [];
  const liste = JSON.parse(fs.readFileSync(path.join(ordner, 'kapitel.json'), 'utf8'));
  const slugs = new Set(liste.map((k) => k.datei.replace(/\.md$/, '')));
  const videoNachName = new Map(videos.map((v) => [v.name, v]));
  const roh = [];
  for (const k of liste) {
    const slug = k.datei.replace(/\.md$/, '');
    const datei = path.join(ordner, k.datei);
    if (!fs.existsSync(datei)) {
      fehler.push(`Handbuch: ${k.datei} fehlt`);
      continue;
    }
    if (k.video && !videoNachName.has(k.video))
      fehler.push(`Handbuch: ${k.datei}: Video „${k.video}“ gibt es nicht`);
    roh.push({ ...k, slug, text: fs.readFileSync(datei, 'utf8') });
  }
  // Erster Durchgang: Überschriften jedes Kapitels (für die Prüfung der Anker)
  const anker_ = new Map(
    roh.map((k) => [k.slug, new Set(md(k.text).ueberschriften.map((u) => u.id))]),
  );

  const kapitel = roh.map((k) => {
    const bild = (name, alt) => {
      if (!fotos.includes(name))
        fehler.push(`Handbuch: ${k.datei}: Bildschirmfoto „${name}“ fehlt in fotos.py`);
      return fotoHtml(name, alt);
    };
    const ziel = (z, druck) => {
      if (!z.startsWith('kapitel:')) return z;
      const [slug, abschnitt] = z.slice(8).split('#');
      if (!slugs.has(slug)) {
        fehler.push(`Handbuch: ${k.datei}: Kapitel „${slug}“ gibt es nicht`);
        return '#';
      }
      if (abschnitt && !anker_.get(slug)?.has(abschnitt))
        fehler.push(`Handbuch: ${k.datei}: Abschnitt „${slug}#${abschnitt}“ gibt es nicht`);
      if (druck)
        return `#${slug}--${abschnitt ?? anker(md(roh.find((r) => r.slug === slug).text).ueberschriften[0]?.text ?? '')}`;
      return `${slug}.html${abschnitt ? `#${abschnitt}` : ''}`;
    };
    const web = md(k.text, { bild, link: (z) => ziel(z, false) });
    const druck = md(k.text, {
      bild: fotoHtml,
      link: (z) => ziel(z, true),
      idPraefix: `${k.slug}--`,
    });
    return {
      slug: k.slug,
      titel: k.titel,
      html: web.html,
      druckHtml: druck.html,
      ueberschriften: web.ueberschriften,
      video: k.video ? videoNachName.get(k.video) : undefined,
    };
  });
  return { kapitel, fehler: [...new Set(fehler)] };
}

export function kapitelSeite(kapitel, i, { ohneMedien = false } = {}) {
  const k = kapitel[i];
  const vorher = kapitel[i - 1];
  const nachher = kapitel[i + 1];
  const [titel, ...rest] = k.html.split('\n');
  const video = k.video
    ? `<aside class="video-dazu"><h2>Das Video dazu</h2>${videoHtml(k.video, '../', { ohneMedien, ueberschrift: 'h3' })}</aside>`
    : '';
  const blaettern = `<nav class="blaettern" aria-label="Kapitel">${
    vorher
      ? `<a class="zurueck" href="${vorher.slug}.html">${escape(vorher.titel)}</a>`
      : '<span></span>'
  }<a href="index.html">Inhalt</a>${nachher ? `<a class="weiter" href="${nachher.slug}.html">${escape(nachher.titel)}</a>` : '<span></span>'}</nav>`;
  return `<article class="handbuch">
<p class="brotkrumen"><a href="index.html">Handbuch</a></p>
${titel}
${video}
${rest.join('\n')}
${blaettern}
<p class="nachweis leise">${ARASAAC}</p>
</article>`;
}

export function inhaltSeite(kapitel, { mitPdf = true } = {}) {
  const punkte = kapitel
    .map((k) => {
      const unter = k.ueberschriften
        .filter((u) => u.ebene === 2)
        .map((u) => `<li><a href="${k.slug}.html#${u.id}">${escape(u.text)}</a></li>`)
        .join('');
      return `<li><a class="kapitel" href="${k.slug}.html">${escape(k.titel)}</a>${unter ? `<ul>${unter}</ul>` : ''}</li>`;
    })
    .join('\n');
  return `<div class="seitenkopf">
<h1>Handbuch</h1>
<p class="einleitung">Alles, was abgen kann – Schritt für Schritt, mit Bildschirmfotos und dem passenden Video zu jedem Kapitel.</p>
<p class="knoepfe">${mitPdf ? '<a class="knopf haupt" href="abgen-handbuch.pdf" download>Handbuch als PDF</a>' : ''}<a class="knopf" href="druck.html">Alles auf einer Seite</a></p>
</div>
<ol class="inhalt" start="0">
${punkte}
</ol>`;
}

export function druckSeite(kapitel) {
  const verzeichnis = kapitel
    .map(
      (k) =>
        `<li><a href="#${k.slug}--${anker(k.ueberschriften[0]?.text ?? k.titel)}">${escape(k.titel)}</a><span class="seitenzahl" data-kapitel="${k.slug}"></span></li>`,
    )
    .join('\n');
  const teile = kapitel
    .map((k) => {
      const [titel, ...rest] = k.druckHtml.split('\n');
      const video = k.video
        ? `<p class="video-hinweis">Video: ${escape(k.video.titel)} – abgen.foerster.rocks/videos/</p>`
        : '';
      return `<section class="kapitel-druck" id="kapitel-${k.slug}">${titel}${video}${rest.join('\n')}</section>`;
    })
    .join('\n');
  return `<!doctype html>
<html lang="de">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>abgen – Handbuch</title>
<link rel="stylesheet" href="../stil/seite.css">
<link rel="stylesheet" href="../stil/druck.css">
</head>
<body class="druck">
<section class="titelblatt">
<img src="../logo.svg" alt="" width="96" height="96">
<h1 class="titel">abgen</h1>
<p class="untertitel">Handbuch</p>
<p>Arbeitsblätter für die Grundschule selbst gestalten</p>
<p class="leise">${LINKS.basis.replace('https://', '')}</p>
</section>
<section class="verzeichnis"><h2>Inhalt</h2><ol start="0">${verzeichnis}</ol></section>
${teile}
<p class="nachweis">${ARASAAC}</p>
</body>
</html>
`;
}
