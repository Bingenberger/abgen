// Startseite: was abgen ist, die zwei Wege hinein, Einstiegsvideo, Bereiche, Fassungen.
import { LINKS } from './seite.mjs';

// Die fünf Bereiche des Federmäppchens in abgen, in ihren Farben.
export const BEREICHE = [
  {
    thema: 'schreiben',
    titel: 'Schreiben',
    text: 'Texte mit Lineatur, Silben und Schriften für die Grundschule, Wortlisten aus dem Grundwortschatz und eine Sammlung mit Lesetexten.',
    kapitel: ['02-texte-gestalten', '03-lineaturen', '06-wortlisten', '07-textsammlung'],
  },
  {
    thema: 'ueben',
    titel: 'Üben',
    text: 'Rechenübungen und Textaufgaben, die du einstellst und mit einem Klick neu würfelst.',
    kapitel: ['04-rechenuebungen', '05-textaufgaben'],
  },
  {
    thema: 'bilder',
    titel: 'Bilder',
    text: 'Bilder aus der Bildsuche, von deinem Rechner oder als Piktogramm.',
    kapitel: ['08-bilder'],
  },
  {
    thema: 'gestalten',
    titel: 'Gestalten',
    text: 'Formen, Tabellen und Sprechblasen – und alles sauber ausrichten.',
    kapitel: ['09-gestalten'],
  },
  {
    thema: 'seiten',
    titel: 'Seiten',
    text: 'Format, Ränder, Kopfzeile und Rahmen für das ganze Blatt.',
    kapitel: ['10-seiten-und-blatt'],
  },
];

export const DANACH = [
  [
    '11-lerngruppen',
    'Ein Blatt für jede Lerngruppe',
    'leicht, mittel und schwer aus einer Vorlage',
  ],
  ['12-loesungen', 'Lösungen', 'Lösungsfelder, Selbstkontrolle und ein fertiges Lösungsblatt'],
  ['13-drucken', 'Drucken', 'mit Lösungsblatt, Varianten und neuen Zahlen'],
  ['14-tafelbild', 'Tafelbild', 'das Blatt groß zeigen und Schritt für Schritt aufdecken'],
  ['15-ordnen-und-sichern', 'Ordnen und sichern', 'Ordner, Vorlagen und eine Sicherung von allem'],
  ['16-ki-anleitung', 'Mit einer KI bauen', 'ein Blatt beschreiben, bauen lassen, in abgen öffnen'],
];

const kapitelLink = (slug, kapitelDa, text) =>
  kapitelDa.has(slug) ? `<a href="handbuch/${slug}.html">${text}</a>` : text;

export function startInhalt({ einstieg = '', reels = '', kapitelDa = new Set() } = {}) {
  const bereiche = BEREICHE.map(
    (b) =>
      `<li class="bereich thema-${b.thema}"><h3>${b.titel}</h3><p>${b.text}</p>${
        b.kapitel.some((k) => kapitelDa.has(k))
          ? `<p class="mehr">${b.kapitel
              .filter((k) => kapitelDa.has(k))
              .map((k) => `<a href="handbuch/${k}.html">Im Handbuch</a>`)
              .slice(0, 1)
              .join('')}</p>`
          : ''
      }</li>`,
  ).join('\n');
  const danach = DANACH.map(
    ([slug, titel, text]) =>
      `<li><strong>${kapitelLink(slug, kapitelDa, titel)}</strong> ${text}</li>`,
  ).join('\n');
  return `<section class="buehne">
<div class="blatt">
<h1><span class="zeile">Arbeitsblätter</span> <span class="zeile">selbst gestalten</span></h1>
</div>
<div class="buehne-text">
<p class="lead">abgen ist ein Editor für Arbeitsblätter in der Grundschule. Lesetexte mit Lineatur und Silben, Rechenübungen zum Neu-Würfeln, Bilder, Lösungsblätter und ein eigenes Blatt für jede Lerngruppe. abgen läuft im Browser.</p>
<div class="knoepfe">
<a class="knopf haupt" href="${LINKS.app}">Im Browser öffnen</a>
<a class="knopf" href="${LINKS.html}">HTML-Datei herunterladen<small>neueste Fassung, auch offline nutzbar</small></a>
</div>
</div>
</section>
${einstieg ? `<section class="einstieg"><h2>In 90 Sekunden zum ersten Blatt</h2>${einstieg}</section>` : ''}
<section class="bereiche-abschnitt">
<h2>Was du damit machst</h2>
<ul class="bereiche">
${bereiche}
</ul>
<h3 class="danach-titel">Und wenn das Blatt steht</h3>
<ul class="danach">
${danach}
</ul>
</section>
${reels ? `<section class="reels-abschnitt"><h2>Kurz gezeigt</h2>${reels}</section>` : ''}
<section class="fassungen">
<h2>Wie du abgen nutzt</h2>
<div class="fassung"><h3>Im Browser</h3><p>Öffne abgen einfach über den Link. Du hast immer die neueste Fassung. Deine Blätter bleiben im Speicher deines Browsers auf deinem Gerät.</p><p><a href="${LINKS.app}">abgen im Browser öffnen</a></p></div>
<div class="fassung"><h3>Als HTML-Datei</h3><p>Lade abgen als eine einzige Datei herunter und öffne sie per Doppelklick – auch ohne Internet, zum Beispiel auf einem Schulrechner.</p><p><a href="${LINKS.html}">HTML-Datei herunterladen</a></p></div>
<div class="fassung"><h3>Auf dem Schulserver</h3><p>Schulen können abgen auf einem eigenen Server betreiben. Dann gibt es Konten, geteilte Ordner und mehr. Alles dazu steht im Projekt auf GitHub.</p><p><a href="${LINKS.repo}">abgen auf GitHub</a></p></div>
</section>`;
}
