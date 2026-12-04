# abgen: Arbeitsblätter als `.ablatt` bauen – Anleitung für KI-Assistenten

Gerüst; der vollständige Text folgt.

```json ablatt-beispiel
{
  "schemaVersion": 4,
  "id": "blatt-1",
  "meta": {
    "title": "Die Ameise",
    "tags": [],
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
    "defaultFont": { "family": "playwrite-de-grund" },
    "defaultFontSize": 16,
    "textColor": "#1a1a1a"
  },
  "pages": [
    {
      "id": "seite-1",
      "items": [
        {
          "id": "lesetext",
          "type": "text",
          "x": 15,
          "y": 30,
          "width": 180,
          "height": 40,
          "rotation": 0,
          "locked": false,
          "content": {
            "type": "doc",
            "content": [
              {
                "type": "paragraph",
                "content": [{ "type": "text", "text": "Die Ameise trägt ein Blatt nach Hause." }]
              }
            ]
          },
          "effects": [{ "type": "syllableColors", "palette": ["#c0392b", "#1f5fbf"] }]
        },
        {
          "id": "rechnen",
          "type": "task",
          "x": 15,
          "y": 80,
          "width": 180,
          "height": 60,
          "rotation": 0,
          "locked": false,
          "kind": "operations",
          "mode": "generated",
          "config": {
            "range": { "min": 0, "max": 20 },
            "taskType": "result",
            "operations": ["add"]
          },
          "generator": { "version": "operations@1.0.0", "reseed": 0 },
          "resolved": []
        }
      ]
    }
  ],
  "seed": 4711,
  "language": { "syllableOverrides": {} }
}
```

## Teil 2: Nachschlagen (erzeugt – nicht von Hand ändern)

Dieser Teil entsteht aus dem Programmcode von abgen und passt immer zur aktuellen Fassung.

### Schriften

Nur diese IDs sind erlaubt (`font: { "family": "<ID>" }`).

| ID | Name | Art |
| --- | --- | --- |
| `playwrite-de-va` | Playwrite DE VA | Schreibschrift |
| `playwrite-de-la` | Playwrite DE LA | Schreibschrift |
| `playwrite-de-sas` | Playwrite DE SAS | Schreibschrift |
| `playwrite-de-grund` | Playwrite DE Grund | Schreibschrift |
| `playwrite-at` | Playwrite AT | Schreibschrift |
| `grundschrift` | Grundschrift | Druckschrift |
| `gruschudru-basic` | Gruschudru Basic | Druckschrift |
| `fibel-nord` | Fibel Nord | Druckschrift |
| `andika` | Andika | Leselernschrift |
| `atkinson` | Atkinson Hyperlegible | barrierefrei |
| `abeezee` | ABeeZee | Druckschrift |
| `opendyslexic` | OpenDyslexic | barrierefrei |

### Lineaturen (`linedText`, Feld `grade`)

- Klasse 1: Vierlinien, Zeilenhöhe 12 mm, Abstand 6 mm
- Klasse 2: Vierlinien, Zeilenhöhe 10 mm, Abstand 5 mm
- Klasse 3: Band, Zeilenhöhe 5 mm, Abstand 12 mm
- Klasse 4: Grundlinie, Zeilenhöhe 3.5 mm, Abstand 6.5 mm

### Text-Effekte (`effects` an Text, Sprechblase und Lineatur)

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
{"$schema":"https://json-schema.org/draft/2020-12/schema","type":"object","properties":{"schemaVersion":{"type":"number","const":4},"id":{"type":"string","minLength":1},"meta":{"type":"object","properties":{"title":{"type":"string","minLength":1},"description":{"type":"string"},"subject":{"type":"string"},"grades":{"type":"array","items":{"anyOf":[{"type":"number","const":1},{"type":"number","const":2},{"type":"number","const":3},{"type":"number","const":4}]}},"tags":{"default":[],"type":"array","items":{"type":"string"}},"authorId":{"type":"string","minLength":1},"createdAt":{"type":"string"},"updatedAt":{"type":"string"},"templateOf":{"type":"string","minLength":1}},"required":["title","authorId","createdAt","updatedAt"]},"setup":{"type":"object","properties":{"output":{"type":"string","enum":["paper","board"]},"size":{"type":"object","properties":{"width":{"type":"number"},"height":{"type":"number"}},"required":["width","height"]},"orientation":{"type":"string","enum":["portrait","landscape"]},"margins":{"type":"object","properties":{"top":{"type":"number"},"right":{"type":"number"},"bottom":{"type":"number"},"left":{"type":"number"}},"required":["top","right","bottom","left"]},"duplex":{"type":"boolean"},"boardAspect":{"type":"string","enum":["16:9","4:3"]},"lineWeight":{"type":"number","exclusiveMinimum":0},"solutionColor":{"type":["string","null"]},"placeValueColors":{"anyOf":[{"type":"object","properties":{"ones":{"type":"string"},"tens":{"type":"string"},"hundreds":{"type":"string"},"thousands":{"type":"string"}},"required":["ones","tens","hundreds","thousands"]},{"type":"null"}]},"placeValueAll":{"type":"boolean"},"locale":{"type":"string","enum":["de-DE","de-AT","de-CH","en-US"]},"handDrawn":{"type":"boolean"},"grid":{"type":"object","properties":{"step":{"type":"number"},"visible":{"type":"boolean"}},"required":["step","visible"]},"taskStyle":{"type":"string","enum":["classic","friendly","colorful"]}},"required":["output","size","orientation","margins","duplex","lineWeight","solutionColor","placeValueColors","locale","handDrawn","grid"]},"styles":{"type":"object","properties":{"defaultFont":{"type":"object","properties":{"family":{"type":"string","enum":["playwrite-de-va","playwrite-de-la","playwrite-de-sas","playwrite-de-grund","playwrite-at","grundschrift","gruschudru-basic","fibel-nord","andika","atkinson","abeezee","opendyslexic"]},"weight":{"anyOf":[{"type":"number","const":400},{"type":"number","const":700}]},"italic":{"type":"boolean"}},"required":["family"]},"defaultFontSize":{"type":"number","exclusiveMinimum":0},"textColor":{"type":"string"}},"required":["defaultFont","defaultFontSize","textColor"]},"frames":{"type":"object","propertyNames":{"type":"string","minLength":1},"additionalProperties":{"type":"object","properties":{"id":{"type":"string","minLength":1},"name":{"type":"string","minLength":1},"header":{"type":"array","items":{"type":"object","properties":{"blocks":{"type":"array","items":{"oneOf":[{"type":"object","properties":{"kind":{"type":"string","const":"name"},"label":{"type":"string"}},"required":["kind","label"]},{"type":"object","properties":{"kind":{"type":"string","const":"date"},"label":{"type":"string"}},"required":["kind","label"]},{"type":"object","properties":{"kind":{"type":"string","const":"class"},"label":{"type":"string"}},"required":["kind","label"]},{"type":"object","properties":{"kind":{"type":"string","const":"pageNumber"},"format":{"type":"string","enum":["n","n/m"]}},"required":["kind","format"]},{"type":"object","properties":{"kind":{"type":"string","const":"title"}},"required":["kind"]},{"type":"object","properties":{"kind":{"type":"string","const":"text"},"content":{"type":"object","properties":{"type":{"type":"string","const":"doc"},"content":{"type":"array","items":{"$ref":"#/$defs/__schema0"}}},"required":["type","content"]}},"required":["kind","content"]},{"type":"object","properties":{"kind":{"type":"string","const":"image"},"assetId":{"type":"string","minLength":1}},"required":["kind","assetId"]},{"type":"object","properties":{"kind":{"type":"string","const":"selfAssessment"},"style":{"type":"string","enum":["smileys","stars","traffic"]}},"required":["kind","style"]}]}}},"required":["blocks"]}},"footer":{"type":"array","items":{"type":"object","properties":{"blocks":{"type":"array","items":{"oneOf":[{"type":"object","properties":{"kind":{"type":"string","const":"name"},"label":{"type":"string"}},"required":["kind","label"]},{"type":"object","properties":{"kind":{"type":"string","const":"date"},"label":{"type":"string"}},"required":["kind","label"]},{"type":"object","properties":{"kind":{"type":"string","const":"class"},"label":{"type":"string"}},"required":["kind","label"]},{"type":"object","properties":{"kind":{"type":"string","const":"pageNumber"},"format":{"type":"string","enum":["n","n/m"]}},"required":["kind","format"]},{"type":"object","properties":{"kind":{"type":"string","const":"title"}},"required":["kind"]},{"type":"object","properties":{"kind":{"type":"string","const":"text"},"content":{"type":"object","properties":{"type":{"type":"string","const":"doc"},"content":{"type":"array","items":{"$ref":"#/$defs/__schema0"}}},"required":["type","content"]}},"required":["kind","content"]},{"type":"object","properties":{"kind":{"type":"string","const":"image"},"assetId":{"type":"string","minLength":1}},"required":["kind","assetId"]},{"type":"object","properties":{"kind":{"type":"string","const":"selfAssessment"},"style":{"type":"string","enum":["smileys","stars","traffic"]}},"required":["kind","style"]}]}}},"required":["blocks"]}},"taskBlocks":{"type":"integer","minimum":1,"maximum":9007199254740991},"pointsColumn":{"type":"object","properties":{"enabled":{"type":"boolean"},"sumInFooter":{"type":"boolean"}},"required":["enabled","sumInFooter"]},"lines":{"default":[],"type":"array","items":{"type":"object","properties":{"id":{"type":"string","minLength":1},"visible":{"type":"boolean"},"weight":{"type":"number","exclusiveMinimum":0},"color":{"type":"string"}},"required":["id","visible","weight","color"]}},"font":{"type":"object","properties":{"family":{"type":"string","enum":["playwrite-de-va","playwrite-de-la","playwrite-de-sas","playwrite-de-grund","playwrite-at","grundschrift","gruschudru-basic","fibel-nord","andika","atkinson","abeezee","opendyslexic"]},"weight":{"anyOf":[{"type":"number","const":400},{"type":"number","const":700}]},"italic":{"type":"boolean"}},"required":["family"]},"fontSize":{"type":"number","exclusiveMinimum":0}},"required":["id","name","taskBlocks","pointsColumn","font","fontSize"]}},"assets":{"default":{},"type":"object","propertyNames":{"type":"string","minLength":1},"additionalProperties":{"type":"object","properties":{"id":{"type":"string","minLength":1},"kind":{"type":"string","enum":["image","sound","font"]},"mime":{"type":"string","minLength":3},"hash":{"type":"string","pattern":"^[0-9a-f]{64}$"},"variants":{"type":"object","properties":{"color":{"type":"string","minLength":1},"bw":{"type":"string","minLength":1},"outline":{"type":"string","minLength":1}}},"meta":{"type":"object","properties":{"name":{"type":"string"},"tags":{"default":[],"type":"array","items":{"type":"string"}},"widthPx":{"type":"integer","exclusiveMinimum":0,"maximum":9007199254740991},"heightPx":{"type":"integer","exclusiveMinimum":0,"maximum":9007199254740991},"durationMs":{"type":"integer","exclusiveMinimum":0,"maximum":9007199254740991}},"required":["name"]},"license":{"type":"object","properties":{"spdx":{"type":"string","minLength":1},"author":{"type":"string"},"sourceUrl":{"type":"string"},"attributionRequired":{"type":"boolean"},"attributionText":{"type":"string"}},"required":["spdx","attributionRequired"]}},"required":["id","kind","mime","hash","meta","license"]}},"pages":{"minItems":1,"type":"array","items":{"type":"object","properties":{"id":{"type":"string","minLength":1},"frameId":{"type":"string","minLength":1},"items":{"type":"array","items":{"oneOf":[{"type":"object","properties":{"id":{"type":"string","minLength":1},"x":{"type":"number"},"y":{"type":"number"},"width":{"type":"number"},"height":{"type":"number"},"rotation":{"type":"number"},"locked":{"type":"boolean"},"groupId":{"type":"string","minLength":1},"anchors":{"type":"array","items":{"type":"object","properties":{"guideId":{"type":"string","minLength":1}},"required":["guideId"]}},"hidden":{"type":"object","properties":{"paper":{"type":"boolean"},"board":{"type":"boolean"}}},"board":{"type":"object","properties":{"movable":{"type":"boolean"},"visibleAtStart":{"type":"boolean"},"toggleOnTap":{"type":"boolean"},"variants":{"type":"object","properties":{"show":{"type":"boolean"},"count":{"type":"integer","minimum":1,"maximum":9007199254740991}},"required":["show","count"]}},"required":["movable","visibleAtStart","toggleOnTap"]},"levels":{"maxItems":3,"type":"array","items":{"type":"string","enum":["basic","standard","advanced"]}},"contentScale":{"type":"number","minimum":0.25,"maximum":4},"type":{"type":"string","const":"text"},"content":{"type":"object","properties":{"type":{"type":"string","const":"doc"},"content":{"type":"array","items":{"$ref":"#/$defs/__schema0"}}},"required":["type","content"]},"effects":{"default":[],"type":"array","items":{"oneOf":[{"type":"object","properties":{"type":{"type":"string","const":"syllableColors"},"palette":{"minItems":1,"type":"array","items":{"type":"string"}},"scope":{"type":"object","properties":{"from":{"type":"integer","minimum":-9007199254740991,"maximum":9007199254740991},"to":{"type":"integer","minimum":-9007199254740991,"maximum":9007199254740991}},"required":["from","to"]}},"required":["type","palette"]},{"type":"object","properties":{"type":{"type":"string","const":"syllableArcs"}},"required":["type"]},{"type":"object","properties":{"type":{"type":"string","const":"vowelDots"}},"required":["type"]},{"type":"object","properties":{"type":{"type":"string","const":"highlightChars"},"rules":{"type":"array","items":{"type":"object","properties":{"match":{"anyOf":[{"type":"string","enum":["vowels","umlauts","consonants","first","last"]},{"type":"object","properties":{"chars":{"type":"string"},"caseSensitive":{"type":"boolean"}},"required":["chars","caseSensitive"]}]},"position":{"type":"string","enum":["any","start","end"]},"color":{"type":"string"}},"required":["match","position","color"]}}},"required":["type","rules"]},{"type":"object","properties":{"type":{"type":"string","const":"cloze"},"mode":{"type":"string","enum":["word","wordStart","wordInner","wordEnd","letter","letterGroup","punctuation"]},"placement":{"type":"string","enum":["random","manual"]},"count":{"type":"integer","minimum":0,"maximum":9007199254740991},"minWordLength":{"type":"integer","minimum":0,"maximum":9007199254740991},"gapStyle":{"type":"string","enum":["line","box","dots"]},"appendSolutions":{"type":"object","properties":{"order":{"type":"string","enum":["original","alpha","random"]},"separator":{"type":"string"}},"required":["order","separator"]},"reseed":{"default":0,"type":"integer","minimum":0,"maximum":9007199254740991}},"required":["type","mode","placement","minWordLength","gapStyle"]},{"type":"object","properties":{"type":{"type":"string","const":"shuffle"},"mode":{"type":"string","enum":["letters","inner","words"]},"writeLine":{"type":"boolean"},"reseed":{"default":0,"type":"integer","minimum":0,"maximum":9007199254740991}},"required":["type","mode","writeLine"]},{"type":"object","properties":{"type":{"type":"string","const":"reverse"},"mode":{"type":"string","enum":["all","letters","words"]},"writeLine":{"type":"boolean"}},"required":["type","mode","writeLine"]},{"type":"object","properties":{"type":{"type":"string","const":"wordSnake"},"case":{"type":"string","enum":["keep","upper","lower"]},"stripPunctuation":{"type":"boolean"}},"required":["type","case","stripPunctuation"]},{"type":"object","properties":{"type":{"type":"string","const":"shuffleSentences"},"reseed":{"default":0,"type":"integer","minimum":0,"maximum":9007199254740991}},"required":["type"]},{"type":"object","properties":{"type":{"type":"string","const":"case"},"to":{"type":"string","enum":["upper","lower"]}},"required":["type","to"]},{"type":"object","properties":{"type":{"type":"string","const":"mirror"}},"required":["type"]},{"type":"object","properties":{"type":{"type":"string","const":"eraser"},"strength":{"type":"number","minimum":0,"maximum":1}},"required":["type","strength"]},{"type":"object","properties":{"type":{"type":"string","const":"strokesOnly"}},"required":["type"]}]}},"border":{"type":"object","properties":{"kind":{"type":"string","enum":["none","line","box","roundBox","dashed"]},"weight":{"type":"number","exclusiveMinimum":0},"color":{"type":"string"},"radius":{"type":"number"}},"required":["kind"]},"lineNumbers":{"type":"boolean"},"flowTo":{"type":"string","minLength":1},"font":{"type":"object","properties":{"family":{"type":"string","enum":["playwrite-de-va","playwrite-de-la","playwrite-de-sas","playwrite-de-grund","playwrite-at","grundschrift","gruschudru-basic","fibel-nord","andika","atkinson","abeezee","opendyslexic"]},"weight":{"anyOf":[{"type":"number","const":400},{"type":"number","const":700}]},"italic":{"type":"boolean"}},"required":["family"]},"fontSize":{"type":"number","exclusiveMinimum":0},"align":{"type":"string","enum":["left","center","right","justify"]},"valign":{"type":"string","enum":["top","middle","bottom"]},"lineHeightPercent":{"type":"number","minimum":80,"maximum":600},"padding":{"type":"number"},"autoHeight":{"type":"boolean"},"pendingLineatureFit":{"type":"boolean","const":true}},"required":["id","x","y","width","height","rotation","locked","type","content"]},{"type":"object","properties":{"id":{"type":"string","minLength":1},"x":{"type":"number"},"y":{"type":"number"},"width":{"type":"number"},"height":{"type":"number"},"rotation":{"type":"number"},"locked":{"type":"boolean"},"groupId":{"type":"string","minLength":1},"anchors":{"type":"array","items":{"type":"object","properties":{"guideId":{"type":"string","minLength":1}},"required":["guideId"]}},"hidden":{"type":"object","properties":{"paper":{"type":"boolean"},"board":{"type":"boolean"}}},"board":{"type":"object","properties":{"movable":{"type":"boolean"},"visibleAtStart":{"type":"boolean"},"toggleOnTap":{"type":"boolean"},"variants":{"type":"object","properties":{"show":{"type":"boolean"},"count":{"type":"integer","minimum":1,"maximum":9007199254740991}},"required":["show","count"]}},"required":["movable","visibleAtStart","toggleOnTap"]},"levels":{"maxItems":3,"type":"array","items":{"type":"string","enum":["basic","standard","advanced"]}},"contentScale":{"type":"number","minimum":0.25,"maximum":4},"type":{"type":"string","const":"bubble"},"content":{"type":"object","properties":{"type":{"type":"string","const":"doc"},"content":{"type":"array","items":{"$ref":"#/$defs/__schema0"}}},"required":["type","content"]},"effects":{"default":[],"type":"array","items":{"oneOf":[{"type":"object","properties":{"type":{"type":"string","const":"syllableColors"},"palette":{"minItems":1,"type":"array","items":{"type":"string"}},"scope":{"type":"object","properties":{"from":{"type":"integer","minimum":-9007199254740991,"maximum":9007199254740991},"to":{"type":"integer","minimum":-9007199254740991,"maximum":9007199254740991}},"required":["from","to"]}},"required":["type","palette"]},{"type":"object","properties":{"type":{"type":"string","const":"syllableArcs"}},"required":["type"]},{"type":"object","properties":{"type":{"type":"string","const":"vowelDots"}},"required":["type"]},{"type":"object","properties":{"type":{"type":"string","const":"highlightChars"},"rules":{"type":"array","items":{"type":"object","properties":{"match":{"anyOf":[{"type":"string","enum":["vowels","umlauts","consonants","first","last"]},{"type":"object","properties":{"chars":{"type":"string"},"caseSensitive":{"type":"boolean"}},"required":["chars","caseSensitive"]}]},"position":{"type":"string","enum":["any","start","end"]},"color":{"type":"string"}},"required":["match","position","color"]}}},"required":["type","rules"]},{"type":"object","properties":{"type":{"type":"string","const":"cloze"},"mode":{"type":"string","enum":["word","wordStart","wordInner","wordEnd","letter","letterGroup","punctuation"]},"placement":{"type":"string","enum":["random","manual"]},"count":{"type":"integer","minimum":0,"maximum":9007199254740991},"minWordLength":{"type":"integer","minimum":0,"maximum":9007199254740991},"gapStyle":{"type":"string","enum":["line","box","dots"]},"appendSolutions":{"type":"object","properties":{"order":{"type":"string","enum":["original","alpha","random"]},"separator":{"type":"string"}},"required":["order","separator"]},"reseed":{"default":0,"type":"integer","minimum":0,"maximum":9007199254740991}},"required":["type","mode","placement","minWordLength","gapStyle"]},{"type":"object","properties":{"type":{"type":"string","const":"shuffle"},"mode":{"type":"string","enum":["letters","inner","words"]},"writeLine":{"type":"boolean"},"reseed":{"default":0,"type":"integer","minimum":0,"maximum":9007199254740991}},"required":["type","mode","writeLine"]},{"type":"object","properties":{"type":{"type":"string","const":"reverse"},"mode":{"type":"string","enum":["all","letters","words"]},"writeLine":{"type":"boolean"}},"required":["type","mode","writeLine"]},{"type":"object","properties":{"type":{"type":"string","const":"wordSnake"},"case":{"type":"string","enum":["keep","upper","lower"]},"stripPunctuation":{"type":"boolean"}},"required":["type","case","stripPunctuation"]},{"type":"object","properties":{"type":{"type":"string","const":"shuffleSentences"},"reseed":{"default":0,"type":"integer","minimum":0,"maximum":9007199254740991}},"required":["type"]},{"type":"object","properties":{"type":{"type":"string","const":"case"},"to":{"type":"string","enum":["upper","lower"]}},"required":["type","to"]},{"type":"object","properties":{"type":{"type":"string","const":"mirror"}},"required":["type"]},{"type":"object","properties":{"type":{"type":"string","const":"eraser"},"strength":{"type":"number","minimum":0,"maximum":1}},"required":["type","strength"]},{"type":"object","properties":{"type":{"type":"string","const":"strokesOnly"}},"required":["type"]}]}},"border":{"type":"object","properties":{"kind":{"type":"string","enum":["none","line","box","roundBox","dashed"]},"weight":{"type":"number","exclusiveMinimum":0},"color":{"type":"string"},"radius":{"type":"number"}},"required":["kind"]},"lineNumbers":{"type":"boolean"},"flowTo":{"type":"string","minLength":1},"font":{"type":"object","properties":{"family":{"type":"string","enum":["playwrite-de-va","playwrite-de-la","playwrite-de-sas","playwrite-de-grund","playwrite-at","grundschrift","gruschudru-basic","fibel-nord","andika","atkinson","abeezee","opendyslexic"]},"weight":{"anyOf":[{"type":"number","const":400},{"type":"number","const":700}]},"italic":{"type":"boolean"}},"required":["family"]},"fontSize":{"type":"number","exclusiveMinimum":0},"align":{"type":"string","enum":["left","center","right","justify"]},"valign":{"type":"string","enum":["top","middle","bottom"]},"lineHeightPercent":{"type":"number","minimum":80,"maximum":600},"padding":{"type":"number"},"autoHeight":{"type":"boolean"},"shape":{"type":"string","enum":["speech","thought"]},"tail":{"type":"object","properties":{"x":{"type":"number"},"y":{"type":"number"}},"required":["x","y"]},"fillBackground":{"type":"boolean"}},"required":["id","x","y","width","height","rotation","locked","type","content","shape","tail","fillBackground"]},{"type":"object","properties":{"id":{"type":"string","minLength":1},"x":{"type":"number"},"y":{"type":"number"},"width":{"type":"number"},"height":{"type":"number"},"rotation":{"type":"number"},"locked":{"type":"boolean"},"groupId":{"type":"string","minLength":1},"anchors":{"type":"array","items":{"type":"object","properties":{"guideId":{"type":"string","minLength":1}},"required":["guideId"]}},"hidden":{"type":"object","properties":{"paper":{"type":"boolean"},"board":{"type":"boolean"}}},"board":{"type":"object","properties":{"movable":{"type":"boolean"},"visibleAtStart":{"type":"boolean"},"toggleOnTap":{"type":"boolean"},"variants":{"type":"object","properties":{"show":{"type":"boolean"},"count":{"type":"integer","minimum":1,"maximum":9007199254740991}},"required":["show","count"]}},"required":["movable","visibleAtStart","toggleOnTap"]},"levels":{"maxItems":3,"type":"array","items":{"type":"string","enum":["basic","standard","advanced"]}},"contentScale":{"type":"number","minimum":0.25,"maximum":4},"type":{"type":"string","const":"linedText"},"grade":{"anyOf":[{"type":"number","const":1},{"type":"number","const":2},{"type":"number","const":3},{"type":"number","const":4}]},"lineHeightPercent":{"type":"number","minimum":40,"maximum":300},"ratio":{"type":"string","enum":["auto","1:1:1","1:2:1"]},"rowFill":{"type":"string"},"gapFill":{"type":"string"},"highlightMainRow":{"type":"boolean"},"writingHouse":{"type":"string","enum":["left","right","both"]},"writingHouseStyle":{"type":"string","enum":["color","mono"]},"rowGap":{"type":"number","minimum":0,"maximum":30},"backdrop":{"type":"string"},"swing":{"type":"string","enum":["garland","arcade","wave","zigzag","loop","castle"]},"swingMode":{"type":"string","enum":["trace","continue"]}},"required":["id","x","y","width","height","rotation","locked","type","grade","lineHeightPercent","ratio","highlightMainRow"]},{"type":"object","properties":{"id":{"type":"string","minLength":1},"x":{"type":"number"},"y":{"type":"number"},"width":{"type":"number"},"height":{"type":"number"},"rotation":{"type":"number"},"locked":{"type":"boolean"},"groupId":{"type":"string","minLength":1},"anchors":{"type":"array","items":{"type":"object","properties":{"guideId":{"type":"string","minLength":1}},"required":["guideId"]}},"hidden":{"type":"object","properties":{"paper":{"type":"boolean"},"board":{"type":"boolean"}}},"board":{"type":"object","properties":{"movable":{"type":"boolean"},"visibleAtStart":{"type":"boolean"},"toggleOnTap":{"type":"boolean"},"variants":{"type":"object","properties":{"show":{"type":"boolean"},"count":{"type":"integer","minimum":1,"maximum":9007199254740991}},"required":["show","count"]}},"required":["movable","visibleAtStart","toggleOnTap"]},"levels":{"maxItems":3,"type":"array","items":{"type":"string","enum":["basic","standard","advanced"]}},"contentScale":{"type":"number","minimum":0.25,"maximum":4},"type":{"type":"string","const":"table"},"rows":{"minItems":1,"type":"array","items":{"type":"number"}},"cols":{"minItems":1,"type":"array","items":{"type":"number"}},"cells":{"type":"array","items":{"type":"array","items":{"type":"object","properties":{"content":{"type":"object","properties":{"type":{"type":"string","const":"doc"},"content":{"type":"array","items":{"$ref":"#/$defs/__schema0"}}},"required":["type","content"]},"fill":{"type":"string"},"borders":{"type":"object","properties":{"top":{"type":"object","properties":{"kind":{"type":"string","enum":["none","line","box","roundBox","dashed"]},"weight":{"type":"number","exclusiveMinimum":0},"color":{"type":"string"},"radius":{"type":"number"}},"required":["kind"]},"right":{"type":"object","properties":{"kind":{"type":"string","enum":["none","line","box","roundBox","dashed"]},"weight":{"type":"number","exclusiveMinimum":0},"color":{"type":"string"},"radius":{"type":"number"}},"required":["kind"]},"bottom":{"type":"object","properties":{"kind":{"type":"string","enum":["none","line","box","roundBox","dashed"]},"weight":{"type":"number","exclusiveMinimum":0},"color":{"type":"string"},"radius":{"type":"number"}},"required":["kind"]},"left":{"type":"object","properties":{"kind":{"type":"string","enum":["none","line","box","roundBox","dashed"]},"weight":{"type":"number","exclusiveMinimum":0},"color":{"type":"string"},"radius":{"type":"number"}},"required":["kind"]}}},"span":{"type":"object","properties":{"rows":{"type":"integer","minimum":1,"maximum":9007199254740991},"cols":{"type":"integer","minimum":1,"maximum":9007199254740991}},"required":["rows","cols"]}},"required":["content","borders"]}}},"padding":{"type":"number"},"border":{"type":"object","properties":{"kind":{"type":"string","enum":["none","line","box","roundBox","dashed"]},"weight":{"type":"number","exclusiveMinimum":0},"color":{"type":"string"},"radius":{"type":"number"}},"required":["kind"]},"font":{"type":"object","properties":{"family":{"type":"string","enum":["playwrite-de-va","playwrite-de-la","playwrite-de-sas","playwrite-de-grund","playwrite-at","grundschrift","gruschudru-basic","fibel-nord","andika","atkinson","abeezee","opendyslexic"]},"weight":{"anyOf":[{"type":"number","const":400},{"type":"number","const":700}]},"italic":{"type":"boolean"}},"required":["family"]},"fontSize":{"type":"number","exclusiveMinimum":0}},"required":["id","x","y","width","height","rotation","locked","type","rows","cols","cells","padding"]},{"type":"object","properties":{"id":{"type":"string","minLength":1},"x":{"type":"number"},"y":{"type":"number"},"width":{"type":"number"},"height":{"type":"number"},"rotation":{"type":"number"},"locked":{"type":"boolean"},"groupId":{"type":"string","minLength":1},"anchors":{"type":"array","items":{"type":"object","properties":{"guideId":{"type":"string","minLength":1}},"required":["guideId"]}},"hidden":{"type":"object","properties":{"paper":{"type":"boolean"},"board":{"type":"boolean"}}},"board":{"type":"object","properties":{"movable":{"type":"boolean"},"visibleAtStart":{"type":"boolean"},"toggleOnTap":{"type":"boolean"},"variants":{"type":"object","properties":{"show":{"type":"boolean"},"count":{"type":"integer","minimum":1,"maximum":9007199254740991}},"required":["show","count"]}},"required":["movable","visibleAtStart","toggleOnTap"]},"levels":{"maxItems":3,"type":"array","items":{"type":"string","enum":["basic","standard","advanced"]}},"contentScale":{"type":"number","minimum":0.25,"maximum":4},"type":{"type":"string","const":"numbering"},"auto":{"type":"boolean"},"value":{"type":"string"},"format":{"type":"string","enum":["n.","n)","(n)","n"]},"start":{"type":"integer","minimum":-9007199254740991,"maximum":9007199254740991},"font":{"type":"object","properties":{"family":{"type":"string","enum":["playwrite-de-va","playwrite-de-la","playwrite-de-sas","playwrite-de-grund","playwrite-at","grundschrift","gruschudru-basic","fibel-nord","andika","atkinson","abeezee","opendyslexic"]},"weight":{"anyOf":[{"type":"number","const":400},{"type":"number","const":700}]},"italic":{"type":"boolean"}},"required":["family"]},"fontSize":{"type":"number","exclusiveMinimum":0}},"required":["id","x","y","width","height","rotation","locked","type","auto"]},{"type":"object","properties":{"id":{"type":"string","minLength":1},"x":{"type":"number"},"y":{"type":"number"},"width":{"type":"number"},"height":{"type":"number"},"rotation":{"type":"number"},"locked":{"type":"boolean"},"groupId":{"type":"string","minLength":1},"anchors":{"type":"array","items":{"type":"object","properties":{"guideId":{"type":"string","minLength":1}},"required":["guideId"]}},"hidden":{"type":"object","properties":{"paper":{"type":"boolean"},"board":{"type":"boolean"}}},"board":{"type":"object","properties":{"movable":{"type":"boolean"},"visibleAtStart":{"type":"boolean"},"toggleOnTap":{"type":"boolean"},"variants":{"type":"object","properties":{"show":{"type":"boolean"},"count":{"type":"integer","minimum":1,"maximum":9007199254740991}},"required":["show","count"]}},"required":["movable","visibleAtStart","toggleOnTap"]},"levels":{"maxItems":3,"type":"array","items":{"type":"string","enum":["basic","standard","advanced"]}},"contentScale":{"type":"number","minimum":0.25,"maximum":4},"type":{"type":"string","const":"image"},"assetId":{"type":"string","minLength":1},"crop":{"type":"object","properties":{"top":{"type":"number","minimum":0,"maximum":1},"right":{"type":"number","minimum":0,"maximum":1},"bottom":{"type":"number","minimum":0,"maximum":1},"left":{"type":"number","minimum":0,"maximum":1}},"required":["top","right","bottom","left"]},"flip":{"type":"object","properties":{"horizontal":{"type":"boolean"},"vertical":{"type":"boolean"}},"required":["horizontal","vertical"]},"recolor":{"type":"string"},"whiteToTransparent":{"type":"boolean"},"opacity":{"type":"number","minimum":0,"maximum":1},"style":{"type":"string","enum":["color","bw","outline"]},"border":{"type":"object","properties":{"kind":{"type":"string","enum":["none","line","box","roundBox","dashed"]},"weight":{"type":"number","exclusiveMinimum":0},"color":{"type":"string"},"radius":{"type":"number"}},"required":["kind"]},"edit":{"type":"object","properties":{"sourceAssetId":{"type":"string","minLength":1},"steps":{"maxItems":200,"type":"array","items":{"oneOf":[{"type":"object","properties":{"type":{"type":"string","const":"rotate"},"dir":{"anyOf":[{"type":"number","const":1},{"type":"number","const":-1}]}},"required":["type","dir"]},{"type":"object","properties":{"type":{"type":"string","const":"flip"}},"required":["type"]},{"type":"object","properties":{"type":{"type":"string","const":"crop"},"x":{"type":"number","minimum":0,"maximum":1},"y":{"type":"number","minimum":0,"maximum":1},"w":{"type":"number","minimum":0,"maximum":1},"h":{"type":"number","minimum":0,"maximum":1}},"required":["type","x","y","w","h"]},{"type":"object","properties":{"type":{"type":"string","const":"bar"},"x":{"type":"number","minimum":0,"maximum":1},"y":{"type":"number","minimum":0,"maximum":1},"w":{"type":"number","minimum":0,"maximum":1},"h":{"type":"number","minimum":0,"maximum":1}},"required":["type","x","y","w","h"]},{"type":"object","properties":{"type":{"type":"string","const":"pixel"},"r":{"type":"number","exclusiveMinimum":0,"maximum":0.5},"pts":{"minItems":1,"maxItems":4000,"type":"array","items":{"type":"array","prefixItems":[{"type":"number"},{"type":"number"}],"items":false,"minItems":2,"maxItems":2}}},"required":["type","r","pts"]}]}},"effects":{"type":"object","propertyNames":{"type":"string","enum":["bright","contrast","vivid","pale","scan","gray","sepia","warm","cold","invert"]},"additionalProperties":{"type":"number","minimum":0,"maximum":100}}},"required":["sourceAssetId","steps","effects"]}},"required":["id","x","y","width","height","rotation","locked","type","assetId","crop","flip","whiteToTransparent","opacity","style"]},{"type":"object","properties":{"id":{"type":"string","minLength":1},"x":{"type":"number"},"y":{"type":"number"},"width":{"type":"number"},"height":{"type":"number"},"rotation":{"type":"number"},"locked":{"type":"boolean"},"groupId":{"type":"string","minLength":1},"anchors":{"type":"array","items":{"type":"object","properties":{"guideId":{"type":"string","minLength":1}},"required":["guideId"]}},"hidden":{"type":"object","properties":{"paper":{"type":"boolean"},"board":{"type":"boolean"}}},"board":{"type":"object","properties":{"movable":{"type":"boolean"},"visibleAtStart":{"type":"boolean"},"toggleOnTap":{"type":"boolean"},"variants":{"type":"object","properties":{"show":{"type":"boolean"},"count":{"type":"integer","minimum":1,"maximum":9007199254740991}},"required":["show","count"]}},"required":["movable","visibleAtStart","toggleOnTap"]},"levels":{"maxItems":3,"type":"array","items":{"type":"string","enum":["basic","standard","advanced"]}},"contentScale":{"type":"number","minimum":0.25,"maximum":4},"type":{"type":"string","const":"shape"},"kind":{"type":"string","enum":["line","arrow","arc","rect","roundRect","diamond","ellipse","polygon","star","pyramid","fractionCircle"]},"stroke":{"type":"object","properties":{"color":{"type":"string"},"weight":{"type":"number","exclusiveMinimum":0},"dash":{"type":"string","enum":["solid","dashed","dotted"]},"startCap":{"type":"string","enum":["none","arrow","dot"]},"endCap":{"type":"string","enum":["none","arrow","dot"]}},"required":["color","weight"]},"fill":{"oneOf":[{"type":"object","properties":{"kind":{"type":"string","const":"none"}},"required":["kind"]},{"type":"object","properties":{"kind":{"type":"string","const":"solid"},"color":{"type":"string"}},"required":["kind","color"]},{"type":"object","properties":{"kind":{"type":"string","const":"pattern"},"pattern":{"type":"string","enum":["hatch","cross","dots"]},"color":{"type":"string"}},"required":["kind","pattern","color"]},{"type":"object","properties":{"kind":{"type":"string","const":"grid"},"step":{"type":"number"},"color":{"type":"string"}},"required":["kind","step","color"]}]},"params":{"default":{},"type":"object","propertyNames":{"type":"string"},"additionalProperties":{"type":["number","string","boolean"]}}},"required":["id","x","y","width","height","rotation","locked","type","kind","stroke","fill"]},{"type":"object","properties":{"id":{"type":"string","minLength":1},"x":{"type":"number"},"y":{"type":"number"},"width":{"type":"number"},"height":{"type":"number"},"rotation":{"type":"number"},"locked":{"type":"boolean"},"groupId":{"type":"string","minLength":1},"anchors":{"type":"array","items":{"type":"object","properties":{"guideId":{"type":"string","minLength":1}},"required":["guideId"]}},"hidden":{"type":"object","properties":{"paper":{"type":"boolean"},"board":{"type":"boolean"}}},"board":{"type":"object","properties":{"movable":{"type":"boolean"},"visibleAtStart":{"type":"boolean"},"toggleOnTap":{"type":"boolean"},"variants":{"type":"object","properties":{"show":{"type":"boolean"},"count":{"type":"integer","minimum":1,"maximum":9007199254740991}},"required":["show","count"]}},"required":["movable","visibleAtStart","toggleOnTap"]},"levels":{"maxItems":3,"type":"array","items":{"type":"string","enum":["basic","standard","advanced"]}},"contentScale":{"type":"number","minimum":0.25,"maximum":4},"type":{"type":"string","const":"qr"},"content":{"type":"string","minLength":1},"border":{"type":"object","properties":{"kind":{"type":"string","enum":["none","line","box","roundBox","dashed"]},"weight":{"type":"number","exclusiveMinimum":0},"color":{"type":"string"},"radius":{"type":"number"}},"required":["kind"]}},"required":["id","x","y","width","height","rotation","locked","type","content"]},{"type":"object","properties":{"id":{"type":"string","minLength":1},"x":{"type":"number"},"y":{"type":"number"},"width":{"type":"number"},"height":{"type":"number"},"rotation":{"type":"number"},"locked":{"type":"boolean"},"groupId":{"type":"string","minLength":1},"anchors":{"type":"array","items":{"type":"object","properties":{"guideId":{"type":"string","minLength":1}},"required":["guideId"]}},"hidden":{"type":"object","properties":{"paper":{"type":"boolean"},"board":{"type":"boolean"}}},"board":{"type":"object","properties":{"movable":{"type":"boolean"},"visibleAtStart":{"type":"boolean"},"toggleOnTap":{"type":"boolean"},"variants":{"type":"object","properties":{"show":{"type":"boolean"},"count":{"type":"integer","minimum":1,"maximum":9007199254740991}},"required":["show","count"]}},"required":["movable","visibleAtStart","toggleOnTap"]},"levels":{"maxItems":3,"type":"array","items":{"type":"string","enum":["basic","standard","advanced"]}},"contentScale":{"type":"number","minimum":0.25,"maximum":4},"type":{"type":"string","const":"chart"},"kind":{"type":"string","enum":["bar","column","pie"]},"points":{"type":"array","items":{"type":"object","properties":{"value":{"type":"number"},"label":{"type":"string"},"color":{"type":"string"}},"required":["value","label"]}},"axes":{"type":"object","properties":{"showX":{"type":"boolean"},"showY":{"type":"boolean"},"step":{"type":"number","exclusiveMinimum":0},"maxValue":{"type":"number"},"xLabel":{"type":"string"},"yLabel":{"type":"string"}},"required":["showX","showY"]},"legend":{"default":false,"type":"boolean"},"font":{"type":"object","properties":{"family":{"type":"string","enum":["playwrite-de-va","playwrite-de-la","playwrite-de-sas","playwrite-de-grund","playwrite-at","grundschrift","gruschudru-basic","fibel-nord","andika","atkinson","abeezee","opendyslexic"]},"weight":{"anyOf":[{"type":"number","const":400},{"type":"number","const":700}]},"italic":{"type":"boolean"}},"required":["family"]},"fontSize":{"type":"number","exclusiveMinimum":0}},"required":["id","x","y","width","height","rotation","locked","type","kind","points"]},{"type":"object","properties":{"id":{"type":"string","minLength":1},"x":{"type":"number"},"y":{"type":"number"},"width":{"type":"number"},"height":{"type":"number"},"rotation":{"type":"number"},"locked":{"type":"boolean"},"groupId":{"type":"string","minLength":1},"anchors":{"type":"array","items":{"type":"object","properties":{"guideId":{"type":"string","minLength":1}},"required":["guideId"]}},"hidden":{"type":"object","properties":{"paper":{"type":"boolean"},"board":{"type":"boolean"}}},"board":{"type":"object","properties":{"movable":{"type":"boolean"},"visibleAtStart":{"type":"boolean"},"toggleOnTap":{"type":"boolean"},"variants":{"type":"object","properties":{"show":{"type":"boolean"},"count":{"type":"integer","minimum":1,"maximum":9007199254740991}},"required":["show","count"]}},"required":["movable","visibleAtStart","toggleOnTap"]},"levels":{"maxItems":3,"type":"array","items":{"type":"string","enum":["basic","standard","advanced"]}},"contentScale":{"type":"number","minimum":0.25,"maximum":4},"type":{"type":"string","const":"formula"},"source":{"type":"string"},"fontSize":{"type":"number","exclusiveMinimum":0}},"required":["id","x","y","width","height","rotation","locked","type","source","fontSize"]},{"type":"object","properties":{"id":{"type":"string","minLength":1},"x":{"type":"number"},"y":{"type":"number"},"width":{"type":"number"},"height":{"type":"number"},"rotation":{"type":"number"},"locked":{"type":"boolean"},"groupId":{"type":"string","minLength":1},"anchors":{"type":"array","items":{"type":"object","properties":{"guideId":{"type":"string","minLength":1}},"required":["guideId"]}},"hidden":{"type":"object","properties":{"paper":{"type":"boolean"},"board":{"type":"boolean"}}},"board":{"type":"object","properties":{"movable":{"type":"boolean"},"visibleAtStart":{"type":"boolean"},"toggleOnTap":{"type":"boolean"},"variants":{"type":"object","properties":{"show":{"type":"boolean"},"count":{"type":"integer","minimum":1,"maximum":9007199254740991}},"required":["show","count"]}},"required":["movable","visibleAtStart","toggleOnTap"]},"levels":{"maxItems":3,"type":"array","items":{"type":"string","enum":["basic","standard","advanced"]}},"contentScale":{"type":"number","minimum":0.25,"maximum":4},"type":{"type":"string","const":"grid"},"cellWidth":{"type":"number"},"cellHeight":{"type":"number"},"display":{"type":"string","enum":["squares","circles","octagons","dots","iso"]},"cells":{"default":[],"type":"array","items":{"type":"object","properties":{"row":{"type":"integer","minimum":0,"maximum":9007199254740991},"col":{"type":"integer","minimum":0,"maximum":9007199254740991},"state":{"type":"string","enum":["empty","filled","crossed"]},"color":{"type":"string"},"label":{"type":"string"}},"required":["row","col","state"]}},"stroke":{"type":"object","properties":{"color":{"type":"string"},"weight":{"type":"number","exclusiveMinimum":0},"dash":{"type":"string","enum":["solid","dashed","dotted"]},"startCap":{"type":"string","enum":["none","arrow","dot"]},"endCap":{"type":"string","enum":["none","arrow","dot"]}},"required":["color","weight"]},"cols":{"type":"integer","minimum":1,"maximum":9007199254740991},"rows":{"type":"integer","minimum":1,"maximum":9007199254740991},"thickBorder":{"type":"boolean"},"solutionRule":{"type":"string","enum":["none","single","double"]},"cellColor":{"type":"string"},"narrowColumns":{"type":"array","items":{"type":"integer","minimum":0,"maximum":9007199254740991}},"font":{"type":"object","properties":{"family":{"type":"string","enum":["playwrite-de-va","playwrite-de-la","playwrite-de-sas","playwrite-de-grund","playwrite-at","grundschrift","gruschudru-basic","fibel-nord","andika","atkinson","abeezee","opendyslexic"]},"weight":{"anyOf":[{"type":"number","const":400},{"type":"number","const":700}]},"italic":{"type":"boolean"}},"required":["family"]},"fontSize":{"type":"number","exclusiveMinimum":0}},"required":["id","x","y","width","height","rotation","locked","type","cellWidth","cellHeight","display"]},{"type":"object","properties":{"id":{"type":"string","minLength":1},"x":{"type":"number"},"y":{"type":"number"},"width":{"type":"number"},"height":{"type":"number"},"rotation":{"type":"number"},"locked":{"type":"boolean"},"groupId":{"type":"string","minLength":1},"anchors":{"type":"array","items":{"type":"object","properties":{"guideId":{"type":"string","minLength":1}},"required":["guideId"]}},"hidden":{"type":"object","properties":{"paper":{"type":"boolean"},"board":{"type":"boolean"}}},"board":{"type":"object","properties":{"movable":{"type":"boolean"},"visibleAtStart":{"type":"boolean"},"toggleOnTap":{"type":"boolean"},"variants":{"type":"object","properties":{"show":{"type":"boolean"},"count":{"type":"integer","minimum":1,"maximum":9007199254740991}},"required":["show","count"]}},"required":["movable","visibleAtStart","toggleOnTap"]},"levels":{"maxItems":3,"type":"array","items":{"type":"string","enum":["basic","standard","advanced"]}},"contentScale":{"type":"number","minimum":0.25,"maximum":4},"type":{"type":"string","const":"task"},"kind":{"type":"string","enum":["numberWall","numberHouse","numberTriangle","magicSquare","arrowChain","operatorWheel","calcWheel","decomposition","operations","comparison","arithmeticTable","multiplicationGrid","writtenMethod","partialWrittenMethod","numberLine","numberChain","tenFrame","twentyFrame","hundredFrame","hundredChart","clock","geoboard","wordProblem","placeValueTable","money","baseTenBlocks","trueFalse","multipleChoice","matching","crossword","syllablePuzzle","phonicsTable","calcLine","abacus","discoveryPacket","gridPattern","readColor","syllableCarpet","sentencePuzzle","gapWords","abcOrder","pictureWrite","wordPictureMatch"]},"mode":{"type":"string","enum":["generated","manual"]},"config":{"anyOf":[{"type":"object","properties":{"range":{"type":"object","properties":{"min":{"type":"integer","minimum":-9007199254740991,"maximum":9007199254740991},"max":{"type":"integer","minimum":-9007199254740991,"maximum":9007199254740991}},"required":["min","max"]},"taskType":{"type":"string","minLength":1},"allowZero":{"type":"boolean"},"patterns":{"type":"object","propertyNames":{"type":"string"},"additionalProperties":{"type":"string","pattern":"^[0-9x]+$"}},"levels":{"type":"integer","minimum":2,"maximum":6},"operation":{"type":"string","enum":["add","mul"]}},"required":["range","taskType","levels","operation"]},{"type":"object","properties":{"range":{"type":"object","properties":{"min":{"type":"integer","minimum":-9007199254740991,"maximum":9007199254740991},"max":{"type":"integer","minimum":-9007199254740991,"maximum":9007199254740991}},"required":["min","max"]},"taskType":{"type":"string","minLength":1},"allowZero":{"type":"boolean"},"patterns":{"type":"object","propertyNames":{"type":"string"},"additionalProperties":{"type":"string","pattern":"^[0-9x]+$"}},"floors":{"type":"integer","minimum":1,"maximum":12}},"required":["range","taskType","floors"]},{"type":"object","properties":{"range":{"type":"object","properties":{"min":{"type":"integer","minimum":-9007199254740991,"maximum":9007199254740991},"max":{"type":"integer","minimum":-9007199254740991,"maximum":9007199254740991}},"required":["min","max"]},"taskType":{"type":"string","minLength":1},"allowZero":{"type":"boolean"},"patterns":{"type":"object","propertyNames":{"type":"string"},"additionalProperties":{"type":"string","pattern":"^[0-9x]+$"}},"operations":{"minItems":1,"type":"array","items":{"type":"string","enum":["add","sub","mul","div"]}},"strategy":{"type":"string","enum":["none","analogy","inverse","swap","neighbour"]},"crossing":{"type":"object","properties":{"tens":{"type":"string","enum":["with","without","any"]},"hundreds":{"type":"string","enum":["with","without","any"]},"thousands":{"type":"string","enum":["with","without","any"]}}},"timesTables":{"type":"array","items":{"type":"integer","minimum":1,"maximum":20}},"remainder":{"type":"boolean"}},"required":["range","taskType","operations"]},{"type":"object","properties":{"range":{"type":"object","properties":{"min":{"type":"integer","minimum":-9007199254740991,"maximum":9007199254740991},"max":{"type":"integer","minimum":-9007199254740991,"maximum":9007199254740991}},"required":["min","max"]},"taskType":{"type":"string","minLength":1},"allowZero":{"type":"boolean"},"patterns":{"type":"object","propertyNames":{"type":"string"},"additionalProperties":{"type":"string","pattern":"^[0-9x]+$"}},"operation":{"type":"string","enum":["add","sub","mul","div"]},"operands":{"type":"integer","minimum":2,"maximum":5},"carry":{"type":"boolean"},"subtractionMethod":{"type":"string","enum":["complement","borrow","bavarian"]},"remainder":{"type":"boolean"}},"required":["range","taskType","operation","operands","carry"]},{"type":"object","properties":{"range":{"type":"object","properties":{"min":{"type":"integer","minimum":-9007199254740991,"maximum":9007199254740991},"max":{"type":"integer","minimum":-9007199254740991,"maximum":9007199254740991}},"required":["min","max"]},"taskType":{"type":"string","minLength":1},"allowZero":{"type":"boolean"},"patterns":{"type":"object","propertyNames":{"type":"string"},"additionalProperties":{"type":"string","pattern":"^[0-9x]+$"}},"given":{"type":"string","enum":["hands","text"]},"restrict":{"type":"string","enum":["full","half","quarter","5min","any"]},"twoTimes":{"type":"boolean"}},"required":["range","taskType","given","restrict","twoTimes"]},{"type":"object","properties":{"range":{"type":"object","properties":{"min":{"type":"integer","minimum":-9007199254740991,"maximum":9007199254740991},"max":{"type":"integer","minimum":-9007199254740991,"maximum":9007199254740991}},"required":["min","max"]},"taskType":{"type":"string","minLength":1},"allowZero":{"type":"boolean"},"patterns":{"type":"object","propertyNames":{"type":"string"},"additionalProperties":{"type":"string","pattern":"^[0-9x]+$"}},"operations":{"minItems":1,"type":"array","items":{"type":"string","enum":["add","sub"]}},"strategy":{"type":"string","enum":["stepwise","tensStop","compensate","complement"]},"arcs":{"type":"string","enum":["given","empty"]},"second":{"type":"string","enum":["units","tensUnits","hundredsTensUnits"]},"crossing":{"type":"object","properties":{"tens":{"type":"string","enum":["with","without","any"]},"hundreds":{"type":"string","enum":["with","without","any"]}}}},"required":["range","taskType"],"additionalProperties":{}},{"type":"object","properties":{"range":{"type":"object","properties":{"min":{"type":"integer","minimum":-9007199254740991,"maximum":9007199254740991},"max":{"type":"integer","minimum":-9007199254740991,"maximum":9007199254740991}},"required":["min","max"]},"taskType":{"type":"string","minLength":1},"allowZero":{"type":"boolean"},"patterns":{"type":"object","propertyNames":{"type":"string"},"additionalProperties":{"type":"string","pattern":"^[0-9x]+$"}}},"required":["range","taskType"],"additionalProperties":{}}]},"generator":{"type":"object","properties":{"version":{"type":"string","pattern":"^[a-zA-Z][a-zA-Z0-9]*@\\d+\\.\\d+\\.\\d+$"},"reseed":{"type":"integer","minimum":0,"maximum":9007199254740991}},"required":["version","reseed"]},"resolved":{"default":[],"type":"array","items":{"type":"object","properties":{"slot":{"type":"string","minLength":1},"value":{"type":["string","number","null"]},"role":{"type":"string","enum":["given","solution","blank"]},"style":{"type":"object","properties":{"fill":{"type":"string"},"border":{"type":"string","enum":["none","line","box"]}}},"distractors":{"type":"array","items":{"type":["string","number"]}}},"required":["slot","value","role"]}},"display":{"type":"object","properties":{"cellWidth":{"type":"number"},"cellHeight":{"type":"number"},"gap":{"type":"number"},"showOperators":{"type":"boolean"},"placeholder":{"type":"string","enum":["box","line","none"]}},"additionalProperties":{}},"font":{"type":"object","properties":{"family":{"type":"string","enum":["playwrite-de-va","playwrite-de-la","playwrite-de-sas","playwrite-de-grund","playwrite-at","grundschrift","gruschudru-basic","fibel-nord","andika","atkinson","abeezee","opendyslexic"]},"weight":{"anyOf":[{"type":"number","const":400},{"type":"number","const":700}]},"italic":{"type":"boolean"}},"required":["family"]},"fontSize":{"type":"number","exclusiveMinimum":0}},"required":["id","x","y","width","height","rotation","locked","type","kind","mode","config","generator"]},{"type":"object","properties":{"id":{"type":"string","minLength":1},"x":{"type":"number"},"y":{"type":"number"},"width":{"type":"number"},"height":{"type":"number"},"rotation":{"type":"number"},"locked":{"type":"boolean"},"groupId":{"type":"string","minLength":1},"anchors":{"type":"array","items":{"type":"object","properties":{"guideId":{"type":"string","minLength":1}},"required":["guideId"]}},"hidden":{"type":"object","properties":{"paper":{"type":"boolean"},"board":{"type":"boolean"}}},"board":{"type":"object","properties":{"movable":{"type":"boolean"},"visibleAtStart":{"type":"boolean"},"toggleOnTap":{"type":"boolean"},"variants":{"type":"object","properties":{"show":{"type":"boolean"},"count":{"type":"integer","minimum":1,"maximum":9007199254740991}},"required":["show","count"]}},"required":["movable","visibleAtStart","toggleOnTap"]},"levels":{"maxItems":3,"type":"array","items":{"type":"string","enum":["basic","standard","advanced"]}},"contentScale":{"type":"number","minimum":0.25,"maximum":4},"type":{"type":"string","const":"solutionText"},"answer":{"type":"string"},"accept":{"type":"array","items":{"type":"string"}},"caseSensitive":{"type":"boolean"},"distractors":{"default":[],"type":"array","items":{"type":"string"}},"frame":{"type":"string","enum":["underline","box","none"]},"equalWidthOnPage":{"type":"boolean"},"font":{"type":"object","properties":{"family":{"type":"string","enum":["playwrite-de-va","playwrite-de-la","playwrite-de-sas","playwrite-de-grund","playwrite-at","grundschrift","gruschudru-basic","fibel-nord","andika","atkinson","abeezee","opendyslexic"]},"weight":{"anyOf":[{"type":"number","const":400},{"type":"number","const":700}]},"italic":{"type":"boolean"}},"required":["family"]},"fontSize":{"type":"number","exclusiveMinimum":0}},"required":["id","x","y","width","height","rotation","locked","type","answer","frame","equalWidthOnPage"]},{"type":"object","properties":{"id":{"type":"string","minLength":1},"x":{"type":"number"},"y":{"type":"number"},"width":{"type":"number"},"height":{"type":"number"},"rotation":{"type":"number"},"locked":{"type":"boolean"},"groupId":{"type":"string","minLength":1},"anchors":{"type":"array","items":{"type":"object","properties":{"guideId":{"type":"string","minLength":1}},"required":["guideId"]}},"hidden":{"type":"object","properties":{"paper":{"type":"boolean"},"board":{"type":"boolean"}}},"board":{"type":"object","properties":{"movable":{"type":"boolean"},"visibleAtStart":{"type":"boolean"},"toggleOnTap":{"type":"boolean"},"variants":{"type":"object","properties":{"show":{"type":"boolean"},"count":{"type":"integer","minimum":1,"maximum":9007199254740991}},"required":["show","count"]}},"required":["movable","visibleAtStart","toggleOnTap"]},"levels":{"maxItems":3,"type":"array","items":{"type":"string","enum":["basic","standard","advanced"]}},"contentScale":{"type":"number","minimum":0.25,"maximum":4},"type":{"type":"string","const":"solutionImage"},"correctAssetId":{"type":"string"},"distractorAssetIds":{"default":[],"type":"array","items":{"type":"string","minLength":1}},"reseed":{"type":"integer","minimum":0,"maximum":9007199254740991}},"required":["id","x","y","width","height","rotation","locked","type","correctAssetId"]},{"type":"object","properties":{"id":{"type":"string","minLength":1},"x":{"type":"number"},"y":{"type":"number"},"width":{"type":"number"},"height":{"type":"number"},"rotation":{"type":"number"},"locked":{"type":"boolean"},"groupId":{"type":"string","minLength":1},"anchors":{"type":"array","items":{"type":"object","properties":{"guideId":{"type":"string","minLength":1}},"required":["guideId"]}},"hidden":{"type":"object","properties":{"paper":{"type":"boolean"},"board":{"type":"boolean"}}},"board":{"type":"object","properties":{"movable":{"type":"boolean"},"visibleAtStart":{"type":"boolean"},"toggleOnTap":{"type":"boolean"},"variants":{"type":"object","properties":{"show":{"type":"boolean"},"count":{"type":"integer","minimum":1,"maximum":9007199254740991}},"required":["show","count"]}},"required":["movable","visibleAtStart","toggleOnTap"]},"levels":{"maxItems":3,"type":"array","items":{"type":"string","enum":["basic","standard","advanced"]}},"contentScale":{"type":"number","minimum":0.25,"maximum":4},"type":{"type":"string","const":"selfCheck"},"linkedItemIds":{"default":[],"type":"array","items":{"type":"string","minLength":1}},"motif":{"type":"string","enum":["snake","car","hedgehog","rect"]},"distractorCount":{"type":"integer","minimum":0,"maximum":9007199254740991},"reseed":{"type":"integer","minimum":0,"maximum":9007199254740991}},"required":["id","x","y","width","height","rotation","locked","type","motif","distractorCount","reseed"]},{"type":"object","properties":{"id":{"type":"string","minLength":1},"x":{"type":"number"},"y":{"type":"number"},"width":{"type":"number"},"height":{"type":"number"},"rotation":{"type":"number"},"locked":{"type":"boolean"},"groupId":{"type":"string","minLength":1},"anchors":{"type":"array","items":{"type":"object","properties":{"guideId":{"type":"string","minLength":1}},"required":["guideId"]}},"hidden":{"type":"object","properties":{"paper":{"type":"boolean"},"board":{"type":"boolean"}}},"board":{"type":"object","properties":{"movable":{"type":"boolean"},"visibleAtStart":{"type":"boolean"},"toggleOnTap":{"type":"boolean"},"variants":{"type":"object","properties":{"show":{"type":"boolean"},"count":{"type":"integer","minimum":1,"maximum":9007199254740991}},"required":["show","count"]}},"required":["movable","visibleAtStart","toggleOnTap"]},"levels":{"maxItems":3,"type":"array","items":{"type":"string","enum":["basic","standard","advanced"]}},"contentScale":{"type":"number","minimum":0.25,"maximum":4},"type":{"type":"string","const":"wordSearch"},"cols":{"type":"integer","minimum":2,"maximum":9007199254740991},"rows":{"type":"integer","minimum":2,"maximum":9007199254740991},"difficulty":{"type":"string","enum":["easy","medium","hard"]},"words":{"type":"array","items":{"type":"string","minLength":1}},"umlauts":{"type":"string","enum":["keep","expand"]},"case":{"type":"string","enum":["upper","lower","keep"]},"appendWords":{"type":"boolean"},"highlightFirst":{"type":"boolean"},"reseed":{"type":"integer","minimum":0,"maximum":9007199254740991},"font":{"type":"object","properties":{"family":{"type":"string","enum":["playwrite-de-va","playwrite-de-la","playwrite-de-sas","playwrite-de-grund","playwrite-at","grundschrift","gruschudru-basic","fibel-nord","andika","atkinson","abeezee","opendyslexic"]},"weight":{"anyOf":[{"type":"number","const":400},{"type":"number","const":700}]},"italic":{"type":"boolean"}},"required":["family"]},"fontSize":{"type":"number","exclusiveMinimum":0}},"required":["id","x","y","width","height","rotation","locked","type","cols","rows","difficulty","words","umlauts","case","appendWords","highlightFirst","reseed"]},{"type":"object","properties":{"id":{"type":"string","minLength":1},"x":{"type":"number"},"y":{"type":"number"},"width":{"type":"number"},"height":{"type":"number"},"rotation":{"type":"number"},"locked":{"type":"boolean"},"groupId":{"type":"string","minLength":1},"anchors":{"type":"array","items":{"type":"object","properties":{"guideId":{"type":"string","minLength":1}},"required":["guideId"]}},"hidden":{"type":"object","properties":{"paper":{"type":"boolean"},"board":{"type":"boolean"}}},"board":{"type":"object","properties":{"movable":{"type":"boolean"},"visibleAtStart":{"type":"boolean"},"toggleOnTap":{"type":"boolean"},"variants":{"type":"object","properties":{"show":{"type":"boolean"},"count":{"type":"integer","minimum":1,"maximum":9007199254740991}},"required":["show","count"]}},"required":["movable","visibleAtStart","toggleOnTap"]},"levels":{"maxItems":3,"type":"array","items":{"type":"string","enum":["basic","standard","advanced"]}},"contentScale":{"type":"number","minimum":0.25,"maximum":4},"type":{"type":"string","const":"letterCloud"},"text":{"type":"string","minLength":1},"motif":{"type":"string"},"highlightFirst":{"type":"boolean"},"colorVariant":{"type":"string","enum":["none","syllables","random"]},"reseed":{"default":0,"type":"integer","minimum":0,"maximum":9007199254740991},"font":{"type":"object","properties":{"family":{"type":"string","enum":["playwrite-de-va","playwrite-de-la","playwrite-de-sas","playwrite-de-grund","playwrite-at","grundschrift","gruschudru-basic","fibel-nord","andika","atkinson","abeezee","opendyslexic"]},"weight":{"anyOf":[{"type":"number","const":400},{"type":"number","const":700}]},"italic":{"type":"boolean"}},"required":["family"]},"fontSize":{"type":"number","exclusiveMinimum":0}},"required":["id","x","y","width","height","rotation","locked","type","text","highlightFirst","colorVariant"]},{"type":"object","properties":{"id":{"type":"string","minLength":1},"x":{"type":"number"},"y":{"type":"number"},"width":{"type":"number"},"height":{"type":"number"},"rotation":{"type":"number"},"locked":{"type":"boolean"},"groupId":{"type":"string","minLength":1},"anchors":{"type":"array","items":{"type":"object","properties":{"guideId":{"type":"string","minLength":1}},"required":["guideId"]}},"hidden":{"type":"object","properties":{"paper":{"type":"boolean"},"board":{"type":"boolean"}}},"board":{"type":"object","properties":{"movable":{"type":"boolean"},"visibleAtStart":{"type":"boolean"},"toggleOnTap":{"type":"boolean"},"variants":{"type":"object","properties":{"show":{"type":"boolean"},"count":{"type":"integer","minimum":1,"maximum":9007199254740991}},"required":["show","count"]}},"required":["movable","visibleAtStart","toggleOnTap"]},"levels":{"maxItems":3,"type":"array","items":{"type":"string","enum":["basic","standard","advanced"]}},"contentScale":{"type":"number","minimum":0.25,"maximum":4},"type":{"type":"string","const":"pictogram"},"symbol":{"type":"string","enum":["single","partner","group","circleTime","present","quiet","read","write","paint","cut","glue","listen","speak","think","check","tick","underline","encircle","connect","calculate","lay","point","lookup","computer","ruler","eraser","pencils","notebook","book","dictionary","abacus","dice","counters","tablet","headphones","time","tip","extra","homework"]},"label":{"type":"string"},"color":{"type":"string"},"background":{"type":"string"}},"required":["id","x","y","width","height","rotation","locked","type","symbol"]}]}},"guides":{"type":"array","items":{"type":"object","properties":{"id":{"type":"string","minLength":1},"axis":{"type":"string","enum":["horizontal","vertical"]},"position":{"type":"number"},"printable":{"type":"boolean"}},"required":["id","axis","position","printable"]}},"teacherNote":{"type":"object","properties":{"type":{"type":"string","const":"doc"},"content":{"type":"array","items":{"$ref":"#/$defs/__schema0"}}},"required":["type","content"]}},"required":["id"]}},"groups":{"default":{},"type":"object","propertyNames":{"type":"string","minLength":1},"additionalProperties":{"type":"object","properties":{"id":{"type":"string","minLength":1},"memberIds":{"minItems":1,"type":"array","items":{"type":"string","minLength":1}},"board":{"type":"object","properties":{"movable":{"type":"boolean"},"visibleAtStart":{"type":"boolean"},"toggleOnTap":{"type":"boolean"},"variants":{"type":"object","properties":{"show":{"type":"boolean"},"count":{"type":"integer","minimum":1,"maximum":9007199254740991}},"required":["show","count"]}},"required":["movable","visibleAtStart","toggleOnTap"]}},"required":["id","memberIds"]}},"seed":{"type":"integer","minimum":0,"maximum":9007199254740991},"language":{"type":"object","properties":{"syllableOverrides":{"default":{},"type":"object","propertyNames":{"type":"string"},"additionalProperties":{"type":"string"}}}}},"required":["schemaVersion","id","meta","setup","styles","pages","seed","language"],"$defs":{"__schema0":{"anyOf":[{"type":"object","properties":{"type":{"type":"string","const":"text"},"text":{"type":"string"},"marks":{"type":"array","items":{"oneOf":[{"type":"object","properties":{"type":{"type":"string","const":"bold"}},"required":["type"]},{"type":"object","properties":{"type":{"type":"string","const":"italic"}},"required":["type"]},{"type":"object","properties":{"type":{"type":"string","const":"underline"}},"required":["type"]},{"type":"object","properties":{"type":{"type":"string","const":"font"},"attrs":{"type":"object","properties":{"family":{"type":"string","enum":["playwrite-de-va","playwrite-de-la","playwrite-de-sas","playwrite-de-grund","playwrite-at","grundschrift","gruschudru-basic","fibel-nord","andika","atkinson","abeezee","opendyslexic"]},"weight":{"anyOf":[{"type":"number","const":400},{"type":"number","const":700}]},"italic":{"type":"boolean"}},"required":["family"]}},"required":["type","attrs"]},{"type":"object","properties":{"type":{"type":"string","const":"size"},"attrs":{"type":"object","properties":{"pt":{"type":"number","exclusiveMinimum":0}},"required":["pt"]}},"required":["type","attrs"]},{"type":"object","properties":{"type":{"type":"string","const":"color"},"attrs":{"type":"object","properties":{"color":{"type":"string"}},"required":["color"]}},"required":["type","attrs"]},{"type":"object","properties":{"type":{"type":"string","const":"spacing"},"attrs":{"type":"object","properties":{"letter":{"type":"number"}},"required":["letter"]}},"required":["type","attrs"]},{"type":"object","properties":{"type":{"type":"string","const":"gap"},"attrs":{"type":"object","properties":{"id":{"type":"string","minLength":1},"length":{"type":"number"}},"required":["id"]}},"required":["type","attrs"]},{"type":"object","properties":{"type":{"type":"string","const":"solution"}},"required":["type"]}]}}},"required":["type","text"]},{"type":"object","properties":{"type":{"type":"string","const":"hardBreak"}},"required":["type"]},{"type":"object","properties":{"type":{"type":"string","enum":["paragraph","bulletList","orderedList","listItem"]},"attrs":{"type":"object","properties":{"align":{"anyOf":[{"type":"string","enum":["left","center","right","justify"]},{"type":"null"}]},"indent":{"anyOf":[{"type":"integer","minimum":0,"maximum":8},{"type":"null"}]}},"additionalProperties":{}},"content":{"type":"array","items":{"$ref":"#/$defs/__schema0"}}},"required":["type"]}]}}}
```
