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
