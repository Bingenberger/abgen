# Wortlisten der Werkstatt

Die eingebauten Grundwortschatz-Listen liegen als JSON in `packages/text/src/wordlists/`
(Format: `WordList` aus `packages/text/src/wordlists/index.ts`, ohne `count`). Sie werden
einmalig aus der amtlichen Datei des Landes erzeugt und eingecheckt; abgen lädt zur
Laufzeit nichts nach.

Die Skripte brauchen nur Python 3 (Standardbibliothek). Die amtliche Datei vorher
herunterladen (Adresse steht im Kopf des jeweiligen Skripts) und in einem eigenen Ordner
ablegen.

| Liste | Skript   | amtliche Datei                                 | Prüfung                                             |
| ----- | -------- | ---------------------------------------------- | --------------------------------------------------- |
| NRW   | `nrw.py` | `wortliste-grundwortschatz-nrw.xlsx` (QUA-LiS) | 533 Wörter; jede Spalte gegen die Anzahl in Zeile 5 |

```sh
python3 -I scripts/wordlists/nrw.py ~/Downloads/gws/wortliste-grundwortschatz-nrw.xlsx \
  > packages/text/src/wordlists/nrw.json
pnpm --filter @abgen/text test
```

NRW: In der amtlichen Datei weichen zwei Spalten um je ein Wort von ihrer eigenen
Zählzeile ab („kurzes u“ 33 statt 32, „kurzes i“ 73 statt 72). Das Skript meldet das und
übernimmt die Markierungen – sie sind die eigentlichen Daten.
