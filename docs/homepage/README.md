# Homepage abgen.foerster.rocks

Statische Vorstellungsseite für abgen: Startseite, alle Erklärvideos und Reels, das Handbuch (online
und als PDF) und Materialien zum Herunterladen. Keine Cookies, keine fremden Einbindungen – alles
liegt auf dem eigenen Server. abgen selbst läuft nicht hier, die Seite verlinkt auf
`bingenberger.github.io/abgen` und auf das neueste Release (`abgen.html`).

**Nie ins Repository** (siehe `.gitignore`): die gebaute Seite `dist/`, Videos, das PDF, die
Bildschirmfotos `fotos/ausgabe/`, die Materialien `materialien/` und die persönliche `konfig.json`.

| Teil            | Ort                                                                          |
| --------------- | ---------------------------------------------------------------------------- |
| Bau-Skript      | `bau/bau.mjs` (Einstieg), je Bereich ein Modul                               |
| Gestaltung      | `stil/seite.css`, `stil/druck.css` (PDF) – Farben und Schriften wie in abgen |
| Handbuch        | `handbuch/*.md`, Reihenfolge in `handbuch/kapitel.json`                      |
| Bildschirmfotos | `fotos/fotos.py` – Standbilder aus den Aufnahmen der Erklärvideos            |
| Videos          | aus `docs/videos/fertig/` und den Sprechertexten / Reel-Plänen               |
| Server          | `SERVER.md`                                                                  |

## Bauen

```bash
pnpm build                                                   # einmal: packages/* (Materialprüfung)
uv run --project docs/videos python docs/homepage/fotos/fotos.py   # fehlende Bildschirmfotos
node docs/homepage/bau/bau.mjs                               # → docs/homepage/dist/
node docs/homepage/bau/bau.mjs --ohne-medien                 # schneller Probebau ohne Videos, Fotos, PDF
```

Der Bau prüft die Ausgabe: keine fremden Server, keine Cookies oder Inline-Skripte (strenge CSP), alle
internen Links vorhanden. Ansehen: `docs/homepage/dist/index.html` im Browser öffnen.

Tests: `node --test 'docs/homepage/tests/*.test.mjs'` und
`uv run --project docs/videos pytest docs/homepage/tests/test_fotos.py`.

## Handbuch pflegen

- Ein Kapitel ist eine Markdown-Datei. Neue Kapitel in `handbuch/kapitel.json` eintragen.
- Bildschirmfoto: `![Bildunterschrift](bild:name)`. `name` ist ein Eintrag in `fotos/fotos.py`.
- Verweis auf ein Kapitel: `[Text](kapitel:03-lineaturen)` oder mit Abschnitt
  `[Text](kapitel:03-lineaturen#das-karofeld)`.
- Hinweiskästen: `> **Tipp:** …` und `> **Achtung:** …`, Tasten: `[[Strg]] + [[Z]]`.
- Nur beschreiben, was die Oberfläche wirklich hat, mit ihren Beschriftungen. Nie „kostenlos“ oder
  „ohne Anmeldung“ schreiben.
- Ändert sich die Oberfläche: Video neu aufnehmen (`docs/videos/aufnahme/…`), dann
  `fotos.py --neu`.

## Materialien

Lege die Dateien in `docs/homepage/materialien/` und beschreibe sie in
`docs/homepage/materialien/materialien.json`:

```json
[
  {
    "datei": "Der Igel.ablatt",
    "titel": "Der Igel",
    "klassen": [2, 3],
    "fach": "Deutsch",
    "thema": "Lesen",
    "beschreibung": "Ein kurzer Sachtext mit Fragen zum Textverständnis.",
    "vorschau": "der-igel.png"
  }
]
```

Pflicht sind `datei`, `titel`, `klassen` (1–4), `fach` und `beschreibung`. `thema` und `vorschau`
(ein Bild im selben Ordner) sind freiwillig. Die Seite ordnet nach Fach und Klasse. Jede Datei bekommt
„Herunterladen“ und „In abgen öffnen“. Der Bau prüft jede Datei wie abgen beim Einlesen und bricht
bei Fehlern mit einer Meldung ab. Ohne Einträge zeigt die Seite „Materialien folgen“. Zum Hochladen muss `materialien.json` da sein
(notfalls mit dem Inhalt `[]`): Sonst würde `rsync --delete` die Materialien auf dem Server löschen.

## Hochladen

1. `konfig.beispiel.json` nach `konfig.json` kopieren und ausfüllen: Name, Anschrift und E-Mail für das
   Impressum, die Speicherdauer der Server-Protokolle und das rsync-Ziel (z. B.
   `"nutzer@server:/var/www/abgen/"`, mit `/` am Ende).
2. `docs/homepage/bau/hochladen.sh --probe` – testet, baut, prüft streng und zeigt, was rsync täte.
3. `docs/homepage/bau/hochladen.sh` – lädt hoch. `--delete` entfernt auf dem Server, was es in `dist/`
   nicht mehr gibt; das Ziel muss also ein eigener Ordner nur für die Homepage sein.

Solange in `konfig.json` Platzhalter wie `[NAME]` stehen, bricht das Hochladen ab.

## Neueste HTML-Datei

`.github/workflows/release-html.yml` baut bei jedem Versions-Tag (`v1.2.3`) die HTML-Fassung und hängt
`abgen.html` an das GitHub-Release. Der Knopf „HTML-Datei herunterladen“ zeigt fest auf
`https://github.com/Bingenberger/abgen/releases/latest/download/abgen.html` – bis zum ersten Release
mit diesem Workflow führt er ins Leere.
