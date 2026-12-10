# Erklärvideos für abgen – Entwurf

## Wozu

abgen soll Lehrkräften ohne Vorwissen den Einstieg leicht machen und danach alle Funktionen
Stück für Stück zeigen. Dafür entsteht eine Reihe kurzer Erklärvideos – nach demselben Verfahren
wie die Videos der Fahrradausbildung (`~/Fahrradausbildung/docs/videos/`), damit sie wiederholbar
sind: Ändert sich die Oberfläche, nimmt man neu auf und rendert.

## Ziele

- Ein Einstiegsvideo („Dein erstes Arbeitsblatt“, ca. 3 Minuten) für Neulinge.
- Je ein kurzes Funktionsvideo (1–3 Minuten) für die übrigen Themen.
- Aufgenommen wird die **HTML-Fassung** (eine Datei, ohne Anmeldung) – das, was die meisten
  Kolleg:innen öffnen. Ein einziges Video zeigt, was nur die Serverfassung kann.
- Alles lokal: Aufnahme mit Playwright, Ton mit VoiceStudio, Schnitt mit Remotion.

## Nicht-Ziele / Anti-Ziele

- **Keine Videos, Tonspuren oder Zwischenstände im Repository.** Nur Skripte, Sprechertexte und
  Schnittpläne werden eingecheckt; `docs/videos/.gitignore` schließt den Rest aus (wie im
  Fahrradtool).
- Keine Änderung an der App für die Videos. Zeiger, Klick-Welle usw. kommen nur per Init-Skript
  in den Aufnahme-Browser.
- Keine echten Schüler- oder Schuldaten, keine personenbezogenen Daten in Aufnahmen.
- Keine Cloud-Dienste für Ton oder Schnitt.
- Kein Nachbau einer Handbuch-Gliederung – abgen hat kein Handbuch; Bezugspunkt ist die Hilfe (F1).

## Herangehensweisen (entschieden)

|     | Fassung                                           | Für                                                                            | Gegen                                                                              |
| --- | ------------------------------------------------- | ------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------- |
| A   | Serverfassung für alles                           | alle Funktionen zeigbar                                                        | Wer nur die HTML-Datei kennt, sieht Anmeldung und Knöpfe, die er nicht hat         |
| B   | **HTML-Fassung, plus ein Video „Nur mit Server“** | entspricht dem, was die meisten nutzen; keine Datenbank, kein PDF-Dienst nötig | Druckdialog des Browsers nicht aufnehmbar; Serverfunktionen nur in einem Überblick |
| C   | Mischung (Server für 01–16)                       | vollständig                                                                    | wie A                                                                              |

Gewählt: **B** (Entscheidung der Nutzerin/des Nutzers).

## Videoreihe

| Nr. | Name                    | Inhalt                                                                                                                           | Fassung |
| --- | ----------------------- | -------------------------------------------------------------------------------------------------------------------------------- | ------- |
| 01  | `01-erstes-blatt`       | Übersicht → Neues Arbeitsblatt, Text schreiben, Lineatur, eine Rechenübung, Drucken                                              | HTML    |
| 02  | `02-texte-gestalten`    | Schrift, Größe, Effekte, Sprechsilben, Rechtschreibprüfung („Prüfen“)                                                            | HTML    |
| 03  | `03-lineaturen`         | Lineaturen der Klassen 1–4, Schreibfelder, Karofeld                                                                              | HTML    |
| 04  | `04-rechenuebungen`     | Üben → Rechnen, Vorgaben einstellen, neu würfeln, Vorschau                                                                       | HTML    |
| 05  | `05-textaufgaben`       | Textaufgabe aus Vorlage; eigene mit {a}, {b}, {=}                                                                                | HTML    |
| 06  | `06-wortlisten`         | Grundwortschatz, filtern, ankreuzen, Bilder holen, Übung erstellen                                                               | HTML    |
| 07  | `07-textsammlung`       | Texte filtern, „Als Lesetext“, „Als Abschreibtext“                                                                               | HTML    |
| 08  | `08-bilder`             | Bildsuche (Datenschutzhinweis, ARASAAC/BildWort), Hochladen, Piktogramme                                                         | HTML    |
| 09  | `09-gestalten`          | Formen, Tabelle, Sprechblase, Karte am Feld, Lage, Ebenen, Raster/Einrasten                                                      | HTML    |
| 10  | `10-seiten-und-blatt`   | Mehrere Seiten, Format, Ränder, Kopfzeile Name/Datum, Seitenrahmen, Stil der Übungen                                             | HTML    |
| 11  | `11-lerngruppen`        | „Erscheint für“ ★/★★/★★★, je Lerngruppe ein Blatt beim Drucken                                                                   | HTML    |
| 12  | `12-loesungen`          | Lösungsfelder, Selbstkontrolle, Lösungsblatt                                                                                     | HTML    |
| 13  | `13-drucken`            | Druckansicht, Lösungsblatt, Varianten, Druckeinstellungen im Browser                                                             | HTML    |
| 14  | `14-tafelbild`          | Tafelbild im neuen Tab                                                                                                           | HTML    |
| 15  | `15-ordnen-und-sichern` | Ordner, Vorlagen, .ablatt herunterladen/einlesen, Alle Blätter sichern / Sicherung einlesen                                      | HTML    |
| 16  | `16-ki-anleitung`       | Anleitung herunterladen; KI nur gesprochen (kein Chat im Bild); vorbereitete .ablatt einlesen; abgelehnte Datei mit Problemliste | HTML    |
| 17  | `17-nur-mit-server`     | Anmeldung, Teilen per Link, gemeinsam bearbeiten, Schulbibliothek, vom Smartphone, gespeicherte Fassungen, PDF-Dienst            | Server  |

Die Reihenfolge ist zugleich die empfohlene Abspielfolge; 01 ist eigenständig verständlich.

## Aufbau (übernommen vom Fahrradtool, angepasst)

```
docs/videos/
  README.md               Ablauf, Videotabelle, Lizenzen
  .gitignore              ausgabe/, fertig/, *.mp4, *.wav, remotion/public, node_modules …
  fertigstellen.sh        Ton → Zeitplan → Rendern für genannte Videos
  aufnahme/
    werkzeug.py           Aufnahme-Klasse (Screencast, Zeiger, Szenen, Zoom, Blatt einblenden)
    demo.py               Demo-Umgebung: HTML-Datei bzw. Server, Ausgangsstände
    daten/*.ablatt        Beispielblätter für Ausgangsstände
    video01_erstes_blatt.py …
  sprecher/
    sprechen.py           VoiceStudio-Vertonung mit Störton-Erkennung (übernommen)
    01-erstes-blatt.json …
  remotion/
    src/Erklaervideo.tsx  Titelkarte, Bildschirmszene, Zoom, Untertitel, Blatt, Fortschritt
    src/Root.tsx, src/plaene/*.json
    vorbereiten.mjs, rendern.mjs, package.json …
  ausgabe/  fertig/       (nicht im Repository)
```

### Aufnahme

- Python + Playwright wie im Fahrradtool (`werkzeug.py` weitgehend übernommen: CDP-Screencast,
  Full HD aus 1440×810-Viewport, weicher Mauszeiger mit Klick-Welle, `szene`, `zoom_auf`,
  `pdf_einblenden`, `tippen`, `ziehen`). Python statt TypeScript, weil das Verfahren dort fertig
  und erprobt ist; Playwright für Python wird in einer eigenen venv unter `docs/videos/` (uv)
  installiert, nicht in die pnpm-Abhängigkeiten.
- **HTML-Fassung:** `demo.py` baut bei Bedarf `pnpm build:html` und öffnet
  `apps/web/dist-html/abgen.html` per `file://` in einem frischen Browserkontext (leere
  IndexedDB = frischer Stand). Kein Server, keine Datenbank.
- **Ausgangsstände** entstehen, indem `demo.py` vor `start()` Beispielblätter (`daten/*.ablatt`)
  über „Arbeitsblatt einlesen“ lädt bzw. Ordner anlegt – über die Oberfläche, nicht durch
  Eingriff in die IndexedDB.
- **Drucken:** Den Druckdialog des Browsers sieht man in der Aufnahme nicht. Gezeigt wird der
  Klick auf „Drucken“ und die Druckansicht; die erste Seite als PDF (Playwright `page.pdf()` der
  Druckansicht) wird wie im Fahrradtool als Blatt eingeblendet. Die Einstellungen im Druckdialog
  (Ränder „Keine“, 100 %, Hintergrundgrafiken) werden gesprochen und als Hinweis gezeigt.
- **Neuer Tab (Tafelbild):** Aufnahme wechselt auf die neue Seite (Screencast neu an die Seite
  binden) – Erweiterung von `werkzeug.py`.
- **Downloads/Uploads** (.ablatt, Sicherung, Bild hochladen): Playwright fängt Download bzw.
  Dateiauswahl ab; Dateien liegen unter `ausgabe/<name>/`.
- **Bildsuche:** echte Dienste (ARASAAC, BildWort) – Internet nötig, wie die Karten im
  Fahrradtool. Suchbegriffe so wählen, dass die Treffer neutral und kindgerecht sind.
- **Video 17 (Server):** wie die E2E-Tests: `apps/server/dist/testing/server.js` mit
  `STORAGE=memory`, PDF-Dienst und `vite preview`; zwei Demo-Konten
  (`lehrkraft-a@grundschule-am-park.example` …) über `/api/auth/register`. Für „gemeinsam
  bearbeiten“ zwei Browserkontexte nebeneinander; aufgenommen wird einer.

### Ton

- `sprechen.py` übernommen (VoiceStudio, Engine
  `omnivoice`, −16 LUFS, Störton-Erkennung). Aussprachehilfen ergänzt (z. B. „.ablatt“ →
  „A-Blatt“, „abgen“ → „ab-gen“, „PDF“ → „P D F“, „ARASAAC“).
- **Gleichbleibende Stimme:** Die bisherige „Erklaerstimme DE“ ist eine reine Beschreibungs-Stimme
  (VoiceStudio `kind: design`, keine Referenzaufnahme) – jeder Abschnitt erzeugt eine neue
  Sprecherin, daher die Stimmwechsel im Fahrradtool. Abhilfe: aus 4–5 Probesätzen der
  Beschreibungs-Stimme wählt die Nutzerin/der Nutzer eine aus; daraus wird per
  `voicestudio voices clone` die Stimme **„Erklaerstimme abgen“** (Referenz = gewählte Probe +
  ihr Text). `sprechen.py` nutzt diese Stimme und prüft zusätzlich je Abschnitt die mittlere
  Grundtonhöhe gegen die Referenz; bei deutlicher Abweichung neu erzeugen (wie bei Störton).
  Die Referenzaufnahme liegt außerhalb des Repositorys (nur in VoiceStudio und
  `docs/videos/sprecher/referenz/`, per .gitignore ausgeschlossen).
- Ansprache **„du“** wie in der App und der Hilfe (Fahrradtool siezt, weil es dort die
  App-Texte auch tun).

### Schnitt (Remotion)

- `Erklaervideo.tsx` übernommen, angepasst: Farben aus abgen (`--accent #1f5fbf`,
  Hintergrund `#f4f5f7`), Schriftzug „abgen · Erklärvideo NN“ mit dem Logo (Koralle/Mint) statt
  Fahrrad, Outro „Alles zum Nachlesen: Hilfe (F1) in abgen“. iPad-Rahmen bleibt verfügbar, wird
  aber zunächst nicht genutzt.
- `vorbereiten.mjs`, `rendern.mjs`, Remotion-Version wie im Fahrradtool (4.0.549).

## Rahmenbedingungen

- Remotion: kostenlos für Einzelpersonen (wie im Fahrradtool vermerkt).
- VoiceStudio-Stimmmodelle CC-BY-NC: Videos nur kostenlos verbreiten.
- Bilder aus ARASAAC (CC BY-NC-SA) und BildWort: Lizenzhinweis im Abspann **jedes** Videos, in
  dem sie vorkommen (06, 08, 09; beim Bau prüfen, ob weitere). Das Outro bekommt dafür ein
  optionales Feld `hinweis` im Sprechertext-JSON.
- Untertitel ins Bild gebrannt (wie Fahrradtool) **und** zusätzlich je Video eine
  `fertig/<name>.vtt` (aus dem Zeitplan erzeugt) für YouTube/Moodle.
- Kein echter KI-Chat in Video 16: kein persönliches Konto, wiederholbar, keine Werbung für eine
  bestimmte KI (entschieden).
- Aufnahme-Port/Pfade dürfen nicht mit `pnpm dev` oder E2E-Tests kollidieren (Video 17: eigene
  Ports).

## Dem Bauenden überlassen

- Genaue Szenen und Sprechertexte je Video (aus Hilfe-Texten und E2E-Tests ableiten).
- Inhalt der Beispielblätter (Thema z. B. „Igel“, Klasse 2).
- Reihenfolge der Umsetzung: erst Werkzeug + Video 01 komplett bis zum fertigen MP4, dann
  Rückmeldung, dann die übrigen.
