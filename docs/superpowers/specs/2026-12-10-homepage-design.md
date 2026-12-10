# Homepage abgen.foerster.rocks – Entwurf

## Absicht

abgen bekommt eine eigene Vorstellungsseite unter **abgen.foerster.rocks**. Die Instagram-Reels
verweisen dorthin. Wer dort landet, soll verstehen, was abgen ist, es sofort ausprobieren oder
herunterladen können und alles finden, um es zu lernen: Videos und ein vollständiges Handbuch.
Später kommen Materialien (eigene `.ablatt`-Dateien der Lehrkraft) zum Herunterladen dazu.

## Ziele

- Die Seite stellt abgen vor und greift die Designsprache von abgen auf.
- Zwei Hauptwege: „Im Browser öffnen“ → `https://bingenberger.github.io/abgen/` und
  „HTML-Datei herunterladen“ → immer die neueste Release-Fassung auf GitHub.
- Alle 17 Erklärvideos (mit Untertiteln) und die 5 Reels sind auf der Seite.
- Ein **vollständiges Handbuch**: online (HTML) und als PDF, aus derselben Quelle.
- Ein Bereich **Materialien**: strukturierte Downloads von `.ablatt`-Dateien, später befüllt.
- **Absolut DSGVO-konform**: keine Cookies, kein Local Storage, keine fremden Einbindungen
  (keine CDN-Skripte, keine Google Fonts, kein YouTube, keine Statistik), Impressum und
  Datenschutzerklärung vorhanden.

## Nicht-Ziele

- abgen selbst läuft **nicht** auf dieser Seite (nur Links zu GitHub Pages und GitHub Releases).
- Kein Server-Code: kein PHP, keine Datenbank, keine Formulare, keine Kommentar- oder Kontaktfunktion.
- Keine Volltextsuche mit fremdem Dienst. (Eine kleine lokale Suche ist erlaubt, aber kein Muss.)
- Keine englische Fassung.

## Anti-Ziele (wäre ein Misserfolg, auch wenn es „funktioniert“)

- Irgendein Aufruf an einen fremden Server beim Laden einer Seite (prüfbar: alle Anfragen gehen an
  dieselbe Herkunft).
- Videos, Musik, Reels oder fertig gebaute Seite im Git-Repository.
- Handbuch-HTML und Handbuch-PDF mit unterschiedlichem Inhalt.
- Aussagen, die nicht bestätigt sind: **nicht** „kostenlos“ oder „ohne Anmeldung“ behaupten.
  (Erlaubt, weil sachlich: „läuft im Browser“, „als einzelne HTML-Datei auch offline nutzbar“.)
- Echte Schüler- oder Schuldaten in Bildern oder Beispielen – nur Demo-Daten.
- Persönliche Daten der Lehrkraft (Anschrift o. Ä.) von Claude erfunden oder eingesetzt.

## Rahmen

- **Hosting:** eigener Server der Lehrkraft (Apache 2), erreichbar über IONOS-DNS.
  Reine statische Dateien. Hochladen per `rsync` über SSH (Ziel, Benutzer und Pfad stehen in einer
  lokalen, nicht eingecheckten Konfigurationsdatei).
- **Quelle im Repo:** Quelltexte (Vorlagen, CSS, Handbuch-Markdown, Bau-Skript, Tests) liegen im
  abgen-Repo unter `docs/homepage/`. Die gebaute Seite, Videos, Reels, PDF und Material-Dateien
  sind per `.gitignore` ausgeschlossen.
- Werkzeuge nur aus dem, was das Repo schon hat: Node (pnpm-Workspace), Playwright, ffmpeg
  (für Vorschaubilder), `marked` o. ä. nur falls bereits verfügbar – sonst ein kleiner eigener
  Markdown-Umwandler für den benötigten Umfang. Keine neuen großen Abhängigkeiten.
- Sprache überall Deutsch, Ton wie in abgen und den Videos: freundlich, kurz, Du-Form an Lehrkräfte.

## Ansätze

1. **Eigenes kleines Bau-Skript im abgen-Repo** – Markdown + Datendateien → statisches HTML,
   PDF per Playwright, Videos beim Bau dazukopiert, `rsync` zum Hochladen.
   Keine neue Software, Handbuch wird neben dem Code gepflegt. **Gewählt.**
2. Seiten-Baukasten (Eleventy/Astro) – mehr fertig, aber neue Abhängigkeit, PDF trotzdem extra.
3. Handgeschriebenes HTML – einfach, aber Handbuch/PDF laufen auseinander und Materialien
   brauchen Handarbeit.

## Aufbau der Seite

```
/                     Startseite
/videos/              alle Erklärvideos, nach Themen; Reels als Leiste
/handbuch/            Inhaltsverzeichnis; je Kapitel eine Seite
/handbuch/abgen-handbuch.pdf
/materialien/         Downloads (anfangs Hinweis „Materialien folgen“)
/impressum/  /datenschutz/
```

Gemeinsamer Kopf mit Logo (aus `apps/web/public/icon.svg`) und Navigation
(Start · Videos · Handbuch · Materialien), Fuß mit Impressum/Datenschutz und GitHub-Link.

**Startseite:** Kopfbereich mit einem Satz, was abgen ist („Arbeitsblätter für die Grundschule
selbst gestalten“), den zwei Hauptknöpfen und dem Einstiegsvideo (01). Darunter: was man damit
machen kann (Kacheln in den Bereichsfarben von abgen: Schreiben, Gestalten, Bilder, Seiten …,
jede verweist auf Handbuchkapitel und Video), zwei Fassungen erklärt (Browser / HTML-Datei;
Serverfassung für Schulen als Hinweis mit Link zum Repo), Reels-Leiste.

**Videos:** je Video Titel, ein Satz Beschreibung, `<video controls preload="none" poster=…>` mit
`<track kind="subtitles" srclang="de" default>` (vorhandene `.vtt`), Länge, Link zum Handbuchkapitel.
Vorschaubilder erzeugt das Bau-Skript mit ffmpeg aus dem Video.

**Handbuch:** ein Kapitel je Funktionsbereich, Reihenfolge wie die Videos (01–16 HTML-Fassung,
zuletzt „Nur in der Serverfassung“ wie Video 17), dazu Einleitung „Was ist abgen / welche Fassung“
und ein Anhang (Tastenkürzel, Dateiformat `.ablatt`, Fragen & Antworten). Jedes Kapitel verweist auf
sein Video. Bildschirmfotos werden per Playwright aus der HTML-Fassung mit den Demo-Blättern
(`docs/videos/aufnahme/demo.py`) erzeugt und nicht eingecheckt. Inhalt wird anhand des tatsächlichen
Codes und der Oberfläche geschrieben – nichts beschreiben, was es nicht gibt.
**PDF:** eine Druckseite aus allen Kapiteln (Titelblatt, Inhaltsverzeichnis mit Seitenzahlen,
dann Kapitel), mit Playwright gedruckt, A4.

**Materialien:** Quelle ist ein nicht eingecheckter Ordner `docs/homepage/materialien/` mit
`.ablatt`-Dateien und einer Beschreibungsdatei `materialien.json`
(je Eintrag: Datei, Titel, Klasse(n), Fach, Thema, kurze Beschreibung, optional Vorschaubild).
Die Seite gruppiert nach Fach, dann Klasse; je Eintrag „Herunterladen“ und
„In abgen öffnen“ (`https://bingenberger.github.io/abgen/?oeffnen=<Adresse der Datei>`).
Damit Letzteres klappt, braucht der Apache für `.ablatt` den Header
`Access-Control-Allow-Origin: https://bingenberger.github.io` – das Bau-Skript legt eine passende
`.htaccess` bei. Leere oder fehlende Beschreibung → Hinweis „Materialien folgen“.
Fehlerhafte Einträge (Datei fehlt, Pflichtfeld fehlt) → Bau bricht mit klarer Meldung ab.

**Impressum / Datenschutz:** Texte mit deutlich markierten Platzhaltern für Name/Anschrift/Kontakt,
die die Lehrkraft selbst ausfüllt (Werte aus der lokalen Konfigurationsdatei, nicht im Repo).
Datenschutzerklärung beschreibt ehrlich: Apache-Zugriffsprotokolle (IP, Zeit, Seite – Zweck,
Speicherdauer als Platzhalter), keine Cookies, keine Fremddienste; beim Klick auf
„Im Browser öffnen“, „HTML-Datei herunterladen“ oder „In abgen öffnen“ verlässt man die Seite
und GitHub (USA) ist zuständig. Das Bau-Skript verweigert das Hochladen, solange Platzhalter offen sind.

## Neueste HTML-Datei

Es gibt Versions-Tags (`v0.3.3` …), aber noch **keine GitHub-Releases**. Neuer Workflow
`.github/workflows/release-html.yml`: bei Tag `v*.*.*` die HTML-Fassung bauen und als Release mit
Anhang `abgen.html` veröffentlichen. (Nicht `release-image.yml` ändern – den verwaltet das
Schulplattform-Repo.) Die Seite verlinkt fest
`https://github.com/Bingenberger/abgen/releases/latest/download/abgen.html` – kein Skript, keine
API-Abfrage. Bis zum ersten Release zeigt der Link ins Leere; der Workflow wird erst mit dem
nächsten Tag wirksam (Pushen/Taggen entscheidet die Lehrkraft).

## Design

Farben, Rundungen und Bereichsfarben aus `apps/web/src/styles.css` (Creme `#fdf8f0`,
Koralle `#ef6f6c`, Bereichsfarben Schreiben/Gestalten/Bilder/Seiten …). Schriften aus
`assets/fonts` (selbst gehostet). Ruhig, hell, großzügig; die Reels dürfen bunter sein.
Responsiv (Handy zuerst – Besucher kommen von Instagram). Barrierearm: Kontraste, Überschriften-
Struktur, Videos mit Untertiteln, alles per Tastatur erreichbar. JavaScript nur, wo es nötig ist,
und dann eigenes, eingebettet; die Seite funktioniert ohne JavaScript.

## Prüfungen (Tests)

- Bau-Ausgabe enthält keine Verweise auf fremde Herkünfte in `src`/`href` von Skripten, Styles,
  Schriften, Bildern, Videos (Links `<a href>` auf GitHub erlaubt).
- Keine `Set-Cookie`/Cookie-/Storage-Nutzung im Seiten-JS.
- Alle internen Links und Dateien existieren.
- Materialien: Beschreibungsdatei wird geprüft (Pflichtfelder, Datei vorhanden, gültiges `.ablatt`).
- Handbuch: jedes Kapitel aus dem Inhaltsverzeichnis existiert; PDF enthält alle Kapitelüberschriften.
- `.gitignore`: Build, Videos, PDF, Materialien, lokale Konfiguration bleiben draußen.
- Hochladen nur, wenn alle Prüfungen grün und keine Platzhalter offen.

## Entscheidungen nach der Bauprüfung

- **Reels:** Auf die Seite kommen die Fassungen mit Musik (`controls`, `preload="none"`, kein
  Autoplay). Die Reels haben keine Sprache, deshalb keine Untertitel. Die eingeblendeten Zeilen
  stehen als Text unter dem Video. Die Musik ist von Pixabay (Pixabay-Lizenz, Nennung nicht nötig).
  Trotzdem steht ein kurzer Hinweis „Musik: Pixabay“ bei den Reels. _(Entscheidung Claude)_
- **Zweig:** Gebaut wird auf einem neuen Zweig `homepage`, abgezweigt von `erklaervideos`. Die
  Homepage liest die fertigen Videos aus `docs/videos/fertig/`. Wirksam wird der Release-Workflow
  erst, wenn die Lehrkraft zusammenführt, pusht und taggt. _(Entscheidung Claude)_
- **Bildschirmfotos:** Das Bau-Skript ruft die vorhandene Python-Umgebung
  (`uv run --project docs/videos`) mit `demo.py` auf, statt die Demo-Blätter in Node neu zu bauen.
  Der Rahmen „nur Node“ gilt also für die Seite selbst, nicht für die Bildschirmfotos.
  _(Entscheidung Claude)_
- **Bildnachweis:** Zeigt ein Bildschirmfoto Piktogramme von ARASAAC, steht der Nachweis
  (Autor: Sergio Palao, Herkunft: ARASAAC, Lizenz: CC BY-NC-SA) im Handbuch-Fuß und im PDF.
  Ein Test prüft, dass er vorhanden ist. _(Entscheidung Claude)_
- **Server:** Den Server richtet die Lehrkraft selbst von Hand ein. Dazu gibt es eine kurze
  Anleitung `docs/homepage/SERVER.md`. Sie enthält:
  - eine fertige vhost-Vorlage für `abgen.foerster.rocks` (HTTP→HTTPS, `DocumentRoot`, `AllowOverride FileInfo`);
  - die Befehle `a2enmod headers`, `a2ensite` und den Zertifikatsabruf mit certbot;
  - passende Header: `X-Content-Type-Options`, eine strikte `Content-Security-Policy` mit
    `default-src 'self'` sowie MIME-Typen für `.vtt` und `.ablatt`;
  - eine Prüfliste mit curl-Befehlen für CORS und Header.

  Die beigelegte `.htaccess` funktioniert auch dann, wenn die Header nur dort gesetzt werden.

- **Serverfassung:** Der Hinweis verlinkt auf das abgen-Repo (öffentlich, weil GitHub Pages).
  _(Entscheidung Claude)_

## Dem Bauenden überlassen

Genaues Layout und Gestaltung im genannten Rahmen, Kapitelaufteilung im Detail, Markdown-Umsetzung,
Form der lokalen Konfigurationsdatei, ob es eine kleine lokale Suche gibt.
