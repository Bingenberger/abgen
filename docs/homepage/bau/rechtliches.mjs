// Impressum und Datenschutzerklärung. Persönliche Angaben stehen nur in der lokalen konfig.json.
import fs from 'node:fs';
import { escape } from './md.mjs';
import { LINKS } from './seite.mjs';

export const PLATZHALTER = /\[[A-ZÄÖÜ][A-ZÄÖÜ0-9 ,.@:/_-]*(?:, z\. B\. [^\]]*)?\]/g;

export const ladeKonfig = (datei) => JSON.parse(fs.readFileSync(datei, 'utf8'));

export function offenePlatzhalter(konfig) {
  return [...new Set(JSON.stringify(konfig).match(PLATZHALTER) ?? [])];
}

export function impressum(konfig) {
  const { name, anschrift, email } = konfig.impressum;
  const zeilen = [name, ...anschrift].map(escape).join('<br>');
  return `<article class="text">
<h1>Impressum</h1>
<h2>Angaben gemäß § 5 DDG</h2>
<p>${zeilen}</p>
<h2>Kontakt</h2>
<p>E-Mail: <a href="mailto:${escape(email)}">${escape(email)}</a></p>
<h2>Verantwortlich für den Inhalt nach § 18 Abs. 2 MStV</h2>
<p>${escape(name)}, Anschrift wie oben</p>
<h2>Haftung für Links</h2>
<p>Diese Seite verweist auf GitHub, wo abgen selbst liegt. Für die Inhalte dort ist GitHub bzw. das
Projekt abgen verantwortlich. Zum Zeitpunkt der Verlinkung waren keine Rechtsverstöße erkennbar.</p>
<h2>Bildnachweise</h2>
<p>Piktogramme in Bildschirmfotos: Sergio Palao, ARASAAC (arasaac.org), Lizenz CC BY-NC-SA.
Musik in den kurzen Videos: Pixabay (Pixabay-Lizenz).</p>
</article>`;
}

export function datenschutz(konfig) {
  const { name, anschrift, email } = konfig.impressum;
  const dauer = escape(konfig.datenschutz.speicherdauerLogs);
  return `<article class="text">
<h1>Datenschutz</h1>
<p class="einleitung">Kurz gesagt: Diese Seite setzt keine Cookies, nutzt keine Statistik und lädt nichts von
fremden Servern. Nur der Webserver schreibt, wie jeder Webserver, ein Zugriffsprotokoll.</p>
<h2>Verantwortlich</h2>
<p>${[name, ...anschrift].map(escape).join('<br>')}<br>E-Mail: <a href="mailto:${escape(email)}">${escape(email)}</a></p>
<h2>Wo die Seite liegt</h2>
<p>Die Seite liegt auf einem eigenen Server der verantwortlichen Person in Deutschland. Kein
Hosting-Anbieter verarbeitet dabei Daten der Besucherinnen und Besucher.</p>
<h2>Zugriffsprotokoll des Servers</h2>
<p>Bei jedem Aufruf speichert der Webserver (Apache) automatisch:</p>
<ul><li>IP-Adresse des aufrufenden Geräts</li><li>Datum und Uhrzeit</li><li>aufgerufene Datei und Statuscode</li>
<li>übertragene Datenmenge</li><li>die zuvor besuchte Seite, falls der Browser sie mitschickt</li><li>Browser und Betriebssystem (User-Agent)</li></ul>
<p>Das ist nötig, um die Seite sicher zu betreiben und Fehler oder Angriffe zu erkennen (Art. 6 Abs. 1
lit. f DSGVO). Die Protokolle werden ${dauer} aufbewahrt, danach gelöscht, und nicht mit anderen Daten zusammengeführt.</p>
<h2>Keine Cookies, keine Statistik, keine fremden Inhalte</h2>
<p>Diese Seite setzt keine Cookies und speichert nichts in deinem Browser. Es gibt keine Statistik und
kein Tracking. Schriften, Videos, Bilder und das Handbuch liegen alle auf diesem Server. Es werden keine
Inhalte von anderen Anbietern eingebunden.</p>
<h2>Links zu GitHub</h2>
<p>abgen selbst läuft nicht auf dieser Seite. Die Knöpfe „Im Browser öffnen“, „HTML-Datei herunterladen“
und „In abgen öffnen“ sowie der Link „abgen auf GitHub“ führen zu GitHub (GitHub Inc., USA). Erst wenn du
einen dieser Links anklickst, verbindet sich dein Browser mit GitHub. Dann gilt die Datenschutzerklärung von GitHub.
Bei „In abgen öffnen“ lädt abgen anschließend das Arbeitsblatt von diesem Server.</p>
<h2>Deine Rechte</h2>
<p>Du hast das Recht auf Auskunft, Berichtigung, Löschung und Einschränkung der Verarbeitung, auf
Widerspruch (Art. 15–18 und 21 DSGVO) und auf Beschwerde bei einer Datenschutz-Aufsichtsbehörde.
Schreib dazu einfach an die oben genannte Adresse.</p>
<p class="leise">Mehr zu abgen selbst: <a href="${LINKS.repo}">abgen auf GitHub</a>.</p>
</article>`;
}
