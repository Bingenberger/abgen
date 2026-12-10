// Kleiner Markdown-Umwandler für Handbuch und Seitentexte – nur der Umfang, den die Homepage braucht.
// Rohes HTML wird immer escaped; Sonderformen: ![alt](bild:name), [[Taste]], > **Tipp:** …

const ERSATZ = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const escape = (text) => String(text).replace(/[&<>"']/g, (z) => ERSATZ[z]);

const UMLAUTE = { ä: 'ae', ö: 'oe', ü: 'ue', ß: 'ss' };
export const anker = (text) =>
  text
    .toLowerCase()
    .replace(/[äöüß]/g, (z) => UMLAUTE[z])
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

// teile wird an Linktexte weitergereicht: Code und Tasten darin sind schon Platzhalter.
function inline(text, optionen, teile = []) {
  const merke = (html) => `\uE000${teile.push(html) - 1}\uE000`;
  // Code zuerst, damit darin nichts weiter umgewandelt wird.
  let s = text.replace(/`([^`]+)`/g, (_, c) => merke(`<code>${escape(c)}</code>`));
  s = s.replace(/!\[([^\]]*)\]\(([^)\s]+)\)/g, (_, alt, ziel) => {
    if (ziel.startsWith('bild:') && optionen.bild) return merke(optionen.bild(ziel.slice(5), alt));
    return merke(`<img src="${escape(ziel)}" alt="${escape(alt)}">`);
  });
  s = s.replace(/\[\[([^\]]+)\]\]/g, (_, t) => merke(`<kbd>${escape(t)}</kbd>`));
  s = s.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_, t, ziel) => {
    const href = optionen.link ? optionen.link(ziel) : ziel;
    return merke(`<a href="${escape(href)}">\uE001${t}\uE002</a>`);
  });
  s = escape(s)
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/\*(.+?)\*/g, '<em>$1</em>');
  // Platzhalter zurück; Linktexte werden dabei selbst inline umgewandelt.
  const zurueck = (x) =>
    x.replace(/\uE000(\d+)\uE000/g, (_, i) =>
      zurueck(teile[i].replace(/\uE001(.*?)\uE002/s, (__, t) => inline(t, optionen, teile))),
    );
  return zurueck(s);
}

const zellen = (zeile) =>
  zeile
    .trim()
    .replace(/^\||\|$/g, '')
    .split('|')
    .map((z) => z.trim());

export function md(text, optionen = {}) {
  const zeilen = String(text).replace(/\r\n?/g, '\n').split('\n');
  const bloecke = [];
  const ueberschriften = [];
  let i = 0;
  const isLeer = (z) => z === undefined || z.trim() === '';
  const istBlockStart = (z) => /^(#{1,3} |[-*] |\d+\. |> |\|)/.test(z);
  while (i < zeilen.length) {
    const z = zeilen[i];
    if (isLeer(z)) {
      i++;
      continue;
    }
    let m;
    if ((m = /^(#{1,3}) (.+)$/.exec(z))) {
      const ebene = m[1].length;
      const textU = m[2].trim();
      const id = (optionen.idPraefix ?? '') + anker(textU);
      ueberschriften.push({ ebene, text: textU, id });
      bloecke.push(`<h${ebene} id="${id}">${inline(textU, optionen)}</h${ebene}>`);
      i++;
    } else if (/^[-*] /.test(z) || /^\d+\. /.test(z)) {
      const geordnet = /^\d+\. /.test(z);
      const muster = geordnet ? /^\d+\. (.*)$/ : /^[-*] (.*)$/;
      const punkte = [];
      while (i < zeilen.length && muster.test(zeilen[i])) {
        let inhalt = muster.exec(zeilen[i])[1];
        i++;
        // Fortsetzungszeilen (eingerückt)
        while (i < zeilen.length && /^\s{2,}\S/.test(zeilen[i])) inhalt += ' ' + zeilen[i++].trim();
        punkte.push(`<li>${inline(inhalt, optionen)}</li>`);
      }
      const tag = geordnet ? 'ol' : 'ul';
      bloecke.push(`<${tag}>${punkte.join('')}</${tag}>`);
    } else if (z.startsWith('> ')) {
      const inhalt = [];
      while (i < zeilen.length && zeilen[i].startsWith('>'))
        inhalt.push(zeilen[i++].replace(/^> ?/, ''));
      const innen = md(inhalt.join('\n'), optionen).html;
      const klasse = /^\*\*Achtung/.test(inhalt[0]) ? 'achtung' : 'tipp';
      bloecke.push(`<aside class="${klasse}">${innen}</aside>`);
    } else if (z.startsWith('|') && /^\|?\s*:?-+/.test(zeilen[i + 1] ?? '')) {
      const kopf = zellen(z);
      i += 2;
      const reihen = [];
      while (i < zeilen.length && zeilen[i].startsWith('|')) reihen.push(zellen(zeilen[i++]));
      const th = kopf.map((k) => `<th>${inline(k, optionen)}</th>`).join('');
      const tb = reihen
        .map((r) => `<tr>${r.map((c) => `<td>${inline(c, optionen)}</td>`).join('')}</tr>`)
        .join('');
      bloecke.push(`<table><thead><tr>${th}</tr></thead><tbody>${tb}</tbody></table>`);
    } else {
      const absatz = [];
      while (
        i < zeilen.length &&
        !isLeer(zeilen[i]) &&
        !(absatz.length && istBlockStart(zeilen[i]))
      )
        absatz.push(zeilen[i++].trim());
      const text = absatz.join(' ');
      // Ein Bild allein bildet einen eigenen Block (<figure> darf nicht in <p> stehen).
      if (/^!\[[^\]]*\]\([^)\s]+\)$/.test(text)) bloecke.push(inline(text, optionen));
      else bloecke.push(`<p>${inline(text, optionen)}</p>`);
    }
  }
  return { html: bloecke.join('\n'), ueberschriften };
}
