// Prüft die gebaute Seite: nichts von fremden Servern, keine Cookies/Speicher, keine Inline-Skripte
// oder -Stile (strenge CSP), alle internen Links vorhanden, keine offenen Platzhalter.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { PLATZHALTER } from './rechtliches.mjs';

const EXTERN_ERLAUBT = [
  'https://bingenberger.github.io/abgen/',
  'https://github.com/Bingenberger/abgen',
  'mailto:',
];
const istExtern = (url) => /^(https?:)?\/\//i.test(url);

function alleDateien(ordner) {
  return fs
    .readdirSync(ordner, { recursive: true, withFileTypes: true })
    .filter((e) => e.isFile())
    .map((e) => path.join(e.parentPath ?? e.path, e.name));
}

function pruefeVerweis(ordner, datei, url, fehler, name) {
  const ohne = url.split('#')[0].split('?')[0];
  if (!ohne || /^(mailto|data):/i.test(ohne)) return;
  let ziel = path.resolve(path.dirname(datei), decodeURIComponent(ohne));
  if (ohne.endsWith('/')) ziel = path.join(ziel, 'index.html');
  if (!fs.existsSync(ziel)) fehler.push(`${name}: Verweis auf fehlende Datei ${url}`);
}

export function pruefen(ordner, { platzhalterErlaubt = false } = {}) {
  const fehler = [];
  for (const datei of alleDateien(ordner)) {
    const name = path.relative(ordner, datei);
    if (datei.endsWith('.html')) {
      const html = fs.readFileSync(datei, 'utf8');
      // Einbindungen: src, poster, srcset und <link href>
      for (const m of html.matchAll(/\s(src|poster|srcset)\s*=\s*"([^"]*)"/gi)) {
        if (istExtern(m[2])) fehler.push(`${name}: fremde Einbindung ${m[2]}`);
        else if (m[1] !== 'srcset') pruefeVerweis(ordner, datei, m[2], fehler, name);
      }
      for (const m of html.matchAll(/<link\b[^>]*\shref\s*=\s*"([^"]*)"/gi)) {
        if (istExtern(m[1])) fehler.push(`${name}: fremde Einbindung ${m[1]}`);
        else pruefeVerweis(ordner, datei, m[1], fehler, name);
      }
      for (const m of html.matchAll(/<a\b[^>]*\shref\s*=\s*"([^"]*)"/gi)) {
        const url = m[1].replace(/&amp;/g, '&');
        if (istExtern(url) || url.startsWith('mailto:')) {
          if (!EXTERN_ERLAUBT.some((e) => url.startsWith(e)))
            fehler.push(`${name}: unbekannter externer Link ${url}`);
        } else pruefeVerweis(ordner, datei, url, fehler, name);
      }
      for (const m of html.matchAll(/<script\b([^>]*)>/gi))
        if (!/\ssrc\s*=/.test(m[1])) fehler.push(`${name}: Inline-Skript (CSP)`);
      if (/<[a-z][^>]*\son[a-z]+\s*=/i.test(html)) fehler.push(`${name}: on…-Attribut (CSP)`);
      if (/<[a-z][^>]*\sstyle\s*=/i.test(html)) fehler.push(`${name}: style-Attribut (CSP)`);
      if (/<style\b/i.test(html)) fehler.push(`${name}: <style>-Block (CSP)`);
      if (!platzhalterErlaubt)
        for (const p of new Set(html.replace(/<[^>]*>/g, ' ').match(PLATZHALTER) ?? []))
          fehler.push(`${name}: Platzhalter offen: ${p}`);
    } else if (datei.endsWith('.css')) {
      const css = fs.readFileSync(datei, 'utf8');
      for (const m of css.matchAll(/(?:url\(\s*["']?|@import\s+["'])([^"')\s]+)/gi))
        if (istExtern(m[1])) fehler.push(`${name}: fremde Einbindung ${m[1]}`);
    } else if (datei.endsWith('.js')) {
      const js = fs.readFileSync(datei, 'utf8');
      for (const verboten of ['document.cookie', 'localStorage', 'sessionStorage'])
        if (js.includes(verboten)) fehler.push(`${name}: ${verboten} verboten`);
      if (/fetch\(\s*["'`]https?:/.test(js)) fehler.push(`${name}: Anfrage an fremden Server`);
    }
  }
  return fehler;
}

// Aufruf: node pruefen.mjs [--streng] <ordner>
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const streng = process.argv.includes('--streng');
  const ordner = process.argv.filter((a) => !a.startsWith('--'))[2];
  const fehler = pruefen(ordner, { platzhalterErlaubt: !streng });
  for (const f of fehler) console.error(f);
  if (fehler.some((f) => f.includes('Platzhalter offen')))
    console.error('Platzhalter offen – konfig.json ausfüllen.');
  process.exit(fehler.length ? 1 : 0);
}
