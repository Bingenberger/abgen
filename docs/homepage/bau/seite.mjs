// Seitenrahmen aller Seiten: Kopf mit Logo und Navigation, Inhalt, Fuß.
// Alle Verweise sind relativ, damit dist/ auch per file:// funktioniert.
import { escape } from './md.mjs';

export const LINKS = {
  app: 'https://bingenberger.github.io/abgen/',
  html: 'https://github.com/Bingenberger/abgen/releases/latest/download/abgen.html',
  repo: 'https://github.com/Bingenberger/abgen',
  basis: 'https://abgen.foerster.rocks',
};

export const zurWurzel = (pfad) => '../'.repeat(pfad.split('/').length - 1);

const NAVIGATION = [
  ['index.html', 'Start', ''],
  ['videos/index.html', 'Videos', 'videos/'],
  ['handbuch/index.html', 'Handbuch', 'handbuch/'],
  ['materialien/index.html', 'Materialien', 'materialien/'],
];

function aktiv(pfad) {
  const treffer = NAVIGATION.filter(([, , praefix]) => praefix && pfad.startsWith(praefix));
  if (treffer.length) return treffer[0][0];
  return pfad === 'index.html' ? 'index.html' : null;
}

export function relativ(von, nach) {
  const a = von.split('/').slice(0, -1);
  const b = nach.split('/');
  while (a.length && b.length > 1 && a[0] === b[0]) {
    a.shift();
    b.shift();
  }
  return '../'.repeat(a.length) + b.join('/');
}

export function seite({ titel, pfad, inhalt, beschreibung = '', fuss = '', klasse = '' }) {
  const w = zurWurzel(pfad);
  const aktuell = aktiv(pfad);
  const nav = NAVIGATION.map(([ziel, text]) => {
    const href = relativ(pfad, ziel);
    return ziel === aktuell
      ? `<a href="${href}" aria-current="page">${text}</a>`
      : `<a href="${href}">${text}</a>`;
  }).join('');
  const seitenTitel =
    titel === 'Start' ? 'abgen – Arbeitsblätter selbst gestalten' : `${escape(titel)} – abgen`;
  return `<!doctype html>
<html lang="de">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${seitenTitel}</title>
${beschreibung ? `<meta name="description" content="${escape(beschreibung)}">` : ''}
<meta name="referrer" content="no-referrer">
<link rel="icon" href="${w}logo.svg" type="image/svg+xml">
<link rel="stylesheet" href="${w}stil/seite.css">
</head>
<body${klasse ? ` class="${klasse}"` : ''}>
<a class="sprung" href="#inhalt">Zum Inhalt</a>
<header class="kopf">
<a class="marke" href="${w}index.html"><img src="${w}logo.svg" alt="" width="36" height="36"><span>abgen</span></a>
<nav aria-label="Hauptnavigation">${nav}</nav>
</header>
<main id="inhalt">
${inhalt}
</main>
<footer class="fuss">
${fuss}
<p><a href="${w}impressum.html">Impressum</a> <a href="${w}datenschutz.html">Datenschutz</a> <a href="${LINKS.repo}">abgen auf GitHub</a></p>
<p class="leise">Diese Seite setzt keine Cookies und lädt nichts von fremden Servern.</p>
</footer>
</body>
</html>
`;
}
