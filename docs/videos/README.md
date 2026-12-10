# Erklärvideos

Kurze Videos für Lehrkräfte: ein Einstieg für Neulinge, danach alle Funktionen Stück für Stück.
Alles läuft lokal und lässt sich wiederholen: Ändert sich die Oberfläche, nimmt man neu auf und
rendert. Das Verfahren stammt aus den Erklärvideos der Fahrradausbildung.

| Teil | Werkzeug | Ordner |
|---|---|---|
| Bildschirmaufnahme | Playwright + Chrome-Screencast, Full HD, sichtbarer Zeiger | `aufnahme/` |
| Sprechertext und Ton | Text als JSON, vertont mit VoiceStudio (lokal), feste Stimme | `sprecher/` |
| Schnitt, Zoom, Untertitel, Titel | Remotion | `remotion/` |
| Fertige Videos | MP4 1920×1080 und WebVTT-Untertitel | `fertig/` |

**Nicht ins Repository:** Videos, Tonspuren, Untertiteldateien, Referenzstimme und Zwischenstände
schließt `.gitignore` aus. Eingecheckt werden nur Skripte, Sprechertexte und Schnittpläne.

Aufgenommen wird die **HTML-Fassung** (`apps/web/dist-html/abgen.html`, ohne Anmeldung) mit
frischem Browserspeicher und Beispielblättern, die `demo.py` aus den Beispielen der KI-Anleitung baut. Nur Video 17 zeigt die
Serverfassung, mit Demo-Konten in einem Server ohne Datenbank.

## Videos

| Video | Titel | Aufnahmeskript | Fassung |
|---|---|---|---|
| 01-erstes-blatt | Dein erstes Arbeitsblatt | `video01_erstes_blatt.py` | HTML |
| 02-texte-gestalten | Texte gestalten | `video02_texte_gestalten.py` | HTML |
| 03-lineaturen | Lineaturen | `video03_lineaturen.py` | HTML |
| 04-rechenuebungen | Rechenübungen | `video04_rechenuebungen.py` | HTML |
| 05-textaufgaben | Textaufgaben | `video05_textaufgaben.py` | HTML |
| 06-wortlisten | Wortlisten | `video06_wortlisten.py` | HTML |
| 07-textsammlung | Textsammlung | `video07_textsammlung.py` | HTML |
| 08-bilder | Bilder | `video08_bilder.py` | HTML |
| 09-gestalten | Gestalten | `video09_gestalten.py` | HTML |
| 10-seiten-und-blatt | Seiten und Blatt | `video10_seiten_und_blatt.py` | HTML |
| 11-lerngruppen | Lerngruppen | `video11_lerngruppen.py` | HTML |
| 12-loesungen | Lösungen | `video12_loesungen.py` | HTML |
| 13-drucken | Drucken | `video13_drucken.py` | HTML |
| 14-tafelbild | Tafelbild | `video14_tafelbild.py` | HTML |
| 15-ordnen-und-sichern | Ordnen und sichern | `video15_ordnen_und_sichern.py` | HTML |
| 16-ki-anleitung | Blätter mit einer KI bauen | `video16_ki_anleitung.py` | HTML |
| 17-nur-mit-server | Was nur die Serverfassung kann | `video17_nur_mit_server.py` | Server |

Alle Videos nacheinander fertigstellen (dauert je Video einige Minuten):
`docs/videos/fertigstellen.sh $(ls docs/videos/sprecher/*.json | xargs -n1 basename | sed 's/.json$//')`

## Ablauf für ein Video

```bash
# 1. Aufnahme – baut abgen.html bei Bedarf neu, frischer Browser, nur Beispielblätter
uv run --project docs/videos python docs/videos/aufnahme/video01_erstes_blatt.py

# 2. Ton, Zeitplan, Untertitel, Rendern – VoiceStudio-App muss offen sein
docs/videos/fertigstellen.sh 01-erstes-blatt
```

Ohne Tonspuren rechnet `vorbereiten.mjs` mit geschätzten Sprechzeiten. Für eine Vorschau mit
Untertiteln, aber ohne Ton: `cd docs/videos/remotion && node vorbereiten.mjs <name> && npx remotion studio`.

## Gleichbleibende Stimme

Eine VoiceStudio-Stimme, die nur aus einer Beschreibung besteht, erfindet bei jedem Abschnitt eine
neue Sprecherin. Deshalb gibt es die geklonte Stimme „Erklaerstimme abgen“ mit fester
Referenzaufnahme. `sprechen.py` misst je Abschnitt die Tonhöhe und erzeugt Ausreißer (mehr als
12 % neben der Referenz) neu. Eine Sprecherin mit ähnlicher Tonlage erkennt diese Prüfung nicht –
anhören bleibt nötig. Verworfene Versuche liegen als `<abschnitt>.verworfen.wav` daneben.

```bash
uv run --project docs/videos python docs/videos/sprecher/stimme.py proben      # 5 Proben anhören
uv run --project docs/videos python docs/videos/sprecher/stimme.py klonen 4    # Probe 4 wird die Stimme
```

Die Referenz liegt nur lokal (`sprecher/referenz/`, nicht im Repository). Auf einem anderen
Rechner: Proben neu erzeugen und klonen, oder die Stimme in VoiceStudio exportieren/importieren.

## Neues Video anlegen

1. `aufnahme/videoNN_<thema>.py` nach dem Muster von Video 01. Bausteine in `werkzeug.py`:
   - `Aufnahme(name, stand="leer"|"igel"|"rechnen")` – Stände siehe `demo.py`
   - `a.szene("id")` beginnt einen Abschnitt (je Abschnitt ein Sprechertext)
   - `a.klick(ziel)`, `a.tippen(ziel, text)`, `a.schreiben(text)`, `a.waehlen(ziel, eintrag)`,
     `a.ziehen(von, nach)` – `ziel` ist ein CSS-Selektor oder ein Playwright-Locator
   - `a.zoom_auf(ziel)` zoomt ab jetzt, `a.zoom_aus()` fährt vor Szenenende wieder heraus
   - `a.druck_pdf()` + `a.blatt_einblenden(pdf, name)` zeigt das gedruckte Blatt
   - `a.neuer_tab(aktion)`, `a.herunterladen(aktion)`, `a.datei_einlesen(beschriftung, pfad)`
   - `a.warten_auf_bilder(...)` bricht ab, wenn die Bildsuche nichts liefert
2. `sprecher/<name>.json` mit `nummer`, `titel`, `intro`, einem Text je Szenen-ID, `outro`,
   `weiter` und bei Bildern aus ARASAAC/BildWort `hinweis` (Lizenz im Abspann).
3. `fertigstellen.sh <name>` – der Plan erscheint von selbst in Remotion (`src/plaene/alle.ts`).

Ist eine Szene kürzer als ihr Sprechtext, bleibt das letzte Bild stehen, bis der Satz zu Ende ist.

## Einmalig

```bash
uv sync --project docs/videos
uv run --project docs/videos playwright install chromium
(cd docs/videos/remotion && npm install)
```

## Lizenzen

- **Remotion** ist für Einzelpersonen, gemeinnützige Organisationen und Firmen bis 3 Personen
  kostenlos (remotion.dev/license). Übernimmt eine Organisation die Produktion, neu prüfen.
- **VoiceStudio** steht unter AGPL-3.0, die Stimmmodelle (OmniVoice) unter CC-BY-NC: die Videos
  nur kostenlos verbreiten.
- **Bilder** aus ARASAAC (CC BY-NC-SA) und BildWort: Hinweis im Abspann jedes Videos, das sie zeigt.

## Serverfassung (Video 17)

`aufnahme/server.py` startet die API mit Speicher im Arbeitsspeicher (wie die E2E-Tests) und den
PDF-Dienst auf den Ports 3100/3101; die API liefert den gebauten Editor selbst aus. Konten sind
Beispielkonten (`…@grundschule-am-park.example`). Ist `apps/web/dist` oder `apps/server/dist`
älter als die Quellen, wird vorher `pnpm build` ausgeführt.

## Reels (Instagram)

Kurze Hochformat-Clips (1080×1920, 20–30 s) ohne Sprecher, geschnitten aus den Aufnahmen der
Erklärvideos (`ausgabe/<video>/`). Oben steht die Schlagzeile, in der Mitte ein 4:5-Ausschnitt der App
oder ein gedrucktes Blatt, am Ende Logo und abgen.foerster.rocks. Schnitte und Zeilen fallen auf
Schläge der Musik (`reels/takt.py`; ohne deutlichen Takt gilt ein Raster von 120 BPM).

| Plan | Schlagzeile | Quelle |
|---|---|---|
| `1-blatt-in-60-sekunden` | Arbeitsblatt in 60 Sekunden | Video 01 |
| `2-aufgaben-wuerfeln` | Nie wieder Aufgaben ausdenken | Video 04 |
| `3-lesen-leicht` | Lesen leicht gemacht | Videos 02, 03 |
| `4-drei-niveaus` | Ein Blatt, drei Niveaus | Videos 11, 12 |
| `5-tafelbild` | Vom Blatt an die Tafel | Video 14 |

**Musik:** lizenzfreie Stücke (Pixabay-Lizenz, Werbung ohne Namensnennung erlaubt) in `reels/musik/`;
der Ordner wird nie eingecheckt. Wer das Repository neu klont, legt die Stücke erneut dort ab
(im Plan steht der Dateiname).

**Rendern:** `reels/rendern.sh` (alle) oder `reels/rendern.sh 2-aufgaben-wuerfeln`. Ergebnis:
`fertig/reels/<plan>.mp4` (mit Musik) und `<plan>-ohne-musik.mp4` (ganz ohne Tonspur, etwa um Musik
aus der Instagram-Bibliothek darunterzulegen). Die Aufnahmen der Erklärvideos müssen vorliegen.

**Plan-Felder je Clip:** `video`, `szene`, `von`/`bis` (Sekunden ab Szenenbeginn), `tempo`, `zeile`,
`ausschnitt` (`"blatt"` = ganzes Arbeitsblatt im Editor, `"ganz"`, `{x, y, b}` in Videopixeln, ohne
Angabe der Zoom der Szene) oder `"blatt": true` mit `dauer` für das gedruckte Blatt der Szene.
