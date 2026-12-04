# abgen: Arbeitsblätter als `.ablatt` bauen – Anleitung für KI-Assistenten

Diese Anleitung ist für dich, die KI. Eine Lehrkraft gibt dir einen Auftrag („Arbeitsheft zum
Thema Igel, Klasse 2, mit Silben und Rechenaufgaben“) und diese Datei. Du baust daraus eine
Datei mit der Endung `.ablatt`, die die Lehrkraft in abgen über „Arbeitsblatt einlesen“ öffnet,
prüft und druckt.

**Das Wichtigste:** abgen kann sehr viel selbst – Silben färben, Lücken setzen, Rechenaufgaben
erzeugen, Lösungsblätter drucken. Nutze diese eingebauten Funktionen, statt sie nachzubauen.
Nur dann kann die Lehrkraft das Blatt später mit einem Klick ändern (andere Farben, neue Zahlen,
anderer Zahlenraum).

## 1. Was du ablieferst

Eine ZIP-Datei mit der Endung `.ablatt` und diesem Inhalt:

- `manifest.json` – Kennung der Datei:

  ```json
  {
    "format": "ablatt",
    "version": 1,
    "title": "Igel – Lesen und Rechnen",
    "createdAt": "2026-12-04T08:00:00.000Z",
    "generator": "KI-Assistent"
  }
  ```

- `document.json` – das Arbeitsblatt (Aufbau unten, vollständiges Schema in Teil 2).
- Optional Bilder unter `assets/<sha256>` (siehe Abschnitt 7).

Kannst du keine Dateien erzeugen, gib `manifest.json` und `document.json` als zwei
Codeblöcke aus und sage der Lehrkraft, dass sie beide in eine ZIP-Datei packen und die Endung
in `.ablatt` ändern soll.

## 2. Aufbau von `document.json`

```text
schemaVersion  immer 4
id             beliebige eindeutige Zeichenkette
meta           Titel, Zeitangaben (ISO 8601), authorId (z. B. "ki"), tags
setup          Seitenformat, Ränder, Sprache, Stil der Übungen
styles         Standardschrift, -größe, Textfarbe
frames         Seitenrahmen mit Kopfzeile „Name / Datum“ (optional)
pages          Seiten, je Seite die Felder (items) von hinten nach vorne
seed           beliebige ganze Zahl ≥ 0; aus ihr entstehen die Zahlen der Übungen
language       eigene Silbentrennung (syllableOverrides), sonst {}
```

Übernimm `setup` und `styles` aus den Beispielen; ändere nur, was der Auftrag verlangt
(Querformat: `orientation: "landscape"` und Breite/Höhe tauschen; Stil der Übungen
`taskStyle`: `classic`, `friendly` oder `colorful`).

### Maße und Lage

- Alle Maße in **Millimetern**.
- `x` und `y` zählen ab der linken oberen Ecke des **Inhaltsbereichs**, also innerhalb der
  Ränder. Bei A4 hoch (210 × 297 mm) und 15 mm Rand ist der Inhaltsbereich **180 × 267 mm**.
- Mit Seitenrahmen belegt die Kopfzeile „Name / Datum“ die oberen 10 mm. Setze Felder dann ab
  `y: 12`.
- Jedes Feld hat `id`, `type`, `x`, `y`, `width`, `height`, `rotation` (meist 0) und `locked`
  (meist `false`). Felder dürfen nicht über den Inhaltsbereich hinausragen und sich nicht
  ungewollt überlappen.
- Reihenfolge in `items` = Ebenen: Was später steht, liegt oben.

### Text

Text steht in `content` als ProseMirror-JSON: `doc` → `paragraph` → `text`. Mehrere Absätze
sind mehrere `paragraph`. Auszeichnungen über `marks`:

```json
{
  "type": "paragraph",
  "content": [
    { "type": "text", "text": "Der " },
    { "type": "text", "text": "Igel", "marks": [{ "type": "bold" }] },
    { "type": "text", "text": " schläft.", "marks": [{ "type": "size", "attrs": { "pt": 20 } }] }
  ]
}
```

Marken: `bold`, `italic`, `underline`, `size` (pt), `color` (`#rrggbb`), `font` (Schrift-ID),
`spacing`, `gap` (Lücke, siehe unten), `solution` (nur auf dem Lösungsblatt sichtbar).
Absatz-Ausrichtung über das Feld: `align` (`left`, `center`, `right`, `justify`). Schriftgröße
des ganzen Felds: `fontSize` (pt), Schrift: `font: { "family": "<ID>" }` – nur IDs aus Teil 2.

## 3. Eingebaute Funktion statt Nachbau

Diese Regeln sind der Grund für diese Anleitung. Halte dich daran.

| Du willst …                         | Nimm …                                                                                       | Nicht …                                                 |
| ----------------------------------- | -------------------------------------------------------------------------------------------- | ------------------------------------------------------- |
| Silben farbig                       | Effekt `syllableColors` am Textfeld                                                          | Buchstaben einzeln mit `color` färben                   |
| Silbenbögen                         | Effekt `syllableArcs`                                                                        | Bögen als Formen zeichnen                               |
| Vokale markieren                    | Effekt `vowelDots` oder `highlightChars`                                                     | einzelne Buchstaben einfärben                           |
| Lückentext                          | Effekt `cloze` (zufällig) oder Marke `gap` (gezielt)                                         | Unterstriche `____` tippen                              |
| Buchstabensalat, Wörter rückwärts   | Effekte `shuffle`, `reverse`                                                                 | Wörter selbst verwürfeln                                |
| Rechenaufgaben, Zahlenmauern …      | Feld `task` mit Vorgaben in `config`                                                         | Aufgaben als Text schreiben oder Zahlen erfinden        |
| Schreiblinien                       | Feld `linedText` mit `grade` 1–4                                                             | Linien als Formen zeichnen                              |
| Text auf Schreiblinien              | Textfeld mit Werten aus der Lineatur-Tabelle                                                 | Text irgendwo über die Linien legen                     |
| Lösung zum Eintragen                | Feld `solutionText` oder Marke `solution`                                                    | Lösung auf ein zweites Blatt schreiben                  |
| Wörtersuchrätsel                    | Feld `wordSearch` mit normal geschriebenen Wörtern (`case`, `umlauts` regeln die Schreibung) | Buchstabengitter als Tabelle, Wörter selbst umschreiben |
| Buchstabenwolke                     | Feld `letterCloud`                                                                           | Buchstaben einzeln verteilen                            |
| Arbeitsanweisung mit Symbol         | Feld `pictogram`                                                                             | Symbole als Bild suchen                                 |
| Aufgabennummer                      | Feld `numbering` mit `auto: true`                                                            | Ziffern tippen                                          |
| Leichter/schwerer (Differenzierung) | `levels` am Feld                                                                             | getrennte Dokumente                                     |

### Silben, Bögen, Vokale

```json
"effects": [
  { "type": "syllableColors", "palette": ["#c0392b", "#1f5fbf"] },
  { "type": "syllableArcs" }
]
```

Zwei bis vier Farben in `palette`; abgen trennt die Wörter selbst. Trennt es ein Wort falsch,
trage es in `language.syllableOverrides` ein: `{ "Igelin": "I=ge=lin" }`.

### Lückentext

- Zufällig: `{ "type": "cloze", "mode": "word", "placement": "random", "count": 5,
"minWordLength": 4, "gapStyle": "line" }`. Mit `"appendSolutions": { "order": "alpha",
"separator": " · " }` stehen die fehlenden Wörter darunter.
- Gezielt: Markiere das Lückenwort mit `{ "type": "gap", "attrs": { "id": "l1" } }`. Im Druck
  erscheint eine Linie, auf dem Lösungsblatt das Wort. Jede Lücke braucht eine eigene `id`.

### Übungen (`task`)

```json
{
  "id": "a1",
  "type": "task",
  "x": 0,
  "y": 40,
  "width": 180,
  "height": 60,
  "rotation": 0,
  "locked": false,
  "kind": "operations",
  "mode": "generated",
  "config": { "range": { "min": 0, "max": 20 }, "taskType": "result", "operations": ["add"] },
  "generator": { "version": "operations@1.0.0", "reseed": 0 },
  "resolved": []
}
```

- `resolved` bleibt **leer**: abgen erzeugt die Aufgaben beim Einlesen aus `config` und `seed`.
  Erfinde keine Zahlen. Ausnahme: Die Zahlen sind vorgegeben (siehe „Feste Aufgaben“).
- Nimm die Standard-`config` aus Teil 2 und ändere nur, was der Auftrag sagt (meist `range`).
  Fehlt ein Schlüssel, lehnt abgen die Datei ab und nennt das betroffene Feld.
- `width` und `height`: übliche Größe aus Teil 2; abgen füllt das Feld mit so vielen Aufgaben,
  wie hineinpassen.
- Das Lösungsblatt zu allen Übungen druckt abgen von selbst.

#### Feste Aufgaben (Vorlage nachbauen)

Baust du ein vorhandenes Blatt nach (etwa ein PDF), sind die Zahlen vorgegeben. Dann – und nur
dann – `"mode": "manual"` und die Zellen selbst in `resolved`. Für `operations` hat jede Zeile
`rN.first`, `rN.operator`, `rN.second` und `rN.result` (N ab 0):

```json
"mode": "manual",
"resolved": [
  { "slot": "r0.first", "value": 3, "role": "given" },
  { "slot": "r0.operator", "value": "+", "role": "given" },
  { "slot": "r0.second", "value": 2, "role": "solution" },
  { "slot": "r0.result", "value": 5, "role": "given" }
],
"display": { "placeholder": "line", "cellWidth": 11, "cellHeight": 13 }
```

- `role: "solution"` ist ein Feld zum Ausfüllen (auf dem Arbeitsblatt leer, auf dem
  Lösungsblatt rot), `given` steht da. So entstehen „Was fehlt?“ (3 + □ = 5), Tauschaufgaben
  (alle drei Zahlen `solution`) oder ein vorgerechnetes Beispiel (alles `given`).
- `placeholder`: `line` (Schreiblinie), `box` (Kästchen) oder `none`. `cellHeight` ist
  zugleich der Zeilenabstand: Kästchen 9 mm, Schreiblinien 12–14 mm. Vorgegebene Zahlen im
  Kästchen bekommen an der Zelle `"style": { "border": "box" }`.
- Das Feld zentriert die Zeilen. Für eine linksbündige Spalte `width` ≈ 4 × `cellWidth` + 2.
- Andere Aufgabenarten nur mit `"mode": "generated"`. Formen, die keine Aufgabenart abdeckt
  (etwa „5 = 4 + □“), baust du als Text plus `solutionText` mit `"frame": "box"`.

### Lineaturen und Text darauf

Ein Feld `linedText` zeichnet nur die Linien. Abschreibtext darauf ist ein eigenes Textfeld
**darüber** (später in `items`) mit `fontSize` und `lineHeightPercent` aus der Tabelle in Teil
2 und `"pendingLineatureFit": true`. abgen setzt es beim Öffnen genau auf die Schreiblinie.
Leere Lineaturen zum Schreiben brauchen kein Textfeld.

### Lösungen

- `solutionText`: ein Feld mit `answer`, auf dem Arbeitsblatt leer (Linie oder Kasten,
  `frame`), auf dem Lösungsblatt mit Antwort.
- Marke `solution` im Text: dieser Text erscheint nur auf dem Lösungsblatt.

### Eigenheiten von Formen, Sprechblasen, Nummern und Tabellen

- **Linien:** Die Form `line` läuft von links unten nach rechts oben durchs Feld; mit Höhe 0
  ist sie unsichtbar. Eine waagerechte Linie (Namenszeile, Schreiblinie) ist ein flaches
  `rect`: Höhe = Strichstärke (0,3–0,5 mm), `fill` in der Linienfarbe, `stroke` in derselben
  Farbe mit `weight: 0.01`.
- **Sprechblase** (`bubble`): Die Spitze sitzt immer unten. `tail` ist ihr Endpunkt relativ zur
  linken oberen Feldecke, z. B. `{ "x": 7, "y": <height> }`; die Blase selbst ist 6 mm
  niedriger als das Feld. `padding` 2–3 mm hält den Text vom Rand fern.
- **Nummern** (`numbering`, `auto: true`) zählen durchs ganze Dokument. Soll jede Seite bei 1
  beginnen, bekommt die erste Nummer der Seite `"start": 1`. Für Legenden („1 = Grundaufgabe“)
  Text statt `numbering` nehmen – sonst zählen sie mit. Auf einer dunklen Marke (Kreis,
  Quadrat) die Ziffer hell setzen: `"color": "#ffffff"`.
- **Tabellen** zentrieren den Zellinhalt. Andere Ausrichtung am Absatz:
  `{ "type": "paragraph", "attrs": { "align": "left" }, "content": [...] }`.
- **Fett** wirkt nur bei Schriften mit Fettschnitt (Spalte „Fett“ in Teil 2).

### Differenzierung

`"levels": ["basic"]` (★), `["standard"]` (★★), `["advanced"]` (★★★) an einem Feld: Es
erscheint nur auf dem Blatt dieser Lerngruppe. Felder ohne `levels` erscheinen auf allen. Beim
Drucken entsteht je Lerngruppe ein Blatt. Varianten derselben Aufgabe für verschiedene Lerngruppen dürfen an derselben Stelle liegen (siehe Beispiel 2): Im Editor überlappen sie in der Ansicht „Alle“, gedruckt wird je Lerngruppe nur die passende.

## 4. Seiten und Seitenrahmen

- Mehrere Seiten = mehrere Einträge in `pages`. Für ein Heft lieber mehrere übersichtliche
  Seiten als eine volle.
- Seitenrahmen mit Kopfzeile „Name / Datum“: einmal unter `frames` anlegen (siehe Beispiel 1)
  und auf jeder Seite mit `frameId` darauf verweisen. Seiten ohne `frameId` (etwa ein
  Deckblatt) haben keinen Rahmen.
- Kopf- und Fußzeile bestehen aus Zeilen zu je 10 mm. Blöcke außer Name und Datum:
  `{ "kind": "pageNumber", "format": "n" }` (Seitenzahl), `{ "kind": "text", "content": … }`
  und `{ "kind": "selfAssessment", "style": "smileys", "levels": 3 }` (auch `stars`,
  `traffic`; `levels` 2–5 Stufen). Ein „So gut kann ich das“-Kasten am Heftende ist ein eigener
  Rahmen mit je einer Fußzeile aus Text und Selbsteinschätzung; `"stripes": { "header": false,
"footer": true }` am Rahmen hinterlegt jede zweite Zeile.

## 5. Gestaltung für die Grundschule

- Große, klare Schrift: Fließtext 14–18 pt, Überschriften 20–28 pt.
- Viel Weißraum, eine Aufgabe pro Zeile oder Block, Arbeitsanweisung mit Piktogramm.
- Schreibschrift (`playwrite-…`) nur, wenn der Auftrag sie verlangt; Lesetexte meist in
  `grundschrift` oder `andika`.
- Eine Seite pro Lernschritt; Lösungen nie auf dem Arbeitsblatt.

## 6. Beispiele

Alle drei Beispiele sind vollständige `document.json` und werden von abgen angenommen.

### Beispiel 1: Leseblatt mit Silben, Lückentext und Piktogramm

```json ablatt-beispiel
{
  "schemaVersion": 4,
  "id": "leseblatt-igel",
  "meta": {
    "title": "Der Igel",
    "tags": ["Lesen", "Klasse 2"],
    "authorId": "ki",
    "createdAt": "2026-12-04T08:00:00.000Z",
    "updatedAt": "2026-12-04T08:00:00.000Z"
  },
  "setup": {
    "output": "paper",
    "size": { "width": 210, "height": 297 },
    "orientation": "portrait",
    "margins": { "top": 15, "right": 15, "bottom": 15, "left": 15 },
    "duplex": false,
    "lineWeight": 1,
    "solutionColor": "solution",
    "placeValueColors": null,
    "locale": "de-DE",
    "handDrawn": false,
    "taskStyle": "friendly",
    "grid": { "step": 5, "visible": false }
  },
  "styles": {
    "defaultFont": { "family": "grundschrift" },
    "defaultFontSize": 16,
    "textColor": "#1a1a1a"
  },
  "frames": {
    "rahmen": {
      "id": "rahmen",
      "name": "Standard",
      "header": [
        {
          "blocks": [
            { "kind": "name", "label": "Name:" },
            { "kind": "date", "label": "Datum:" }
          ]
        }
      ],
      "footer": [],
      "taskBlocks": 1,
      "pointsColumn": { "enabled": false, "sumInFooter": false },
      "lines": [],
      "font": { "family": "andika" },
      "fontSize": 12
    }
  },
  "pages": [
    {
      "id": "s1",
      "frameId": "rahmen",
      "items": [
        {
          "id": "titel",
          "type": "text",
          "x": 0,
          "y": 14,
          "width": 180,
          "height": 14,
          "rotation": 0,
          "locked": false,
          "fontSize": 26,
          "align": "center",
          "content": {
            "type": "doc",
            "content": [
              {
                "type": "paragraph",
                "content": [{ "type": "text", "text": "Der Igel", "marks": [{ "type": "bold" }] }]
              }
            ]
          },
          "effects": [{ "type": "syllableColors", "palette": ["#c0392b", "#1f5fbf"] }]
        },
        {
          "id": "symbol-lesen",
          "type": "pictogram",
          "x": 0,
          "y": 34,
          "width": 16,
          "height": 20,
          "rotation": 0,
          "locked": false,
          "symbol": "read",
          "label": "Lesen"
        },
        {
          "id": "lesetext",
          "type": "text",
          "x": 22,
          "y": 34,
          "width": 158,
          "height": 50,
          "rotation": 0,
          "locked": false,
          "fontSize": 18,
          "lineHeightPercent": 160,
          "content": {
            "type": "doc",
            "content": [
              {
                "type": "paragraph",
                "content": [
                  {
                    "type": "text",
                    "text": "Der Igel schläft im Winter unter einem Haufen Blätter. Im Frühling wacht er auf und sucht Käfer und Würmer."
                  }
                ]
              }
            ]
          },
          "effects": [
            { "type": "syllableColors", "palette": ["#c0392b", "#1f5fbf"] },
            { "type": "syllableArcs" }
          ]
        },
        {
          "id": "symbol-schreiben",
          "type": "pictogram",
          "x": 0,
          "y": 94,
          "width": 16,
          "height": 20,
          "rotation": 0,
          "locked": false,
          "symbol": "write",
          "label": "Schreiben"
        },
        {
          "id": "lueckentext",
          "type": "text",
          "x": 22,
          "y": 94,
          "width": 158,
          "height": 50,
          "rotation": 0,
          "locked": false,
          "fontSize": 18,
          "lineHeightPercent": 200,
          "content": {
            "type": "doc",
            "content": [
              {
                "type": "paragraph",
                "content": [
                  { "type": "text", "text": "Im Winter " },
                  {
                    "type": "text",
                    "text": "schläft",
                    "marks": [{ "type": "gap", "attrs": { "id": "l1", "length": 25 } }]
                  },
                  { "type": "text", "text": " der Igel. Er frisst gern " },
                  {
                    "type": "text",
                    "text": "Käfer",
                    "marks": [{ "type": "gap", "attrs": { "id": "l2", "length": 25 } }]
                  },
                  { "type": "text", "text": "." }
                ]
              }
            ]
          },
          "effects": []
        }
      ]
    }
  ],
  "seed": 1201,
  "language": { "syllableOverrides": {} }
}
```

### Beispiel 2: Rechenblatt mit Übungen, Lerngruppen, Lösungsfeld und festen Aufgaben

```json ablatt-beispiel
{
  "schemaVersion": 4,
  "id": "rechenblatt-igel",
  "meta": {
    "title": "Igel rechnen",
    "tags": ["Mathe"],
    "authorId": "ki",
    "createdAt": "2026-12-04T08:00:00.000Z",
    "updatedAt": "2026-12-04T08:00:00.000Z"
  },
  "setup": {
    "output": "paper",
    "size": { "width": 210, "height": 297 },
    "orientation": "portrait",
    "margins": { "top": 15, "right": 15, "bottom": 15, "left": 15 },
    "duplex": false,
    "lineWeight": 1,
    "solutionColor": "solution",
    "placeValueColors": null,
    "locale": "de-DE",
    "handDrawn": false,
    "taskStyle": "friendly",
    "grid": { "step": 5, "visible": false }
  },
  "styles": {
    "defaultFont": { "family": "grundschrift" },
    "defaultFontSize": 16,
    "textColor": "#1a1a1a"
  },
  "pages": [
    {
      "id": "s1",
      "items": [
        {
          "id": "nummer-1",
          "type": "numbering",
          "x": 0,
          "y": 0,
          "width": 10,
          "height": 10,
          "rotation": 0,
          "locked": false,
          "auto": true,
          "format": "n."
        },
        {
          "id": "anweisung-1",
          "type": "text",
          "x": 12,
          "y": 0,
          "width": 168,
          "height": 10,
          "rotation": 0,
          "locked": false,
          "content": {
            "type": "doc",
            "content": [
              { "type": "paragraph", "content": [{ "type": "text", "text": "Rechne aus." }] }
            ]
          },
          "effects": []
        },
        {
          "id": "plus-leicht",
          "type": "task",
          "x": 0,
          "y": 14,
          "width": 180,
          "height": 60,
          "rotation": 0,
          "locked": false,
          "levels": ["basic"],
          "kind": "operations",
          "mode": "generated",
          "config": {
            "range": { "min": 0, "max": 10 },
            "taskType": "result",
            "operations": ["add"]
          },
          "generator": { "version": "operations@1.0.0", "reseed": 0 },
          "resolved": []
        },
        {
          "id": "plus-schwer",
          "type": "task",
          "x": 0,
          "y": 14,
          "width": 180,
          "height": 60,
          "rotation": 0,
          "locked": false,
          "levels": ["advanced"],
          "kind": "operations",
          "mode": "generated",
          "config": {
            "range": { "min": 0, "max": 100 },
            "taskType": "result",
            "operations": ["add", "sub"]
          },
          "generator": { "version": "operations@1.0.0", "reseed": 0 },
          "resolved": []
        },
        {
          "id": "mauer",
          "type": "task",
          "x": 0,
          "y": 84,
          "width": 60,
          "height": 45,
          "rotation": 0,
          "locked": false,
          "kind": "numberWall",
          "mode": "generated",
          "config": {
            "range": { "min": 0, "max": 20 },
            "taskType": "base",
            "levels": 3,
            "operation": "add"
          },
          "generator": { "version": "numberWall@1.0.0", "reseed": 0 },
          "resolved": []
        },
        {
          "id": "frage",
          "type": "text",
          "x": 0,
          "y": 140,
          "width": 120,
          "height": 10,
          "rotation": 0,
          "locked": false,
          "content": {
            "type": "doc",
            "content": [
              {
                "type": "paragraph",
                "content": [{ "type": "text", "text": "Wie viele Beine hat ein Igel?" }]
              }
            ]
          },
          "effects": []
        },
        {
          "id": "antwort",
          "type": "solutionText",
          "x": 125,
          "y": 140,
          "width": 40,
          "height": 10,
          "rotation": 0,
          "locked": false,
          "answer": "4",
          "frame": "underline",
          "equalWidthOnPage": false
        },
        {
          "id": "was-fehlt",
          "type": "task",
          "x": 0,
          "y": 160,
          "width": 46,
          "height": 26.5,
          "rotation": 0,
          "locked": false,
          "kind": "operations",
          "mode": "manual",
          "config": {
            "range": { "min": 0, "max": 10 },
            "taskType": "result",
            "operations": ["add"]
          },
          "generator": { "version": "operations@1.0.0", "reseed": 0 },
          "resolved": [
            { "slot": "r0.first", "value": 3, "role": "given" },
            { "slot": "r0.operator", "value": "+", "role": "given" },
            { "slot": "r0.second", "value": 2, "role": "solution" },
            { "slot": "r0.result", "value": 5, "role": "given" },
            { "slot": "r1.first", "value": 4, "role": "given" },
            { "slot": "r1.operator", "value": "+", "role": "given" },
            { "slot": "r1.second", "value": 1, "role": "solution" },
            { "slot": "r1.result", "value": 5, "role": "given" }
          ],
          "display": { "placeholder": "line", "cellWidth": 11, "cellHeight": 13 }
        }
      ]
    }
  ],
  "seed": 1202,
  "language": { "syllableOverrides": {} }
}
```

### Beispiel 3: Zweiseitiges Heft mit Lineatur und Rätseln

```json ablatt-beispiel
{
  "schemaVersion": 4,
  "id": "heft-igel",
  "meta": {
    "title": "Mein Igel-Heft",
    "tags": ["Deutsch"],
    "authorId": "ki",
    "createdAt": "2026-12-04T08:00:00.000Z",
    "updatedAt": "2026-12-04T08:00:00.000Z"
  },
  "setup": {
    "output": "paper",
    "size": { "width": 210, "height": 297 },
    "orientation": "portrait",
    "margins": { "top": 15, "right": 15, "bottom": 15, "left": 15 },
    "duplex": false,
    "lineWeight": 1,
    "solutionColor": "solution",
    "placeValueColors": null,
    "locale": "de-DE",
    "handDrawn": false,
    "taskStyle": "friendly",
    "grid": { "step": 5, "visible": false }
  },
  "styles": {
    "defaultFont": { "family": "grundschrift" },
    "defaultFontSize": 16,
    "textColor": "#1a1a1a"
  },
  "pages": [
    {
      "id": "s1",
      "items": [
        {
          "id": "anweisung-abschreiben",
          "type": "text",
          "x": 0,
          "y": 0,
          "width": 180,
          "height": 10,
          "rotation": 0,
          "locked": false,
          "content": {
            "type": "doc",
            "content": [
              {
                "type": "paragraph",
                "content": [{ "type": "text", "text": "Schreibe den Satz ab." }]
              }
            ]
          },
          "effects": []
        },
        {
          "id": "linien",
          "type": "linedText",
          "x": 0,
          "y": 14,
          "width": 180,
          "height": 72,
          "rotation": 0,
          "locked": false,
          "grade": 1,
          "lineHeightPercent": 100,
          "ratio": "1:1:1",
          "highlightMainRow": false,
          "rowGap": 6
        },
        {
          "id": "vorlage",
          "type": "text",
          "x": 0,
          "y": 14,
          "width": 180,
          "height": 18,
          "rotation": 0,
          "locked": false,
          "fontSize": 22,
          "lineHeightPercent": 231.93,
          "pendingLineatureFit": true,
          "content": {
            "type": "doc",
            "content": [
              {
                "type": "paragraph",
                "content": [{ "type": "text", "text": "Der Igel hat Stacheln." }]
              }
            ]
          },
          "effects": []
        }
      ]
    },
    {
      "id": "s2",
      "items": [
        {
          "id": "suchsel",
          "type": "wordSearch",
          "x": 0,
          "y": 0,
          "width": 120,
          "height": 120,
          "rotation": 0,
          "locked": false,
          "cols": 10,
          "rows": 10,
          "difficulty": "easy",
          "words": ["Igel", "Laub", "Käfer", "Winter"],
          "umlauts": "expand",
          "case": "upper",
          "appendWords": true,
          "highlightFirst": false,
          "reseed": 0
        },
        {
          "id": "wolke",
          "type": "letterCloud",
          "x": 0,
          "y": 130,
          "width": 120,
          "height": 60,
          "rotation": 0,
          "locked": false,
          "text": "Stacheln",
          "highlightFirst": true,
          "colorVariant": "syllables",
          "reseed": 0
        }
      ]
    }
  ],
  "seed": 1203,
  "language": { "syllableOverrides": {} }
}
```

## 7. Bilder (optional)

Bilder liegen als Datei im ZIP unter `assets/<sha256>` (SHA-256 der Bytes, hexadezimal,
klein) und als Eintrag in `document.assets` unter einer ID. Das Feld `image` verweist mit
`assetId` darauf. Erlaubt sind PNG, JPEG, WebP und SVG; nur Bilder mit klarer Lizenz (eigene,
CC0, CC BY). Ohne passende Bilder: lieber Piktogramme nutzen oder die Lehrkraft in abgen Bilder
suchen lassen (ARASAAC, BildWort).

## 8. Prüfliste vor dem Abliefern

- `document.json` ist gültiges JSON und passt zum Schema in Teil 2.
- `schemaVersion` ist 4; alle `id` sind eindeutig (auch über Seiten hinweg).
- Jede `frameId` und jede `assetId` gibt es wirklich.
- Alle Felder liegen innerhalb des Inhaltsbereichs (A4 hoch: 180 × 267 mm).
- Silben, Lücken, Rätsel und Übungen nutzen die eingebauten Funktionen (Abschnitt 3).
- Übungen: `mode: "generated"`, `resolved: []`, `config` aus Teil 2 – außer bei vorgegebenen
  Zahlen aus einer Vorlage (`mode: "manual"` mit allen Zellen).
- Nur Schrift-IDs aus Teil 2.

Lehnt abgen die Datei ab, zeigt es die Probleme mit Feldpfad, z. B.
`pages[0].items[3].kind: Unbekannte Aufgabenart`. Die Lehrkraft gibt sie dir zurück; korrigiere
genau diese Stellen.

## Teil 2: Nachschlagen (erzeugt – nicht von Hand ändern)

Dieser Teil entsteht aus dem Programmcode von abgen und passt immer zur aktuellen Fassung.

### Schriften

Nur diese IDs sind erlaubt (`font: { "family": "<ID>" }`). „Fett: nein“ heißt: Die Marke
`bold` bleibt ohne Wirkung – für Hervorhebungen dann eine Schrift mit Fettschnitt (Marke
`font`), Farbe oder Größe nehmen.

| ID | Name | Art | Fett |
| --- | --- | --- | --- |
| `playwrite-de-va` | Playwrite DE VA | Schreibschrift | ja |
| `playwrite-de-la` | Playwrite DE LA | Schreibschrift | ja |
| `playwrite-de-sas` | Playwrite DE SAS | Schreibschrift | ja |
| `playwrite-de-grund` | Playwrite DE Grund | Schreibschrift | ja |
| `playwrite-at` | Playwrite AT | Schreibschrift | ja |
| `grundschrift` | Grundschrift | Druckschrift | nein |
| `gruschudru-basic` | Gruschudru Basic | Druckschrift | nein |
| `fibel-nord` | Fibel Nord | Druckschrift | nein |
| `andika` | Andika | Leselernschrift | ja |
| `avela-buch` | Avela Buch | Leselernschrift | ja |
| `atkinson` | Atkinson Hyperlegible | barrierefrei | ja |
| `abeezee` | ABeeZee | Druckschrift | nein |
| `opendyslexic` | OpenDyslexic | barrierefrei | ja |

### Lineaturen (`linedText`, Feld `grade`)

Werte für eine Lineatur mit `lineHeightPercent: 100`, `ratio: "1:1:1"` und dem
`rowGap` der Klasse. Ein Textfeld, das auf der Lineatur stehen soll, bekommt genau die
`fontSize` und `lineHeightPercent` aus der Tabelle und `pendingLineatureFit: true`;
abgen setzt es beim Öffnen genau auf die Schreiblinie.

| `grade` | Linien | Zeilenhöhe mm | Abstand mm (`rowGap`) | Zeilenvorschub mm | Text darauf: `fontSize` pt | Text darauf: `lineHeightPercent` |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | Vierlinien | 12 | 6 | 18 | 22 | 231.93 |
| 2 | Vierlinien | 10 | 5 | 15 | 18 | 236.22 |
| 3 | Band | 5 | 12 | 17 | 27 | 178.48 |
| 4 | Grundlinie | 3.5 | 6.5 | 10 | 19 | 149.19 |

### Text-Effekte (`effects` an Text und Sprechblase)

- `syllableColors`: `palette`, `scope` (optional)
- `syllableArcs`
- `vowelDots`
- `highlightChars`: `rules`
- `cloze`: `mode`, `placement`, `count` (optional), `minWordLength`, `gapStyle`, `appendSolutions` (optional), `reseed` (optional)
- `shuffle`: `mode`, `writeLine`, `reseed` (optional)
- `reverse`: `mode`, `writeLine`
- `wordSnake`: `case`, `stripPunctuation`
- `shuffleSentences`: `reseed` (optional)
- `case`: `to`
- `mirror`
- `eraser`: `strength`
- `strokesOnly`

### Piktogramme für Arbeitsaufträge (`pictogram`, Feld `symbol`)

- Arbeitsformen: `single` (Einzelarbeit), `partner` (Partnerarbeit), `group` (Gruppenarbeit), `circleTime` (Sitzkreis), `present` (Vortragen), `quiet` (Leise arbeiten)
- Tätigkeiten: `read` (Lesen), `write` (Schreiben), `paint` (Anmalen), `cut` (Ausschneiden), `glue` (Aufkleben), `listen` (Zuhören), `speak` (Sprechen), `think` (Nachdenken), `check` (Kontrollieren), `tick` (Ankreuzen), `underline` (Unterstreichen), `encircle` (Einkreisen), `connect` (Verbinden), `calculate` (Rechnen), `lay` (Legen), `point` (Zeigen), `lookup` (Nachschlagen), `computer` (Am Gerät)
- Material: `ruler` (Lineal), `eraser` (Radiergummi), `pencils` (Buntstifte), `notebook` (Heft), `book` (Buch), `dictionary` (Wörterbuch), `abacus` (Rechenrahmen), `dice` (Würfel), `counters` (Plättchen), `tablet` (Tablet), `headphones` (Kopfhörer)
- Organisation: `time` (Zeit), `tip` (Tipp), `extra` (Zusatzaufgabe), `homework` (Hausaufgabe)

### Aufgabenarten (`task`, Feld `kind`)

Für jede Übung: `mode: "generated"`, `generator: { "version": "<Generator>", "reseed": 0 }`,
`resolved: []` und eine `config`. Die Standard-`config` passt immer; ändere nur, was der
Auftrag verlangt (z. B. `range`). abgen erzeugt die Aufgaben beim Einlesen.

#### `operations` – Rechenpäckchen

- Generator: `operations@1.0.0`
- Übliche Größe: 60 × 45 mm
- Standard-`config`: `{"range":{"min":0,"max":20},"taskType":"result","operations":["add"]}`

#### `numberWall` – Zahlenmauer

- Generator: `numberWall@1.0.0`
- Übliche Größe: 60 × 45 mm
- Standard-`config`: `{"range":{"min":0,"max":20},"taskType":"base","levels":3,"operation":"add"}`

#### `numberHouse` – Zahlenhaus

- Generator: `numberHouse@1.0.0`
- Übliche Größe: 60 × 45 mm
- Standard-`config`: `{"range":{"min":6,"max":10},"taskType":"halves","floors":3}`

#### `numberTriangle` – Rechendreieck

- Generator: `numberTriangle@1.0.0`
- Übliche Größe: 55 × 55 mm
- Standard-`config`: `{"range":{"min":1,"max":20},"taskType":"corners","operation":"add"}`

#### `arrowChain` – Pfeilbild

- Generator: `arrowChain@1.0.0`
- Übliche Größe: 150 × 20 mm
- Standard-`config`: `{"range":{"min":0,"max":100},"taskType":"result","boxes":4,"operations":["add","sub"]}`

#### `numberChain` – Zahlenkette

- Generator: `numberChain@1.0.0`
- Übliche Größe: 150 × 20 mm
- Standard-`config`: `{"range":{"min":0,"max":100},"taskType":"forward","length":5,"operation":"add"}`

#### `arithmeticTable` – Rechentabelle

- Generator: `arithmeticTable@1.0.0`
- Übliche Größe: 70 × 50 mm
- Standard-`config`: `{"range":{"min":0,"max":100},"taskType":"cells","operation":"add","rows":3,"cols":3}`

#### `tenFrame` – Zehnerfeld

- Generator: `tenFrame@1.0.0`
- Übliche Größe: 60 × 35 mm
- Standard-`config`: `{"range":{"min":1,"max":10},"taskType":"dots","operation":"add"}`

#### `twentyFrame` – Zwanzigerfeld

- Generator: `twentyFrame@1.0.0`
- Übliche Größe: 90 × 35 mm
- Standard-`config`: `{"range":{"min":1,"max":20},"taskType":"dots","operation":"add"}`

#### `hundredFrame` – Hunderterfeld

- Generator: `hundredFrame@1.0.0`
- Übliche Größe: 80 × 90 mm
- Standard-`config`: `{"range":{"min":1,"max":100},"taskType":"dots","operation":"add"}`

#### `hundredChart` – Hundertertafel

- Generator: `hundredChart@1.0.0`
- Übliche Größe: 100 × 90 mm
- Standard-`config`: `{"range":{"min":1,"max":100},"taskType":"fill","rows":10,"cols":10,"visible":"random","visibleCount":20,"start":1}`

#### `numberLine` – Zahlenstrahl

- Generator: `numberLine@1.0.0`
- Übliche Größe: 170 × 30 mm
- Standard-`config`: `{"range":{"min":0,"max":20},"taskType":"labels","step":1,"labelEvery":5,"jumps":0}`

#### `calcLine` – Rechenstrich

- Generator: `calcLine@1.0.0`
- Übliche Größe: 170 × 66 mm
- Standard-`config`: `{"range":{"min":0,"max":100},"taskType":"fill","operations":["add"],"strategy":"stepwise","arcs":"given","second":"tensUnits","crossing":{"tens":"with"}}`

#### `abacus` – Rechenrahmen

- Generator: `abacus@1.0.0`
- Übliche Größe: 140 × 56 mm
- Standard-`config`: `{"range":{"min":1,"max":20},"taskType":"read","size":20}`

#### `discoveryPacket` – Entdeckerpäckchen

- Generator: `discoveryPacket@1.0.0`
- Übliche Größe: 170 × 66 mm
- Standard-`config`: `{"range":{"min":0,"max":20},"taskType":"fill","operation":"add","breakPattern":false,"writingLines":2}`

#### `gridPattern` – Kästchenmuster

- Generator: `gridPattern@1.0.0`
- Übliche Größe: 170 × 80 mm
- Standard-`config`: `{"range":{"min":0,"max":0},"taskType":"mirror","axis":"vertical","difficulty":"medium"}`

#### `readColor` – Lesemalblatt

- Generator: `readColor@1.0.0`
- Übliche Größe: 170 × 100 mm
- Standard-`config`: `{"range":{"min":0,"max":0},"taskType":"color","sentences":4,"distractors":2}`

#### `syllableCarpet` – Silbenteppich

- Generator: `syllableCarpet@1.0.0`
- Übliche Größe: 170 × 48 mm
- Standard-`config`: `{"range":{"min":0,"max":0},"taskType":"read","consonants":"M L","vowels":"basic","layout":"ordered","capital":true}`

#### `sentencePuzzle` – Satzpuzzle

- Generator: `sentencePuzzle@1.0.0`
- Übliche Größe: 170 × 66 mm
- Standard-`config`: `{"range":{"min":0,"max":0},"taskType":"order","texts":[]}`

#### `gapWords` – Lückenwörter

- Generator: `gapWords@1.0.0`
- Übliche Größe: 170 × 56 mm
- Standard-`config`: `{"range":{"min":0,"max":0},"taskType":"fill","words":[],"gaps":"vowels"}`

#### `abcOrder` – ABC-Ordnen

- Generator: `abcOrder@1.0.0`
- Übliche Größe: 170 × 50 mm
- Standard-`config`: `{"range":{"min":0,"max":0},"taskType":"order","words":[]}`

#### `pictureWrite` – Wort zum Bild

- Generator: `pictureWrite@1.0.0`
- Übliche Größe: 160 × 80 mm
- Standard-`config`: `{"range":{"min":0,"max":0},"taskType":"write","words":[],"pictures":{},"lines":true}`

#### `wordPictureMatch` – Wort und Bild

- Generator: `wordPictureMatch@1.0.0`
- Übliche Größe: 140 × 96 mm
- Standard-`config`: `{"range":{"min":0,"max":0},"taskType":"match","words":[],"pictures":{}}`

#### `clock` – Uhr

- Generator: `clock@1.0.0`
- Übliche Größe: 45 × 55 mm
- Standard-`config`: `{"range":{"min":0,"max":12},"taskType":"read","given":"hands","restrict":"quarter","twoTimes":false}`

#### `writtenMethod` – Schriftliches Rechnen

- Generator: `writtenMethod@1.0.0`
- Übliche Größe: 50 × 40 mm
- Standard-`config`: `{"range":{"min":100,"max":999},"taskType":"standard","operation":"add","operands":2,"carry":true}`

#### `partialWrittenMethod` – Halbschriftliches Rechnen

- Generator: `partialWrittenMethod@1.0.0`
- Übliche Größe: 80 × 30 mm
- Standard-`config`: `{"range":{"min":11,"max":100},"taskType":"steps","operation":"add","showSigns":true}`

#### `decomposition` – Zerlegungsaufgabe

- Generator: `decomposition@1.0.0`
- Übliche Größe: 120 × 45 mm
- Standard-`config`: `{"range":{"min":1,"max":100},"taskType":"steps","crossing":10,"count":4,"operation":"add"}`

#### `comparison` – Vergleichsaufgabe

- Generator: `comparison@1.0.0`
- Übliche Größe: 60 × 60 mm
- Standard-`config`: `{"range":{"min":0,"max":100},"taskType":"sign","count":6,"allowEqual":false}`

#### `magicSquare` – Magisches Quadrat

- Generator: `magicSquare@1.0.0`
- Übliche Größe: 55 × 60 mm
- Standard-`config`: `{"range":{"min":1,"max":100},"taskType":"fill","size":3,"givenCount":5}`

#### `operatorWheel` – Operatorfeld

- Generator: `operatorWheel@1.0.0`
- Übliche Größe: 70 × 70 mm
- Standard-`config`: `{"range":{"min":0,"max":100},"taskType":"out","operation":"add","spokes":6,"withCenter":true}`

#### `calcWheel` – Rechenrad

- Generator: `calcWheel@1.0.0`
- Übliche Größe: 70 × 70 mm
- Standard-`config`: `{"range":{"min":1,"max":100},"taskType":"rings","rings":2,"segments":6,"operation":"add","gaps":"ring"}`

#### `multiplicationGrid` – Mal-Tabelle mit Summen

- Generator: `multiplicationGrid@1.0.0`
- Übliche Größe: 80 × 60 mm
- Standard-`config`: `{"range":{"min":1,"max":100},"taskType":"grid","rows":3,"cols":3,"level":"medium"}`

#### `geoboard` – Geobrett

- Generator: `geoboard@1.0.0`
- Übliche Größe: 70 × 70 mm
- Standard-`config`: `{"range":{"min":0,"max":25},"taskType":"area","pins":5}`

#### `placeValueTable` – Stellenwerttafel

- Generator: `placeValueTable@1.0.0`
- Übliche Größe: 90 × 45 mm
- Standard-`config`: `{"range":{"min":100,"max":999},"taskType":"split","places":3,"count":4}`

#### `money` – Rechengeld

- Generator: `money@1.0.0`
- Übliche Größe: 150 × 40 mm
- Standard-`config`: `{"range":{"min":0,"max":20},"taskType":"pay","maxCents":2000,"pieces":"both","count":4}`

#### `baseTenBlocks` – Mehrsystemblöcke

- Generator: `baseTenBlocks@1.0.0`
- Übliche Größe: 150 × 60 mm
- Standard-`config`: `{"range":{"min":10,"max":999},"taskType":"count","count":3}`

#### `trueFalse` – Richtig/Falsch

- Generator: `trueFalse@1.0.0`
- Übliche Größe: 170 × 70 mm
- Standard-`config`: `{"range":{"min":1,"max":20},"taskType":"check","count":5}`

#### `multipleChoice` – Ankreuzen

- Generator: `multipleChoice@1.0.0`
- Übliche Größe: 170 × 70 mm
- Standard-`config`: `{"range":{"min":1,"max":20},"taskType":"choice","count":4}`

#### `matching` – Zuordnen

- Generator: `matching@1.0.0`
- Übliche Größe: 120 × 60 mm
- Standard-`config`: `{"range":{"min":1,"max":20},"taskType":"match","count":5}`

#### `crossword` – Kreuzworträtsel

- Generator: `crossword@1.0.0`
- Übliche Größe: 120 × 150 mm
- Standard-`config`: `{"range":{"min":0,"max":10},"taskType":"fill","size":11,"entries":[{"word":"Hund","clue":"Er bellt."},{"word":"Nase","clue":"Damit riecht man."},{"word":"Haus","clue":"Darin wohnt man."}]}`

#### `syllablePuzzle` – Silbenrätsel

- Generator: `syllablePuzzle@1.0.0`
- Übliche Größe: 150 × 50 mm
- Standard-`config`: `{"range":{"min":0,"max":10},"taskType":"build","words":["Ta=sche","Blu=me","Som=mer"]}`

#### `phonicsTable` – Anlauttabelle

- Generator: `phonicsTable@1.0.0`
- Übliche Größe: 170 × 190 mm
- Standard-`config`: `{"range":{"min":0,"max":10},"taskType":"table","cols":6}`

#### `wordProblem` – Textaufgabe

- Generator: `wordProblem@1.0.0`
- Übliche Größe: 170 × 80 mm
- Standard-`config`: `{"range":{"min":0,"max":100},"taskType":"text","template":"random","themes":["sach","raetsel","zeit","geld"],"steps":"any","decimals":0}`

### JSON-Schema von `document.json`

Vollständig und maßgeblich. Felder, die hier nicht `required` sind, haben Vorgaben und dürfen
fehlen.

```json
{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"schemaVersion":{"type":"number","const":4},"id":{"type":"string","minLength":1},"meta":{"type":"object","properties":{"title":{"type":"string","minLength":1},"description":{"type":"string"},"subject":{"type":"string"},"grades":{"type":"array","items":{"anyOf":[{"type":"number","const":1},{"type":"number","const":2},{"type":"number","const":3},{"type":"number","const":4}]}},"tags":{"default":[],"type":"array","items":{"type":"string"}},"authorId":{"type":"string","minLength":1},"createdAt":{"type":"string"},"updatedAt":{"type":"string"},"templateOf":{"type":"string","minLength":1}},"required":["title","authorId","createdAt","updatedAt"]},"setup":{"type":"object","properties":{"output":{"type":"string","enum":["paper","board"]},"size":{"type":"object","properties":{"width":{"type":"number"},"height":{"type":"number"}},"required":["width","height"]},"orientation":{"type":"string","enum":["portrait","landscape"]},"margins":{"type":"object","properties":{"top":{"type":"number"},"right":{"type":"number"},"bottom":{"type":"number"},"left":{"type":"number"}},"required":["top","right","bottom","left"]},"duplex":{"type":"boolean"},"boardAspect":{"type":"string","enum":["16:9","4:3"]},"lineWeight":{"type":"number","exclusiveMinimum":0},"solutionColor":{"type":["string","null"]},"placeValueColors":{"anyOf":[{"type":"object","properties":{"ones":{"type":"string"},"tens":{"type":"string"},"hundreds":{"type":"string"},"thousands":{"type":"string"}},"required":["ones","tens","hundreds","thousands"]},{"type":"null"}]},"placeValueAll":{"type":"boolean"},"locale":{"type":"string","enum":["de-DE","de-AT","de-CH","en-US"]},"handDrawn":{"type":"boolean"},"grid":{"type":"object","properties":{"step":{"type":"number"},"visible":{"type":"boolean"}},"required":["step","visible"]},"taskStyle":{"type":"string","enum":["classic","friendly","colorful"]}},"required":["output","size","orientation","margins","duplex","lineWeight","solutionColor","placeValueColors","locale","handDrawn","grid"]},"styles":{"type":"object","properties":{"defaultFont":{"type":"object","properties":{"family":{"type":"string","enum":["playwrite-de-va","playwrite-de-la","playwrite-de-sas","playwrite-de-grund","playwrite-at","grundschrift","gruschudru-basic","fibel-nord","andika","avela-buch","atkinson","abeezee","opendyslexic"]},"weight":{"anyOf":[{"type":"number","const":400},{"type":"number","const":700}]},"italic":{"type":"boolean"}},"required":["family"]},"defaultFontSize":{"type":"number","exclusiveMinimum":0},"textColor":{"type":"string"}},"required":["defaultFont","defaultFontSize","textColor"]},"frames":{"type":"object","propertyNames":{"type":"string","minLength":1},"additionalProperties":{"type":"object","properties":{"id":{"type":"string","minLength":1},"name":{"type":"string","minLength":1},"header":{"type":"array","items":{"type":"object","properties":{"blocks":{"type":"array","items":{"oneOf":[{"type":"object","properties":{"kind":{"type":"string","const":"name"},"label":{"type":"string"}},"required":["kind","label"]},{"type":"object","properties":{"kind":{"type":"string","const":"date"},"label":{"type":"string"}},"required":["kind","label"]},{"type":"object","properties":{"kind":{"type":"string","const":"class"},"label":{"type":"string"}},"required":["kind","label"]},{"type":"object","properties":{"kind":{"type":"string","const":"pageNumber"},"format":{"type":"string","enum":["n","n/m"]}},"required":["kind","format"]},{"type":"object","properties":{"kind":{"type":"string","const":"title"}},"required":["kind"]},{"type":"object","properties":{"kind":{"type":"string","const":"text"},"content":{"type":"object","properties":{"type":{"type":"string","const":"doc"},"content":{"type":"array","items":{"$ref":"#/$defs/__schema0"}}},"required":["type","content"]}},"required":["kind","content"]},{"type":"object","properties":{"kind":{"type":"string","const":"image"},"assetId":{"type":"string","minLength":1}},"required":["kind","assetId"]},{"type":"object","properties":{"kind":{"type":"string","const":"selfAssessment"},"style":{"type":"string","enum":["smileys","stars","traffic"]},"levels":{"type":"integer","minimum":2,"maximum":5}},"required":["kind","style"]}]}}},"required":["blocks"]}},"footer":{"type":"array","items":{"type":"object","properties":{"blocks":{"type":"array","items":{"oneOf":[{"type":"object","properties":{"kind":{"type":"string","const":"name"},"label":{"type":"string"}},"required":["kind","label"]},{"type":"object","properties":{"kind":{"type":"string","const":"date"},"label":{"type":"string"}},"required":["kind","label"]},{"type":"object","properties":{"kind":{"type":"string","const":"class"},"label":{"type":"string"}},"required":["kind","label"]},{"type":"object","properties":{"kind":{"type":"string","const":"pageNumber"},"format":{"type":"string","enum":["n","n/m"]}},"required":["kind","format"]},{"type":"object","properties":{"kind":{"type":"string","const":"title"}},"required":["kind"]},{"type":"object","properties":{"kind":{"type":"string","const":"text"},"content":{"type":"object","properties":{"type":{"type":"string","const":"doc"},"content":{"type":"array","items":{"$ref":"#/$defs/__schema0"}}},"required":["type","content"]}},"required":["kind","content"]},{"type":"object","properties":{"kind":{"type":"string","const":"image"},"assetId":{"type":"string","minLength":1}},"required":["kind","assetId"]},{"type":"object","properties":{"kind":{"type":"string","const":"selfAssessment"},"style":{"type":"string","enum":["smileys","stars","traffic"]},"levels":{"type":"integer","minimum":2,"maximum":5}},"required":["kind","style"]}]}}},"required":["blocks"]}},"taskBlocks":{"type":"integer","minimum":1,"maximum":9007199254740991},"pointsColumn":{"type":"object","properties":{"enabled":{"type":"boolean"},"sumInFooter":{"type":"boolean"}},"required":["enabled","sumInFooter"]},"lines":{"default":[],"type":"array","items":{"type":"object","properties":{"id":{"type":"string","minLength":1},"visible":{"type":"boolean"},"weight":{"type":"number","exclusiveMinimum":0},"color":{"type":"string"}},"required":["id","visible","weight","color"]}},"font":{"type":"object","properties":{"family":{"type":"string","enum":["playwrite-de-va","playwrite-de-la","playwrite-de-sas","playwrite-de-grund","playwrite-at","grundschrift","gruschudru-basic","fibel-nord","andika","avela-buch","atkinson","abeezee","opendyslexic"]},"weight":{"anyOf":[{"type":"number","const":400},{"type":"number","const":700}]},"italic":{"type":"boolean"}},"required":["family"]},"fontSize":{"type":"number","exclusiveMinimum":0},"stripes":{"type":"object","properties":{"header":{"type":"boolean"},"footer":{"type":"boolean"}},"required":["header","footer"]}},"required":["id","name","taskBlocks","pointsColumn","font","fontSize"]}},"assets":{"default":{},"type":"object","propertyNames":{"type":"string","minLength":1},"additionalProperties":{"type":"object","properties":{"id":{"type":"string","minLength":1},"kind":{"type":"string","enum":["image","sound","font"]},"mime":{"type":"string","minLength":3},"hash":{"type":"string","pattern":"^[0-9a-f]{64}$"},"variants":{"type":"object","properties":{"color":{"type":"string","minLength":1},"bw":{"type":"string","minLength":1},"outline":{"type":"string","minLength":1}}},"meta":{"type":"object","properties":{"name":{"type":"string"},"tags":{"default":[],"type":"array","items":{"type":"string"}},"widthPx":{"type":"integer","exclusiveMinimum":0,"maximum":9007199254740991},"heightPx":{"type":"integer","exclusiveMinimum":0,"maximum":9007199254740991},"durationMs":{"type":"integer","exclusiveMinimum":0,"maximum":9007199254740991}},"required":["name"]},"license":{"type":"object","properties":{"spdx":{"type":"string","minLength":1},"author":{"type":"string"},"sourceUrl":{"type":"string"},"attributionRequired":{"type":"boolean"},"attributionText":{"type":"string"}},"required":["spdx","attributionRequired"]}},"required":["id","kind","mime","hash","meta","license"]}},"pages":{"minItems":1,"type":"array","items":{"type":"object","properties":{"id":{"type":"string","minLength":1},"frameId":{"type":"string","minLength":1},"items":{"type":"array","items":{"oneOf":[{"type":"object","properties":{"id":{"type":"string","minLength":1},"x":{"type":"number"},"y":{"type":"number"},"width":{"type":"number"},"height":{"type":"number"},"rotation":{"type":"number"},"locked":{"type":"boolean"},"groupId":{"type":"string","minLength":1},"anchors":{"type":"array","items":{"type":"object","properties":{"guideId":{"type":"string","minLength":1}},"required":["guideId"]}},"hidden":{"type":"object","properties":{"paper":{"type":"boolean"},"board":{"type":"boolean"}}},"board":{"type":"object","properties":{"movable":{"type":"boolean"},"visibleAtStart":{"type":"boolean"},"toggleOnTap":{"type":"boolean"},"variants":{"type":"object","properties":{"show":{"type":"boolean"},"count":{"type":"integer","minimum":1,"maximum":9007199254740991}},"required":["show","count"]}},"required":["movable","visibleAtStart","toggleOnTap"]},"levels":{"maxItems":3,"type":"array","items":{"type":"string","enum":["basic","standard","advanced"]}},"contentScale":{"type":"number","minimum":0.25,"maximum":4},"type":{"type":"string","const":"text"},"content":{"type":"object","properties":{"type":{"type":"string","const":"doc"},"content":{"type":"array","items":{"$ref":"#/$defs/__schema0"}}},"required":["type","content"]},"effects":{"default":[],"type":"array","items":{"oneOf":[{"type":"object","properties":{"type":{"type":"string","const":"syllableColors"},"palette":{"minItems":1,"type":"array","items":{"type":"string"}},"scope":{"type":"object","properties":{"from":{"type":"integer","minimum":-9007199254740991,"maximum":9007199254740991},"to":{"type":"integer","minimum":-9007199254740991,"maximum":9007199254740991}},"required":["from","to"]}},"required":["type","palette"]},{"type":"object","properties":{"type":{"type":"string","const":"syllableArcs"}},"required":["type"]},{"type":"object","properties":{"type":{"type":"string","const":"vowelDots"}},"required":["type"]},{"type":"object","properties":{"type":{"type":"string","const":"highlightChars"},"rules":{"type":"array","items":{"type":"object","properties":{"match":{"anyOf":[{"type":"string","enum":["vowels","umlauts","consonants","first","last"]},{"type":"object","properties":{"chars":{"type":"string"},"caseSensitive":{"type":"boolean"}},"required":["chars","caseSensitive"]}]},"position":{"type":"string","enum":["any","start","end"]},"color":{"type":"string"}},"required":["match","position","color"]}}},"required":["type","rules"]},{"type":"object","properties":{"type":{"type":"string","const":"cloze"},"mode":{"type":"string","enum":["word","wordStart","wordInner","wordEnd","letter","letterGroup","punctuation"]},"placement":{"type":"string","enum":["random","manual"]},"count":{"type":"integer","minimum":0,"maximum":9007199254740991},"minWordLength":{"type":"integer","minimum":0,"maximum":9007199254740991},"gapStyle":{"type":"string","enum":["line","box","dots"]},"appendSolutions":{"type":"object","properties":{"order":{"type":"string","enum":["original","alpha","random"]},"separator":{"type":"string"}},"required":["order","separator"]},"reseed":{"default":0,"type":"integer","minimum":0,"maximum":9007199254740991}},"required":["type","mode","placement","minWordLength","gapStyle"]},{"type":"object","properties":{"type":{"type":"string","const":"shuffle"},"mode":{"type":"string","enum":["letters","inner","words"]},"writeLine":{"type":"boolean"},"reseed":{"default":0,"type":"integer","minimum":0,"maximum":9007199254740991}},"required":["type","mode","writeLine"]},{"type":"object","properties":{"type":{"type":"string","const":"reverse"},"mode":{"type":"string","enum":["all","letters","words"]},"writeLine":{"type":"boolean"}},"required":["type","mode","writeLine"]},{"type":"object","properties":{"type":{"type":"string","const":"wordSnake"},"case":{"type":"string","enum":["keep","upper","lower"]},"stripPunctuation":{"type":"boolean"}},"required":["type","case","stripPunctuation"]},{"type":"object","properties":{"type":{"type":"string","const":"shuffleSentences"},"reseed":{"default":0,"type":"integer","minimum":0,"maximum":9007199254740991}},"required":["type"]},{"type":"object","properties":{"type":{"type":"string","const":"case"},"to":{"type":"string","enum":["upper","lower"]}},"required":["type","to"]},{"type":"object","properties":{"type":{"type":"string","const":"mirror"}},"required":["type"]},{"type":"object","properties":{"type":{"type":"string","const":"eraser"},"strength":{"type":"number","minimum":0,"maximum":1}},"required":["type","strength"]},{"type":"object","properties":{"type":{"type":"string","const":"strokesOnly"}},"required":["type"]}]}},"border":{"type":"object","properties":{"kind":{"type":"string","enum":["none","line","box","roundBox","dashed"]},"weight":{"type":"number","exclusiveMinimum":0},"color":{"type":"string"},"radius":{"type":"number"}},"required":["kind"]},"lineNumbers":{"type":"boolean"},"flowTo":{"type":"string","minLength":1},"font":{"type":"object","properties":{"family":{"type":"string","enum":["playwrite-de-va","playwrite-de-la","playwrite-de-sas","playwrite-de-grund","playwrite-at","grundschrift","gruschudru-basic","fibel-nord","andika","avela-buch","atkinson","abeezee","opendyslexic"]},"weight":{"anyOf":[{"type":"number","const":400},{"type":"number","const":700}]},"italic":{"type":"boolean"}},"required":["family"]},"fontSize":{"type":"number","exclusiveMinimum":0},"align":{"type":"string","enum":["left","center","right","justify"]},"valign":{"type":"string","enum":["top","middle","bottom"]},"lineHeightPercent":{"type":"number","minimum":80,"maximum":600},"padding":{"type":"number"},"autoHeight":{"type":"boolean"},"pendingLineatureFit":{"type":"boolean","const":true}},"required":["id","x","y","width","height","rotation","locked","type","content"]},{"type":"object","properties":{"id":{"type":"string","minLength":1},"x":{"type":"number"},"y":{"type":"number"},"width":{"type":"number"},"height":{"type":"number"},"rotation":{"type":"number"},"locked":{"type":"boolean"},"groupId":{"type":"string","minLength":1},"anchors":{"type":"array","items":{"type":"object","properties":{"guideId":{"type":"string","minLength":1}},"required":["guideId"]}},"hidden":{"type":"object","properties":{"paper":{"type":"boolean"},"board":{"type":"boolean"}}},"board":{"type":"object","properties":{"movable":{"type":"boolean"},"visibleAtStart":{"type":"boolean"},"toggleOnTap":{"type":"boolean"},"variants":{"type":"object","properties":{"show":{"type":"boolean"},"count":{"type":"integer","minimum":1,"maximum":9007199254740991}},"required":["show","count"]}},"required":["movable","visibleAtStart","toggleOnTap"]},"levels":{"maxItems":3,"type":"array","items":{"type":"string","enum":["basic","standard","advanced"]}},"contentScale":{"type":"number","minimum":0.25,"maximum":4},"type":{"type":"string","const":"bubble"},"content":{"type":"object","properties":{"type":{"type":"string","const":"doc"},"content":{"type":"array","items":{"$ref":"#/$defs/__schema0"}}},"required":["type","content"]},"effects":{"default":[],"type":"array","items":{"oneOf":[{"type":"object","properties":{"type":{"type":"string","const":"syllableColors"},"palette":{"minItems":1,"type":"array","items":{"type":"string"}},"scope":{"type":"object","properties":{"from":{"type":"integer","minimum":-9007199254740991,"maximum":9007199254740991},"to":{"type":"integer","minimum":-9007199254740991,"maximum":9007199254740991}},"required":["from","to"]}},"required":["type","palette"]},{"type":"object","properties":{"type":{"type":"string","const":"syllableArcs"}},"required":["type"]},{"type":"object","properties":{"type":{"type":"string","const":"vowelDots"}},"required":["type"]},{"type":"object","properties":{"type":{"type":"string","const":"highlightChars"},"rules":{"type":"array","items":{"type":"object","properties":{"match":{"anyOf":[{"type":"string","enum":["vowels","umlauts","consonants","first","last"]},{"type":"object","properties":{"chars":{"type":"string"},"caseSensitive":{"type":"boolean"}},"required":["chars","caseSensitive"]}]},"position":{"type":"string","enum":["any","start","end"]},"color":{"type":"string"}},"required":["match","position","color"]}}},"required":["type","rules"]},{"type":"object","properties":{"type":{"type":"string","const":"cloze"},"mode":{"type":"string","enum":["word","wordStart","wordInner","wordEnd","letter","letterGroup","punctuation"]},"placement":{"type":"string","enum":["random","manual"]},"count":{"type":"integer","minimum":0,"maximum":9007199254740991},"minWordLength":{"type":"integer","minimum":0,"maximum":9007199254740991},"gapStyle":{"type":"string","enum":["line","box","dots"]},"appendSolutions":{"type":"object","properties":{"order":{"type":"string","enum":["original","alpha","random"]},"separator":{"type":"string"}},"required":["order","separator"]},"reseed":{"default":0,"type":"integer","minimum":0,"maximum":9007199254740991}},"required":["type","mode","placement","minWordLength","gapStyle"]},{"type":"object","properties":{"type":{"type":"string","const":"shuffle"},"mode":{"type":"string","enum":["letters","inner","words"]},"writeLine":{"type":"boolean"},"reseed":{"default":0,"type":"integer","minimum":0,"maximum":9007199254740991}},"required":["type","mode","writeLine"]},{"type":"object","properties":{"type":{"type":"string","const":"reverse"},"mode":{"type":"string","enum":["all","letters","words"]},"writeLine":{"type":"boolean"}},"required":["type","mode","writeLine"]},{"type":"object","properties":{"type":{"type":"string","const":"wordSnake"},"case":{"type":"string","enum":["keep","upper","lower"]},"stripPunctuation":{"type":"boolean"}},"required":["type","case","stripPunctuation"]},{"type":"object","properties":{"type":{"type":"string","const":"shuffleSentences"},"reseed":{"default":0,"type":"integer","minimum":0,"maximum":9007199254740991}},"required":["type"]},{"type":"object","properties":{"type":{"type":"string","const":"case"},"to":{"type":"string","enum":["upper","lower"]}},"required":["type","to"]},{"type":"object","properties":{"type":{"type":"string","const":"mirror"}},"required":["type"]},{"type":"object","properties":{"type":{"type":"string","const":"eraser"},"strength":{"type":"number","minimum":0,"maximum":1}},"required":["type","strength"]},{"type":"object","properties":{"type":{"type":"string","const":"strokesOnly"}},"required":["type"]}]}},"border":{"type":"object","properties":{"kind":{"type":"string","enum":["none","line","box","roundBox","dashed"]},"weight":{"type":"number","exclusiveMinimum":0},"color":{"type":"string"},"radius":{"type":"number"}},"required":["kind"]},"lineNumbers":{"type":"boolean"},"flowTo":{"type":"string","minLength":1},"font":{"type":"object","properties":{"family":{"type":"string","enum":["playwrite-de-va","playwrite-de-la","playwrite-de-sas","playwrite-de-grund","playwrite-at","grundschrift","gruschudru-basic","fibel-nord","andika","avela-buch","atkinson","abeezee","opendyslexic"]},"weight":{"anyOf":[{"type":"number","const":400},{"type":"number","const":700}]},"italic":{"type":"boolean"}},"required":["family"]},"fontSize":{"type":"number","exclusiveMinimum":0},"align":{"type":"string","enum":["left","center","right","justify"]},"valign":{"type":"string","enum":["top","middle","bottom"]},"lineHeightPercent":{"type":"number","minimum":80,"maximum":600},"padding":{"type":"number"},"autoHeight":{"type":"boolean"},"shape":{"type":"string","enum":["speech","thought"]},"tail":{"type":"object","properties":{"x":{"type":"number"},"y":{"type":"number"}},"required":["x","y"]},"fillBackground":{"type":"boolean"}},"required":["id","x","y","width","height","rotation","locked","type","content","shape","tail","fillBackground"]},{"type":"object","properties":{"id":{"type":"string","minLength":1},"x":{"type":"number"},"y":{"type":"number"},"width":{"type":"number"},"height":{"type":"number"},"rotation":{"type":"number"},"locked":{"type":"boolean"},"groupId":{"type":"string","minLength":1},"anchors":{"type":"array","items":{"type":"object","properties":{"guideId":{"type":"string","minLength":1}},"required":["guideId"]}},"hidden":{"type":"object","properties":{"paper":{"type":"boolean"},"board":{"type":"boolean"}}},"board":{"type":"object","properties":{"movable":{"type":"boolean"},"visibleAtStart":{"type":"boolean"},"toggleOnTap":{"type":"boolean"},"variants":{"type":"object","properties":{"show":{"type":"boolean"},"count":{"type":"integer","minimum":1,"maximum":9007199254740991}},"required":["show","count"]}},"required":["movable","visibleAtStart","toggleOnTap"]},"levels":{"maxItems":3,"type":"array","items":{"type":"string","enum":["basic","standard","advanced"]}},"contentScale":{"type":"number","minimum":0.25,"maximum":4},"type":{"type":"string","const":"linedText"},"grade":{"anyOf":[{"type":"number","const":1},{"type":"number","const":2},{"type":"number","const":3},{"type":"number","const":4}]},"lineHeightPercent":{"type":"number","minimum":40,"maximum":300},"ratio":{"type":"string","enum":["auto","1:1:1","1:2:1"]},"rowFill":{"type":"string"},"gapFill":{"type":"string"},"highlightMainRow":{"type":"boolean"},"writingHouse":{"type":"string","enum":["left","right","both"]},"writingHouseStyle":{"type":"string","enum":["color","mono"]},"rowGap":{"type":"number","minimum":0,"maximum":30},"backdrop":{"type":"string"},"swing":{"type":"string","enum":["garland","arcade","wave","zigzag","loop","castle"]},"swingMode":{"type":"string","enum":["trace","continue"]}},"required":["id","x","y","width","height","rotation","locked","type","grade","lineHeightPercent","ratio","highlightMainRow"]},{"type":"object","properties":{"id":{"type":"string","minLength":1},"x":{"type":"number"},"y":{"type":"number"},"width":{"type":"number"},"height":{"type":"number"},"rotation":{"type":"number"},"locked":{"type":"boolean"},"groupId":{"type":"string","minLength":1},"anchors":{"type":"array","items":{"type":"object","properties":{"guideId":{"type":"string","minLength":1}},"required":["guideId"]}},"hidden":{"type":"object","properties":{"paper":{"type":"boolean"},"board":{"type":"boolean"}}},"board":{"type":"object","properties":{"movable":{"type":"boolean"},"visibleAtStart":{"type":"boolean"},"toggleOnTap":{"type":"boolean"},"variants":{"type":"object","properties":{"show":{"type":"boolean"},"count":{"type":"integer","minimum":1,"maximum":9007199254740991}},"required":["show","count"]}},"required":["movable","visibleAtStart","toggleOnTap"]},"levels":{"maxItems":3,"type":"array","items":{"type":"string","enum":["basic","standard","advanced"]}},"contentScale":{"type":"number","minimum":0.25,"maximum":4},"type":{"type":"string","const":"table"},"rows":{"minItems":1,"type":"array","items":{"type":"number"}},"cols":{"minItems":1,"type":"array","items":{"type":"number"}},"cells":{"type":"array","items":{"type":"array","items":{"type":"object","properties":{"content":{"type":"object","properties":{"type":{"type":"string","const":"doc"},"content":{"type":"array","items":{"$ref":"#/$defs/__schema0"}}},"required":["type","content"]},"fill":{"type":"string"},"borders":{"type":"object","properties":{"top":{"type":"object","properties":{"kind":{"type":"string","enum":["none","line","box","roundBox","dashed"]},"weight":{"type":"number","exclusiveMinimum":0},"color":{"type":"string"},"radius":{"type":"number"}},"required":["kind"]},"right":{"type":"object","properties":{"kind":{"type":"string","enum":["none","line","box","roundBox","dashed"]},"weight":{"type":"number","exclusiveMinimum":0},"color":{"type":"string"},"radius":{"type":"number"}},"required":["kind"]},"bottom":{"type":"object","properties":{"kind":{"type":"string","enum":["none","line","box","roundBox","dashed"]},"weight":{"type":"number","exclusiveMinimum":0},"color":{"type":"string"},"radius":{"type":"number"}},"required":["kind"]},"left":{"type":"object","properties":{"kind":{"type":"string","enum":["none","line","box","roundBox","dashed"]},"weight":{"type":"number","exclusiveMinimum":0},"color":{"type":"string"},"radius":{"type":"number"}},"required":["kind"]}}},"span":{"type":"object","properties":{"rows":{"type":"integer","minimum":1,"maximum":9007199254740991},"cols":{"type":"integer","minimum":1,"maximum":9007199254740991}},"required":["rows","cols"]}},"required":["content","borders"]}}},"padding":{"type":"number"},"border":{"type":"object","properties":{"kind":{"type":"string","enum":["none","line","box","roundBox","dashed"]},"weight":{"type":"number","exclusiveMinimum":0},"color":{"type":"string"},"radius":{"type":"number"}},"required":["kind"]},"font":{"type":"object","properties":{"family":{"type":"string","enum":["playwrite-de-va","playwrite-de-la","playwrite-de-sas","playwrite-de-grund","playwrite-at","grundschrift","gruschudru-basic","fibel-nord","andika","avela-buch","atkinson","abeezee","opendyslexic"]},"weight":{"anyOf":[{"type":"number","const":400},{"type":"number","const":700}]},"italic":{"type":"boolean"}},"required":["family"]},"fontSize":{"type":"number","exclusiveMinimum":0}},"required":["id","x","y","width","height","rotation","locked","type","rows","cols","cells","padding"]},{"type":"object","properties":{"id":{"type":"string","minLength":1},"x":{"type":"number"},"y":{"type":"number"},"width":{"type":"number"},"height":{"type":"number"},"rotation":{"type":"number"},"locked":{"type":"boolean"},"groupId":{"type":"string","minLength":1},"anchors":{"type":"array","items":{"type":"object","properties":{"guideId":{"type":"string","minLength":1}},"required":["guideId"]}},"hidden":{"type":"object","properties":{"paper":{"type":"boolean"},"board":{"type":"boolean"}}},"board":{"type":"object","properties":{"movable":{"type":"boolean"},"visibleAtStart":{"type":"boolean"},"toggleOnTap":{"type":"boolean"},"variants":{"type":"object","properties":{"show":{"type":"boolean"},"count":{"type":"integer","minimum":1,"maximum":9007199254740991}},"required":["show","count"]}},"required":["movable","visibleAtStart","toggleOnTap"]},"levels":{"maxItems":3,"type":"array","items":{"type":"string","enum":["basic","standard","advanced"]}},"contentScale":{"type":"number","minimum":0.25,"maximum":4},"type":{"type":"string","const":"numbering"},"auto":{"type":"boolean"},"value":{"type":"string"},"format":{"type":"string","enum":["n.","n)","(n)","n"]},"start":{"type":"integer","minimum":-9007199254740991,"maximum":9007199254740991},"font":{"type":"object","properties":{"family":{"type":"string","enum":["playwrite-de-va","playwrite-de-la","playwrite-de-sas","playwrite-de-grund","playwrite-at","grundschrift","gruschudru-basic","fibel-nord","andika","avela-buch","atkinson","abeezee","opendyslexic"]},"weight":{"anyOf":[{"type":"number","const":400},{"type":"number","const":700}]},"italic":{"type":"boolean"}},"required":["family"]},"fontSize":{"type":"number","exclusiveMinimum":0},"color":{"type":"string"}},"required":["id","x","y","width","height","rotation","locked","type","auto"]},{"type":"object","properties":{"id":{"type":"string","minLength":1},"x":{"type":"number"},"y":{"type":"number"},"width":{"type":"number"},"height":{"type":"number"},"rotation":{"type":"number"},"locked":{"type":"boolean"},"groupId":{"type":"string","minLength":1},"anchors":{"type":"array","items":{"type":"object","properties":{"guideId":{"type":"string","minLength":1}},"required":["guideId"]}},"hidden":{"type":"object","properties":{"paper":{"type":"boolean"},"board":{"type":"boolean"}}},"board":{"type":"object","properties":{"movable":{"type":"boolean"},"visibleAtStart":{"type":"boolean"},"toggleOnTap":{"type":"boolean"},"variants":{"type":"object","properties":{"show":{"type":"boolean"},"count":{"type":"integer","minimum":1,"maximum":9007199254740991}},"required":["show","count"]}},"required":["movable","visibleAtStart","toggleOnTap"]},"levels":{"maxItems":3,"type":"array","items":{"type":"string","enum":["basic","standard","advanced"]}},"contentScale":{"type":"number","minimum":0.25,"maximum":4},"type":{"type":"string","const":"image"},"assetId":{"type":"string","minLength":1},"crop":{"type":"object","properties":{"top":{"type":"number","minimum":0,"maximum":1},"right":{"type":"number","minimum":0,"maximum":1},"bottom":{"type":"number","minimum":0,"maximum":1},"left":{"type":"number","minimum":0,"maximum":1}},"required":["top","right","bottom","left"]},"flip":{"type":"object","properties":{"horizontal":{"type":"boolean"},"vertical":{"type":"boolean"}},"required":["horizontal","vertical"]},"recolor":{"type":"string"},"whiteToTransparent":{"type":"boolean"},"opacity":{"type":"number","minimum":0,"maximum":1},"style":{"type":"string","enum":["color","bw","outline"]},"border":{"type":"object","properties":{"kind":{"type":"string","enum":["none","line","box","roundBox","dashed"]},"weight":{"type":"number","exclusiveMinimum":0},"color":{"type":"string"},"radius":{"type":"number"}},"required":["kind"]},"edit":{"type":"object","properties":{"sourceAssetId":{"type":"string","minLength":1},"steps":{"maxItems":200,"type":"array","items":{"oneOf":[{"type":"object","properties":{"type":{"type":"string","const":"rotate"},"dir":{"anyOf":[{"type":"number","const":1},{"type":"number","const":-1}]}},"required":["type","dir"]},{"type":"object","properties":{"type":{"type":"string","const":"flip"}},"required":["type"]},{"type":"object","properties":{"type":{"type":"string","const":"crop"},"x":{"type":"number","minimum":0,"maximum":1},"y":{"type":"number","minimum":0,"maximum":1},"w":{"type":"number","minimum":0,"maximum":1},"h":{"type":"number","minimum":0,"maximum":1}},"required":["type","x","y","w","h"]},{"type":"object","properties":{"type":{"type":"string","const":"bar"},"x":{"type":"number","minimum":0,"maximum":1},"y":{"type":"number","minimum":0,"maximum":1},"w":{"type":"number","minimum":0,"maximum":1},"h":{"type":"number","minimum":0,"maximum":1}},"required":["type","x","y","w","h"]},{"type":"object","properties":{"type":{"type":"string","const":"pixel"},"r":{"type":"number","exclusiveMinimum":0,"maximum":0.5},"pts":{"minItems":1,"maxItems":4000,"type":"array","items":{"type":"array","prefixItems":[{"type":"number"},{"type":"number"}],"items":false,"minItems":2,"maxItems":2}}},"required":["type","r","pts"]}]}},"effects":{"type":"object","propertyNames":{"type":"string","enum":["bright","contrast","vivid","pale","scan","gray","sepia","warm","cold","invert"]},"additionalProperties":{"type":"number","minimum":0,"maximum":100}}},"required":["sourceAssetId","steps","effects"]}},"required":["id","x","y","width","height","rotation","locked","type","assetId","crop","flip","whiteToTransparent","opacity","style"]},{"type":"object","properties":{"id":{"type":"string","minLength":1},"x":{"type":"number"},"y":{"type":"number"},"width":{"type":"number"},"height":{"type":"number"},"rotation":{"type":"number"},"locked":{"type":"boolean"},"groupId":{"type":"string","minLength":1},"anchors":{"type":"array","items":{"type":"object","properties":{"guideId":{"type":"string","minLength":1}},"required":["guideId"]}},"hidden":{"type":"object","properties":{"paper":{"type":"boolean"},"board":{"type":"boolean"}}},"board":{"type":"object","properties":{"movable":{"type":"boolean"},"visibleAtStart":{"type":"boolean"},"toggleOnTap":{"type":"boolean"},"variants":{"type":"object","properties":{"show":{"type":"boolean"},"count":{"type":"integer","minimum":1,"maximum":9007199254740991}},"required":["show","count"]}},"required":["movable","visibleAtStart","toggleOnTap"]},"levels":{"maxItems":3,"type":"array","items":{"type":"string","enum":["basic","standard","advanced"]}},"contentScale":{"type":"number","minimum":0.25,"maximum":4},"type":{"type":"string","const":"shape"},"kind":{"type":"string","enum":["line","arrow","arc","rect","roundRect","diamond","ellipse","polygon","star","pyramid","fractionCircle"]},"stroke":{"type":"object","properties":{"color":{"type":"string"},"weight":{"type":"number","exclusiveMinimum":0},"dash":{"type":"string","enum":["solid","dashed","dotted"]},"startCap":{"type":"string","enum":["none","arrow","dot"]},"endCap":{"type":"string","enum":["none","arrow","dot"]}},"required":["color","weight"]},"fill":{"oneOf":[{"type":"object","properties":{"kind":{"type":"string","const":"none"}},"required":["kind"]},{"type":"object","properties":{"kind":{"type":"string","const":"solid"},"color":{"type":"string"}},"required":["kind","color"]},{"type":"object","properties":{"kind":{"type":"string","const":"pattern"},"pattern":{"type":"string","enum":["hatch","cross","dots"]},"color":{"type":"string"}},"required":["kind","pattern","color"]},{"type":"object","properties":{"kind":{"type":"string","const":"grid"},"step":{"type":"number"},"color":{"type":"string"}},"required":["kind","step","color"]}]},"params":{"default":{},"type":"object","propertyNames":{"type":"string"},"additionalProperties":{"type":["number","string","boolean"]}}},"required":["id","x","y","width","height","rotation","locked","type","kind","stroke","fill"]},{"type":"object","properties":{"id":{"type":"string","minLength":1},"x":{"type":"number"},"y":{"type":"number"},"width":{"type":"number"},"height":{"type":"number"},"rotation":{"type":"number"},"locked":{"type":"boolean"},"groupId":{"type":"string","minLength":1},"anchors":{"type":"array","items":{"type":"object","properties":{"guideId":{"type":"string","minLength":1}},"required":["guideId"]}},"hidden":{"type":"object","properties":{"paper":{"type":"boolean"},"board":{"type":"boolean"}}},"board":{"type":"object","properties":{"movable":{"type":"boolean"},"visibleAtStart":{"type":"boolean"},"toggleOnTap":{"type":"boolean"},"variants":{"type":"object","properties":{"show":{"type":"boolean"},"count":{"type":"integer","minimum":1,"maximum":9007199254740991}},"required":["show","count"]}},"required":["movable","visibleAtStart","toggleOnTap"]},"levels":{"maxItems":3,"type":"array","items":{"type":"string","enum":["basic","standard","advanced"]}},"contentScale":{"type":"number","minimum":0.25,"maximum":4},"type":{"type":"string","const":"qr"},"content":{"type":"string","minLength":1},"border":{"type":"object","properties":{"kind":{"type":"string","enum":["none","line","box","roundBox","dashed"]},"weight":{"type":"number","exclusiveMinimum":0},"color":{"type":"string"},"radius":{"type":"number"}},"required":["kind"]}},"required":["id","x","y","width","height","rotation","locked","type","content"]},{"type":"object","properties":{"id":{"type":"string","minLength":1},"x":{"type":"number"},"y":{"type":"number"},"width":{"type":"number"},"height":{"type":"number"},"rotation":{"type":"number"},"locked":{"type":"boolean"},"groupId":{"type":"string","minLength":1},"anchors":{"type":"array","items":{"type":"object","properties":{"guideId":{"type":"string","minLength":1}},"required":["guideId"]}},"hidden":{"type":"object","properties":{"paper":{"type":"boolean"},"board":{"type":"boolean"}}},"board":{"type":"object","properties":{"movable":{"type":"boolean"},"visibleAtStart":{"type":"boolean"},"toggleOnTap":{"type":"boolean"},"variants":{"type":"object","properties":{"show":{"type":"boolean"},"count":{"type":"integer","minimum":1,"maximum":9007199254740991}},"required":["show","count"]}},"required":["movable","visibleAtStart","toggleOnTap"]},"levels":{"maxItems":3,"type":"array","items":{"type":"string","enum":["basic","standard","advanced"]}},"contentScale":{"type":"number","minimum":0.25,"maximum":4},"type":{"type":"string","const":"chart"},"kind":{"type":"string","enum":["bar","column","pie"]},"points":{"type":"array","items":{"type":"object","properties":{"value":{"type":"number"},"label":{"type":"string"},"color":{"type":"string"}},"required":["value","label"]}},"axes":{"type":"object","properties":{"showX":{"type":"boolean"},"showY":{"type":"boolean"},"step":{"type":"number","exclusiveMinimum":0},"maxValue":{"type":"number"},"xLabel":{"type":"string"},"yLabel":{"type":"string"}},"required":["showX","showY"]},"legend":{"default":false,"type":"boolean"},"font":{"type":"object","properties":{"family":{"type":"string","enum":["playwrite-de-va","playwrite-de-la","playwrite-de-sas","playwrite-de-grund","playwrite-at","grundschrift","gruschudru-basic","fibel-nord","andika","avela-buch","atkinson","abeezee","opendyslexic"]},"weight":{"anyOf":[{"type":"number","const":400},{"type":"number","const":700}]},"italic":{"type":"boolean"}},"required":["family"]},"fontSize":{"type":"number","exclusiveMinimum":0}},"required":["id","x","y","width","height","rotation","locked","type","kind","points"]},{"type":"object","properties":{"id":{"type":"string","minLength":1},"x":{"type":"number"},"y":{"type":"number"},"width":{"type":"number"},"height":{"type":"number"},"rotation":{"type":"number"},"locked":{"type":"boolean"},"groupId":{"type":"string","minLength":1},"anchors":{"type":"array","items":{"type":"object","properties":{"guideId":{"type":"string","minLength":1}},"required":["guideId"]}},"hidden":{"type":"object","properties":{"paper":{"type":"boolean"},"board":{"type":"boolean"}}},"board":{"type":"object","properties":{"movable":{"type":"boolean"},"visibleAtStart":{"type":"boolean"},"toggleOnTap":{"type":"boolean"},"variants":{"type":"object","properties":{"show":{"type":"boolean"},"count":{"type":"integer","minimum":1,"maximum":9007199254740991}},"required":["show","count"]}},"required":["movable","visibleAtStart","toggleOnTap"]},"levels":{"maxItems":3,"type":"array","items":{"type":"string","enum":["basic","standard","advanced"]}},"contentScale":{"type":"number","minimum":0.25,"maximum":4},"type":{"type":"string","const":"formula"},"source":{"type":"string"},"fontSize":{"type":"number","exclusiveMinimum":0}},"required":["id","x","y","width","height","rotation","locked","type","source","fontSize"]},{"type":"object","properties":{"id":{"type":"string","minLength":1},"x":{"type":"number"},"y":{"type":"number"},"width":{"type":"number"},"height":{"type":"number"},"rotation":{"type":"number"},"locked":{"type":"boolean"},"groupId":{"type":"string","minLength":1},"anchors":{"type":"array","items":{"type":"object","properties":{"guideId":{"type":"string","minLength":1}},"required":["guideId"]}},"hidden":{"type":"object","properties":{"paper":{"type":"boolean"},"board":{"type":"boolean"}}},"board":{"type":"object","properties":{"movable":{"type":"boolean"},"visibleAtStart":{"type":"boolean"},"toggleOnTap":{"type":"boolean"},"variants":{"type":"object","properties":{"show":{"type":"boolean"},"count":{"type":"integer","minimum":1,"maximum":9007199254740991}},"required":["show","count"]}},"required":["movable","visibleAtStart","toggleOnTap"]},"levels":{"maxItems":3,"type":"array","items":{"type":"string","enum":["basic","standard","advanced"]}},"contentScale":{"type":"number","minimum":0.25,"maximum":4},"type":{"type":"string","const":"grid"},"cellWidth":{"type":"number"},"cellHeight":{"type":"number"},"display":{"type":"string","enum":["squares","circles","octagons","dots","iso"]},"cells":{"default":[],"type":"array","items":{"type":"object","properties":{"row":{"type":"integer","minimum":0,"maximum":9007199254740991},"col":{"type":"integer","minimum":0,"maximum":9007199254740991},"state":{"type":"string","enum":["empty","filled","crossed"]},"color":{"type":"string"},"label":{"type":"string"}},"required":["row","col","state"]}},"stroke":{"type":"object","properties":{"color":{"type":"string"},"weight":{"type":"number","exclusiveMinimum":0},"dash":{"type":"string","enum":["solid","dashed","dotted"]},"startCap":{"type":"string","enum":["none","arrow","dot"]},"endCap":{"type":"string","enum":["none","arrow","dot"]}},"required":["color","weight"]},"cols":{"type":"integer","minimum":1,"maximum":9007199254740991},"rows":{"type":"integer","minimum":1,"maximum":9007199254740991},"thickBorder":{"type":"boolean"},"solutionRule":{"type":"string","enum":["none","single","double"]},"cellColor":{"type":"string"},"narrowColumns":{"type":"array","items":{"type":"integer","minimum":0,"maximum":9007199254740991}},"font":{"type":"object","properties":{"family":{"type":"string","enum":["playwrite-de-va","playwrite-de-la","playwrite-de-sas","playwrite-de-grund","playwrite-at","grundschrift","gruschudru-basic","fibel-nord","andika","avela-buch","atkinson","abeezee","opendyslexic"]},"weight":{"anyOf":[{"type":"number","const":400},{"type":"number","const":700}]},"italic":{"type":"boolean"}},"required":["family"]},"fontSize":{"type":"number","exclusiveMinimum":0}},"required":["id","x","y","width","height","rotation","locked","type","cellWidth","cellHeight","display"]},{"type":"object","properties":{"id":{"type":"string","minLength":1},"x":{"type":"number"},"y":{"type":"number"},"width":{"type":"number"},"height":{"type":"number"},"rotation":{"type":"number"},"locked":{"type":"boolean"},"groupId":{"type":"string","minLength":1},"anchors":{"type":"array","items":{"type":"object","properties":{"guideId":{"type":"string","minLength":1}},"required":["guideId"]}},"hidden":{"type":"object","properties":{"paper":{"type":"boolean"},"board":{"type":"boolean"}}},"board":{"type":"object","properties":{"movable":{"type":"boolean"},"visibleAtStart":{"type":"boolean"},"toggleOnTap":{"type":"boolean"},"variants":{"type":"object","properties":{"show":{"type":"boolean"},"count":{"type":"integer","minimum":1,"maximum":9007199254740991}},"required":["show","count"]}},"required":["movable","visibleAtStart","toggleOnTap"]},"levels":{"maxItems":3,"type":"array","items":{"type":"string","enum":["basic","standard","advanced"]}},"contentScale":{"type":"number","minimum":0.25,"maximum":4},"type":{"type":"string","const":"task"},"kind":{"type":"string","enum":["numberWall","numberHouse","numberTriangle","magicSquare","arrowChain","operatorWheel","calcWheel","decomposition","operations","comparison","arithmeticTable","multiplicationGrid","writtenMethod","partialWrittenMethod","numberLine","numberChain","tenFrame","twentyFrame","hundredFrame","hundredChart","clock","geoboard","wordProblem","placeValueTable","money","baseTenBlocks","trueFalse","multipleChoice","matching","crossword","syllablePuzzle","phonicsTable","calcLine","abacus","discoveryPacket","gridPattern","readColor","syllableCarpet","sentencePuzzle","gapWords","abcOrder","pictureWrite","wordPictureMatch"]},"mode":{"type":"string","enum":["generated","manual"]},"config":{"anyOf":[{"type":"object","properties":{"range":{"type":"object","properties":{"min":{"type":"integer","minimum":-9007199254740991,"maximum":9007199254740991},"max":{"type":"integer","minimum":-9007199254740991,"maximum":9007199254740991}},"required":["min","max"]},"taskType":{"type":"string","minLength":1},"allowZero":{"type":"boolean"},"patterns":{"type":"object","propertyNames":{"type":"string"},"additionalProperties":{"type":"string","pattern":"^[0-9x]+$"}},"levels":{"type":"integer","minimum":2,"maximum":6},"operation":{"type":"string","enum":["add","mul"]}},"required":["range","taskType","levels","operation"]},{"type":"object","properties":{"range":{"type":"object","properties":{"min":{"type":"integer","minimum":-9007199254740991,"maximum":9007199254740991},"max":{"type":"integer","minimum":-9007199254740991,"maximum":9007199254740991}},"required":["min","max"]},"taskType":{"type":"string","minLength":1},"allowZero":{"type":"boolean"},"patterns":{"type":"object","propertyNames":{"type":"string"},"additionalProperties":{"type":"string","pattern":"^[0-9x]+$"}},"floors":{"type":"integer","minimum":1,"maximum":12}},"required":["range","taskType","floors"]},{"type":"object","properties":{"range":{"type":"object","properties":{"min":{"type":"integer","minimum":-9007199254740991,"maximum":9007199254740991},"max":{"type":"integer","minimum":-9007199254740991,"maximum":9007199254740991}},"required":["min","max"]},"taskType":{"type":"string","minLength":1},"allowZero":{"type":"boolean"},"patterns":{"type":"object","propertyNames":{"type":"string"},"additionalProperties":{"type":"string","pattern":"^[0-9x]+$"}},"operations":{"minItems":1,"type":"array","items":{"type":"string","enum":["add","sub","mul","div"]}},"strategy":{"type":"string","enum":["none","analogy","inverse","swap","neighbour"]},"crossing":{"type":"object","properties":{"tens":{"type":"string","enum":["with","without","any"]},"hundreds":{"type":"string","enum":["with","without","any"]},"thousands":{"type":"string","enum":["with","without","any"]}}},"timesTables":{"type":"array","items":{"type":"integer","minimum":1,"maximum":20}},"remainder":{"type":"boolean"}},"required":["range","taskType","operations"]},{"type":"object","properties":{"range":{"type":"object","properties":{"min":{"type":"integer","minimum":-9007199254740991,"maximum":9007199254740991},"max":{"type":"integer","minimum":-9007199254740991,"maximum":9007199254740991}},"required":["min","max"]},"taskType":{"type":"string","minLength":1},"allowZero":{"type":"boolean"},"patterns":{"type":"object","propertyNames":{"type":"string"},"additionalProperties":{"type":"string","pattern":"^[0-9x]+$"}},"operation":{"type":"string","enum":["add","sub","mul","div"]},"operands":{"type":"integer","minimum":2,"maximum":5},"carry":{"type":"boolean"},"subtractionMethod":{"type":"string","enum":["complement","borrow","bavarian"]},"remainder":{"type":"boolean"}},"required":["range","taskType","operation","operands","carry"]},{"type":"object","properties":{"range":{"type":"object","properties":{"min":{"type":"integer","minimum":-9007199254740991,"maximum":9007199254740991},"max":{"type":"integer","minimum":-9007199254740991,"maximum":9007199254740991}},"required":["min","max"]},"taskType":{"type":"string","minLength":1},"allowZero":{"type":"boolean"},"patterns":{"type":"object","propertyNames":{"type":"string"},"additionalProperties":{"type":"string","pattern":"^[0-9x]+$"}},"given":{"type":"string","enum":["hands","text"]},"restrict":{"type":"string","enum":["full","half","quarter","5min","any"]},"twoTimes":{"type":"boolean"}},"required":["range","taskType","given","restrict","twoTimes"]},{"type":"object","properties":{"range":{"type":"object","properties":{"min":{"type":"integer","minimum":-9007199254740991,"maximum":9007199254740991},"max":{"type":"integer","minimum":-9007199254740991,"maximum":9007199254740991}},"required":["min","max"]},"taskType":{"type":"string","minLength":1},"allowZero":{"type":"boolean"},"patterns":{"type":"object","propertyNames":{"type":"string"},"additionalProperties":{"type":"string","pattern":"^[0-9x]+$"}},"operations":{"minItems":1,"type":"array","items":{"type":"string","enum":["add","sub"]}},"strategy":{"type":"string","enum":["stepwise","tensStop","compensate","complement"]},"arcs":{"type":"string","enum":["given","empty"]},"second":{"type":"string","enum":["units","tensUnits","hundredsTensUnits"]},"crossing":{"type":"object","properties":{"tens":{"type":"string","enum":["with","without","any"]},"hundreds":{"type":"string","enum":["with","without","any"]}}}},"required":["range","taskType"],"additionalProperties":{}},{"type":"object","properties":{"range":{"type":"object","properties":{"min":{"type":"integer","minimum":-9007199254740991,"maximum":9007199254740991},"max":{"type":"integer","minimum":-9007199254740991,"maximum":9007199254740991}},"required":["min","max"]},"taskType":{"type":"string","minLength":1},"allowZero":{"type":"boolean"},"patterns":{"type":"object","propertyNames":{"type":"string"},"additionalProperties":{"type":"string","pattern":"^[0-9x]+$"}}},"required":["range","taskType"],"additionalProperties":{}}]},"generator":{"type":"object","properties":{"version":{"type":"string","pattern":"^[a-zA-Z][a-zA-Z0-9]*@\\d+\\.\\d+\\.\\d+$"},"reseed":{"type":"integer","minimum":0,"maximum":9007199254740991}},"required":["version","reseed"]},"resolved":{"default":[],"type":"array","items":{"type":"object","properties":{"slot":{"type":"string","minLength":1},"value":{"type":["string","number","null"]},"role":{"type":"string","enum":["given","solution","blank"]},"style":{"type":"object","properties":{"fill":{"type":"string"},"border":{"type":"string","enum":["none","line","box"]}}},"distractors":{"type":"array","items":{"type":["string","number"]}}},"required":["slot","value","role"]}},"display":{"type":"object","properties":{"cellWidth":{"type":"number"},"cellHeight":{"type":"number"},"gap":{"type":"number"},"showOperators":{"type":"boolean"},"placeholder":{"type":"string","enum":["box","line","none"]}},"additionalProperties":{}},"font":{"type":"object","properties":{"family":{"type":"string","enum":["playwrite-de-va","playwrite-de-la","playwrite-de-sas","playwrite-de-grund","playwrite-at","grundschrift","gruschudru-basic","fibel-nord","andika","avela-buch","atkinson","abeezee","opendyslexic"]},"weight":{"anyOf":[{"type":"number","const":400},{"type":"number","const":700}]},"italic":{"type":"boolean"}},"required":["family"]},"fontSize":{"type":"number","exclusiveMinimum":0}},"required":["id","x","y","width","height","rotation","locked","type","kind","mode","config","generator"]},{"type":"object","properties":{"id":{"type":"string","minLength":1},"x":{"type":"number"},"y":{"type":"number"},"width":{"type":"number"},"height":{"type":"number"},"rotation":{"type":"number"},"locked":{"type":"boolean"},"groupId":{"type":"string","minLength":1},"anchors":{"type":"array","items":{"type":"object","properties":{"guideId":{"type":"string","minLength":1}},"required":["guideId"]}},"hidden":{"type":"object","properties":{"paper":{"type":"boolean"},"board":{"type":"boolean"}}},"board":{"type":"object","properties":{"movable":{"type":"boolean"},"visibleAtStart":{"type":"boolean"},"toggleOnTap":{"type":"boolean"},"variants":{"type":"object","properties":{"show":{"type":"boolean"},"count":{"type":"integer","minimum":1,"maximum":9007199254740991}},"required":["show","count"]}},"required":["movable","visibleAtStart","toggleOnTap"]},"levels":{"maxItems":3,"type":"array","items":{"type":"string","enum":["basic","standard","advanced"]}},"contentScale":{"type":"number","minimum":0.25,"maximum":4},"type":{"type":"string","const":"solutionText"},"answer":{"type":"string"},"accept":{"type":"array","items":{"type":"string"}},"caseSensitive":{"type":"boolean"},"distractors":{"default":[],"type":"array","items":{"type":"string"}},"frame":{"type":"string","enum":["underline","box","none"]},"equalWidthOnPage":{"type":"boolean"},"font":{"type":"object","properties":{"family":{"type":"string","enum":["playwrite-de-va","playwrite-de-la","playwrite-de-sas","playwrite-de-grund","playwrite-at","grundschrift","gruschudru-basic","fibel-nord","andika","avela-buch","atkinson","abeezee","opendyslexic"]},"weight":{"anyOf":[{"type":"number","const":400},{"type":"number","const":700}]},"italic":{"type":"boolean"}},"required":["family"]},"fontSize":{"type":"number","exclusiveMinimum":0}},"required":["id","x","y","width","height","rotation","locked","type","answer","frame","equalWidthOnPage"]},{"type":"object","properties":{"id":{"type":"string","minLength":1},"x":{"type":"number"},"y":{"type":"number"},"width":{"type":"number"},"height":{"type":"number"},"rotation":{"type":"number"},"locked":{"type":"boolean"},"groupId":{"type":"string","minLength":1},"anchors":{"type":"array","items":{"type":"object","properties":{"guideId":{"type":"string","minLength":1}},"required":["guideId"]}},"hidden":{"type":"object","properties":{"paper":{"type":"boolean"},"board":{"type":"boolean"}}},"board":{"type":"object","properties":{"movable":{"type":"boolean"},"visibleAtStart":{"type":"boolean"},"toggleOnTap":{"type":"boolean"},"variants":{"type":"object","properties":{"show":{"type":"boolean"},"count":{"type":"integer","minimum":1,"maximum":9007199254740991}},"required":["show","count"]}},"required":["movable","visibleAtStart","toggleOnTap"]},"levels":{"maxItems":3,"type":"array","items":{"type":"string","enum":["basic","standard","advanced"]}},"contentScale":{"type":"number","minimum":0.25,"maximum":4},"type":{"type":"string","const":"solutionImage"},"correctAssetId":{"type":"string"},"distractorAssetIds":{"default":[],"type":"array","items":{"type":"string","minLength":1}},"reseed":{"type":"integer","minimum":0,"maximum":9007199254740991}},"required":["id","x","y","width","height","rotation","locked","type","correctAssetId"]},{"type":"object","properties":{"id":{"type":"string","minLength":1},"x":{"type":"number"},"y":{"type":"number"},"width":{"type":"number"},"height":{"type":"number"},"rotation":{"type":"number"},"locked":{"type":"boolean"},"groupId":{"type":"string","minLength":1},"anchors":{"type":"array","items":{"type":"object","properties":{"guideId":{"type":"string","minLength":1}},"required":["guideId"]}},"hidden":{"type":"object","properties":{"paper":{"type":"boolean"},"board":{"type":"boolean"}}},"board":{"type":"object","properties":{"movable":{"type":"boolean"},"visibleAtStart":{"type":"boolean"},"toggleOnTap":{"type":"boolean"},"variants":{"type":"object","properties":{"show":{"type":"boolean"},"count":{"type":"integer","minimum":1,"maximum":9007199254740991}},"required":["show","count"]}},"required":["movable","visibleAtStart","toggleOnTap"]},"levels":{"maxItems":3,"type":"array","items":{"type":"string","enum":["basic","standard","advanced"]}},"contentScale":{"type":"number","minimum":0.25,"maximum":4},"type":{"type":"string","const":"selfCheck"},"linkedItemIds":{"default":[],"type":"array","items":{"type":"string","minLength":1}},"motif":{"type":"string","enum":["snake","car","hedgehog","rect"]},"distractorCount":{"type":"integer","minimum":0,"maximum":9007199254740991},"reseed":{"type":"integer","minimum":0,"maximum":9007199254740991}},"required":["id","x","y","width","height","rotation","locked","type","motif","distractorCount","reseed"]},{"type":"object","properties":{"id":{"type":"string","minLength":1},"x":{"type":"number"},"y":{"type":"number"},"width":{"type":"number"},"height":{"type":"number"},"rotation":{"type":"number"},"locked":{"type":"boolean"},"groupId":{"type":"string","minLength":1},"anchors":{"type":"array","items":{"type":"object","properties":{"guideId":{"type":"string","minLength":1}},"required":["guideId"]}},"hidden":{"type":"object","properties":{"paper":{"type":"boolean"},"board":{"type":"boolean"}}},"board":{"type":"object","properties":{"movable":{"type":"boolean"},"visibleAtStart":{"type":"boolean"},"toggleOnTap":{"type":"boolean"},"variants":{"type":"object","properties":{"show":{"type":"boolean"},"count":{"type":"integer","minimum":1,"maximum":9007199254740991}},"required":["show","count"]}},"required":["movable","visibleAtStart","toggleOnTap"]},"levels":{"maxItems":3,"type":"array","items":{"type":"string","enum":["basic","standard","advanced"]}},"contentScale":{"type":"number","minimum":0.25,"maximum":4},"type":{"type":"string","const":"wordSearch"},"cols":{"type":"integer","minimum":2,"maximum":9007199254740991},"rows":{"type":"integer","minimum":2,"maximum":9007199254740991},"difficulty":{"type":"string","enum":["easy","medium","hard"]},"words":{"type":"array","items":{"type":"string","minLength":1}},"umlauts":{"type":"string","enum":["keep","expand"]},"case":{"type":"string","enum":["upper","lower","keep"]},"appendWords":{"type":"boolean"},"highlightFirst":{"type":"boolean"},"reseed":{"type":"integer","minimum":0,"maximum":9007199254740991},"font":{"type":"object","properties":{"family":{"type":"string","enum":["playwrite-de-va","playwrite-de-la","playwrite-de-sas","playwrite-de-grund","playwrite-at","grundschrift","gruschudru-basic","fibel-nord","andika","avela-buch","atkinson","abeezee","opendyslexic"]},"weight":{"anyOf":[{"type":"number","const":400},{"type":"number","const":700}]},"italic":{"type":"boolean"}},"required":["family"]},"fontSize":{"type":"number","exclusiveMinimum":0}},"required":["id","x","y","width","height","rotation","locked","type","cols","rows","difficulty","words","umlauts","case","appendWords","highlightFirst","reseed"]},{"type":"object","properties":{"id":{"type":"string","minLength":1},"x":{"type":"number"},"y":{"type":"number"},"width":{"type":"number"},"height":{"type":"number"},"rotation":{"type":"number"},"locked":{"type":"boolean"},"groupId":{"type":"string","minLength":1},"anchors":{"type":"array","items":{"type":"object","properties":{"guideId":{"type":"string","minLength":1}},"required":["guideId"]}},"hidden":{"type":"object","properties":{"paper":{"type":"boolean"},"board":{"type":"boolean"}}},"board":{"type":"object","properties":{"movable":{"type":"boolean"},"visibleAtStart":{"type":"boolean"},"toggleOnTap":{"type":"boolean"},"variants":{"type":"object","properties":{"show":{"type":"boolean"},"count":{"type":"integer","minimum":1,"maximum":9007199254740991}},"required":["show","count"]}},"required":["movable","visibleAtStart","toggleOnTap"]},"levels":{"maxItems":3,"type":"array","items":{"type":"string","enum":["basic","standard","advanced"]}},"contentScale":{"type":"number","minimum":0.25,"maximum":4},"type":{"type":"string","const":"letterCloud"},"text":{"type":"string","minLength":1},"motif":{"type":"string"},"highlightFirst":{"type":"boolean"},"colorVariant":{"type":"string","enum":["none","syllables","random"]},"reseed":{"default":0,"type":"integer","minimum":0,"maximum":9007199254740991},"font":{"type":"object","properties":{"family":{"type":"string","enum":["playwrite-de-va","playwrite-de-la","playwrite-de-sas","playwrite-de-grund","playwrite-at","grundschrift","gruschudru-basic","fibel-nord","andika","avela-buch","atkinson","abeezee","opendyslexic"]},"weight":{"anyOf":[{"type":"number","const":400},{"type":"number","const":700}]},"italic":{"type":"boolean"}},"required":["family"]},"fontSize":{"type":"number","exclusiveMinimum":0}},"required":["id","x","y","width","height","rotation","locked","type","text","highlightFirst","colorVariant"]},{"type":"object","properties":{"id":{"type":"string","minLength":1},"x":{"type":"number"},"y":{"type":"number"},"width":{"type":"number"},"height":{"type":"number"},"rotation":{"type":"number"},"locked":{"type":"boolean"},"groupId":{"type":"string","minLength":1},"anchors":{"type":"array","items":{"type":"object","properties":{"guideId":{"type":"string","minLength":1}},"required":["guideId"]}},"hidden":{"type":"object","properties":{"paper":{"type":"boolean"},"board":{"type":"boolean"}}},"board":{"type":"object","properties":{"movable":{"type":"boolean"},"visibleAtStart":{"type":"boolean"},"toggleOnTap":{"type":"boolean"},"variants":{"type":"object","properties":{"show":{"type":"boolean"},"count":{"type":"integer","minimum":1,"maximum":9007199254740991}},"required":["show","count"]}},"required":["movable","visibleAtStart","toggleOnTap"]},"levels":{"maxItems":3,"type":"array","items":{"type":"string","enum":["basic","standard","advanced"]}},"contentScale":{"type":"number","minimum":0.25,"maximum":4},"type":{"type":"string","const":"pictogram"},"symbol":{"type":"string","enum":["single","partner","group","circleTime","present","quiet","read","write","paint","cut","glue","listen","speak","think","check","tick","underline","encircle","connect","calculate","lay","point","lookup","computer","ruler","eraser","pencils","notebook","book","dictionary","abacus","dice","counters","tablet","headphones","time","tip","extra","homework"]},"label":{"type":"string"},"color":{"type":"string"},"background":{"type":"string"}},"required":["id","x","y","width","height","rotation","locked","type","symbol"]}]}},"guides":{"type":"array","items":{"type":"object","properties":{"id":{"type":"string","minLength":1},"axis":{"type":"string","enum":["horizontal","vertical"]},"position":{"type":"number"},"printable":{"type":"boolean"}},"required":["id","axis","position","printable"]}},"teacherNote":{"type":"object","properties":{"type":{"type":"string","const":"doc"},"content":{"type":"array","items":{"$ref":"#/$defs/__schema0"}}},"required":["type","content"]}},"required":["id"]}},"groups":{"default":{},"type":"object","propertyNames":{"type":"string","minLength":1},"additionalProperties":{"type":"object","properties":{"id":{"type":"string","minLength":1},"memberIds":{"minItems":1,"type":"array","items":{"type":"string","minLength":1}},"board":{"type":"object","properties":{"movable":{"type":"boolean"},"visibleAtStart":{"type":"boolean"},"toggleOnTap":{"type":"boolean"},"variants":{"type":"object","properties":{"show":{"type":"boolean"},"count":{"type":"integer","minimum":1,"maximum":9007199254740991}},"required":["show","count"]}},"required":["movable","visibleAtStart","toggleOnTap"]}},"required":["id","memberIds"]}},"seed":{"type":"integer","minimum":0,"maximum":9007199254740991},"language":{"type":"object","properties":{"syllableOverrides":{"default":{},"type":"object","propertyNames":{"type":"string"},"additionalProperties":{"type":"string"}}}}},"required":["schemaVersion","id","meta","setup","styles","pages","seed","language"],"$defs":{"__schema0":{"anyOf":[{"type":"object","properties":{"type":{"type":"string","const":"text"},"text":{"type":"string"},"marks":{"type":"array","items":{"oneOf":[{"type":"object","properties":{"type":{"type":"string","const":"bold"}},"required":["type"]},{"type":"object","properties":{"type":{"type":"string","const":"italic"}},"required":["type"]},{"type":"object","properties":{"type":{"type":"string","const":"underline"}},"required":["type"]},{"type":"object","properties":{"type":{"type":"string","const":"font"},"attrs":{"type":"object","properties":{"family":{"type":"string","enum":["playwrite-de-va","playwrite-de-la","playwrite-de-sas","playwrite-de-grund","playwrite-at","grundschrift","gruschudru-basic","fibel-nord","andika","avela-buch","atkinson","abeezee","opendyslexic"]},"weight":{"anyOf":[{"type":"number","const":400},{"type":"number","const":700}]},"italic":{"type":"boolean"}},"required":["family"]}},"required":["type","attrs"]},{"type":"object","properties":{"type":{"type":"string","const":"size"},"attrs":{"type":"object","properties":{"pt":{"type":"number","exclusiveMinimum":0}},"required":["pt"]}},"required":["type","attrs"]},{"type":"object","properties":{"type":{"type":"string","const":"color"},"attrs":{"type":"object","properties":{"color":{"type":"string"}},"required":["color"]}},"required":["type","attrs"]},{"type":"object","properties":{"type":{"type":"string","const":"spacing"},"attrs":{"type":"object","properties":{"letter":{"type":"number"}},"required":["letter"]}},"required":["type","attrs"]},{"type":"object","properties":{"type":{"type":"string","const":"gap"},"attrs":{"type":"object","properties":{"id":{"type":"string","minLength":1},"length":{"type":"number"}},"required":["id"]}},"required":["type","attrs"]},{"type":"object","properties":{"type":{"type":"string","const":"solution"}},"required":["type"]}]}}},"required":["type","text"]},{"type":"object","properties":{"type":{"type":"string","const":"hardBreak"}},"required":["type"]},{"type":"object","properties":{"type":{"type":"string","enum":["paragraph","bulletList","orderedList","listItem"]},"attrs":{"type":"object","properties":{"align":{"anyOf":[{"type":"string","enum":["left","center","right","justify"]},{"type":"null"}]},"indent":{"anyOf":[{"type":"integer","minimum":0,"maximum":8},{"type":"null"}]}},"additionalProperties":{}},"content":{"type":"array","items":{"$ref":"#/$defs/__schema0"}}},"required":["type"]}]}}}
```
