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
frischem Browserspeicher und Beispielblättern aus `aufnahme/daten/`. Nur Video 17 zeigt die
Serverfassung, mit Demo-Konten in einem Server ohne Datenbank.

## Videos

| Video | Aufnahmeskript | Fassung |
|---|---|---|
| 01-erstes-blatt | `video01_erstes_blatt.py` | HTML |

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
12 % neben der Referenz) neu.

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
