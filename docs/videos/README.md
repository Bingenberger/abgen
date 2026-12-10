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
