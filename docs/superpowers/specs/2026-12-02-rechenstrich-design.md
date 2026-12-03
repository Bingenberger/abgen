# Rechenstrich – Entwurf

Stand: 2. Dezember 2026 · Zweig `rechenstrich`

## Worum es geht

Lehrkräfte wollen Arbeitsblätter mit dem **Rechenstrich** (leerer Zahlenstrahl ohne
Skala) erzeugen, inklusive Sprungbögen mit Pfeilen und Aufgabengenerator. Der
Rechenstrich ist das zentrale Werkzeug für halbschriftliches Plus- und
Minusrechnen bis 100 und 1000: Kinder machen ihren Rechenweg sichtbar. abgen hat
bisher nur einen Zahlenstrahl mit Skala, das ist didaktisch etwas anderes.

Gedruckt wird auf Papier; die Kinder schreiben und zeichnen mit dem Stift.

## Ziele

- Neue Aufgabenart **„Rechenstrich“** im Katalog (Mathe, neben „Zahlenstrahl“).
- Generator für **Plus und Minus** in den Zahlenräumen bis **20, 100, 1000**, mit
  oder ohne Zehnerübergang.
- Vier **Rechenwege** (Beispiele 47 + 38 und 83 − 47):

  | Rechenweg                                              | Plus                        | Minus                                    |
  | ------------------------------------------------------ | --------------------------- | ---------------------------------------- |
  | Schrittweise (erst Hunderter, dann Zehner, dann Einer) | 47 →+30→ 77 →+8→ 85         | 83 →−40→ 43 →−7→ 36                      |
  | Zehnerstopp (Einer in zwei Schritten über den Zehner)  | 47 →+30→ 77 →+3→ 80 →+5→ 85 | 83 →−40→ 43 →−3→ 40 →−4→ 36              |
  | Hilfsaufgabe (runden und ausgleichen)                  | 47 →+40→ 87 →−2→ 85         | 83 →−50→ 33 →+3→ 36                      |
  | Ergänzen (nur Minus)                                   | –                           | 47 →+3→ 50 →+30→ 80 →+3→ 83, Ergebnis 36 |

- **Zwei Darstellungen, je Feld wählbar** (vom Nutzer gewählt, Variante „C“):
  - **Bögen vorgegeben:** Startzahl, Bögen mit Pfeilspitze und Sprungbeschriftung
    (+30, +8) stehen da; die Kinder tragen Zwischenstationen und Ergebnis ein.
  - **Leerer Strich:** nur Aufgabe und Strich; die Kinder zeichnen selbst.
- **Lösungsblatt** zeigt immer den ganzen Weg (Bögen, Sprünge, Stationen, Ergebnis)
  in Lösungsfarbe. Beim leeren Strich steht darunter einmal je Feld „Auch andere
  Wege sind richtig.“
- Ein Feld enthält **mehrere Rechenstriche untereinander**; die Anzahl ergibt sich
  wie bei den Rechenpäckchen aus der Feldhöhe (`fitCount`), „Höchstzahl Aufgaben“
  in den Eigenschaften gilt auch hier.
- Alles, was Aufgaben in abgen schon können, gilt mit: Würfeln (Feld und Blatt),
  Lösungsblatt, Selbstkontrolle, Lerngruppen, „Größe“ in % (contentScale),
  handgezeichneter Stil, Druck/PDF.

## Nicht-Ziele

- Mal und Geteilt am Rechenstrich (ausdrücklich nicht gebraucht).
- Skala oder maßstäbliche Abstände (das ist der Zahlenstrahl).
- Mehrere Rechenwege für dieselbe Aufgabe nebeneinander.
- Interaktives Zeichnen oder Prüfen der Kinderzeichnung.
- Änderungen am bestehenden Zahlenstrahl.

## Anti-Ziele (wäre trotz Funktion ein Fehlschlag)

- Bögen exakt maßstäblich – wirkt wie ein Zahlenstrahl und verleitet zum Abzählen.
- Lösungsblatt, das beim leeren Strich nur einen Weg als „richtig“ suggeriert.
- Aufgaben, bei denen der gewählte Rechenweg didaktisch nicht passt (z. B.
  Hilfsaufgabe bei 47 + 32).

## Vorgehen (Ansätze)

- **A – eigene Aufgabenart `calcLine` (gewählt).** Fügt sich in Generator-Register,
  Katalog, Eigenschaften und Lösungslogik ein; alle Aufgabenfunktionen kommen mit.
- B – Zahlenstrahl um „ohne Skala“ erweitern: verworfen, weil der Zahlenstrahl in
  gleichabständigen Strichen denkt und alte Blätter unverändert bleiben müssen.
- C – freies Zeichenfeld ohne Generator: verworfen, der Generator ist der Kern
  des Wunsches.

## Entscheidungen zum Wie

### Modell (`packages/model/src/task.ts`)

- `TASK_KINDS` bekommt `'calcLine'` (am Ende, abwärtskompatibel).
- Konfiguration `calcLineConfigSchema`:
  - Basis (`range`, `taskType`, `allowZero`, `patterns`).
  - `operations: ('add' | 'sub')[]` (mindestens eins).
  - `strategy: 'stepwise' | 'tensStop' | 'compensate' | 'complement'`.
  - `arcs: 'given' | 'empty'`.
  - `crossing: { tens?, hundreds? }` mit `'with' | 'without' | 'any'` wie bei
    `operationsConfigSchema`.
  - `second: 'units' | 'tensUnits' | 'hundredsTensUnits'` (zweite Zahl E, ZE, HZE;
    erlaubte Werte je Zahlenraum siehe Aufgabenformen).
  - `taskType`: `'fill'` (einziger Wert vorerst; Rollen ergeben sich aus `arcs`).
- Vorgabe beim Einfügen: bis 100, Plus, schrittweise, Bögen vorgegeben,
  Zehnerübergang „mit“, Feld 170 × 66 mm (drei Striche).

### Generator (`packages/generators`)

- Neuer Generator `calcLineGenerator` (Version `1.0.0`), registriert in
  `tasks.ts` und `AVAILABLE_KINDS`.
- Aufgaben je Zeile `r{i}`; Slots:
  - `r{i}.a`, `r{i}.op` (`+`/`−`), `r{i}.b`, `r{i}.result` – die Gleichung links.
  - `r{i}.s{k}` – Stationen auf dem Strich, `s0` ist die Startzahl, die letzte
    Station das Ende des Wegs.
  - `r{i}.j{k}` – Sprung von `s{k}` nach `s{k+1}`; Wert ist die Beschriftung
    (`+30`, `−7`).
- Rollen:
  - `a`, `op`, `b` immer `given`; `result` immer `solution`.
  - Bögen vorgegeben: `s0` und alle `j{k}` `given`, übrige Stationen `solution`.
  - Leerer Strich: alle `s{k}` und `j{k}` `solution` (erscheinen nur im
    Lösungsblatt).
- Wege:
  - **Schrittweise:** je Stelle des zweiten Operanden ein Sprung, von groß nach
    klein, Stellen mit Ziffer 0 entfallen (47 + 30 → ein Sprung).
  - **Zehnerstopp:** wie schrittweise, aber ein Einersprung über einen Zehner wird
    am Zehner geteilt (+8 von 77 → +3, +5). Ohne Übergang gleich wie schrittweise.
  - **Hilfsaufgabe:** zweiter Operand wird auf den nächsten Zehner gerundet und
    ausgeglichen (+38 → +40, −2; −47 → −50, +3). Der Generator zieht nur Aufgaben,
    deren zweiter Operand auf **7, 8 oder 9** endet (bei Hundertern entsprechend
    der Einerstelle); sonst passt der Weg nicht (Anti-Ziel).
  - **Ergänzen:** nur für Minus. Der Strich beginnt beim Subtrahenden und springt
    zum Minuenden: bis zum nächsten Zehner, dann Zehner, dann den Rest. Das
    Ergebnis ist die Summe der Sprünge. Der Generator zieht nur Aufgaben, deren
    Unterschied höchstens ein Viertel des Zahlenraums ist (bis 100: ≤ 25, bis 1000:
    ≤ 250, bis 20: ≤ 5) – Ergänzen ist dort der naheliegende Weg.
- Plus und Minus gemischt mit „Ergänzen“: Plusaufgaben werden schrittweise gelöst.
  Nur Plus mit „Ergänzen“ ist eine Warnung in `validate` und wird in den
  Eigenschaften gar nicht angeboten.
- **Aufgabenformen** (mit der Lehrkraft abgestimmt; jeder Weg hat mindestens zwei
  Sprünge, Aufgaben mit nur einem Bogen werden nicht gezogen):

  | Zahlenraum | Form (Einstellung „Zweite Zahl“)          | Wege                                |
  | ---------- | ----------------------------------------- | ----------------------------------- |
  | bis 20     | E ± E mit Zehnerübergang (8 + 7, 15 − 8)  | Zehnerstopp, Hilfsaufgabe, Ergänzen |
  | bis 100    | ZE ± ZE (47 + 38) – Vorgabe               | alle vier                           |
  | bis 100    | ZE ± E (47 + 8), immer mit Zehnerübergang | Zehnerstopp, Hilfsaufgabe, Ergänzen |
  | bis 1000   | HZE ± ZE (347 + 38)                       | alle vier                           |
  | bis 1000   | HZE ± HZE (347 + 238)                     | alle vier                           |

  Wege, die zu einer Form nicht passen, bietet das Eigenschaftenfeld nicht an;
  `validate` warnt, falls eine Konfiguration sie doch enthält. Bis 1000 gibt es
  eigene Einstellungen für Zehner- und Hunderterübergang (`crossing.tens`,
  `crossing.hundreds`).

- **Bis 1000** (Entscheidung des Entwurfs):
  - Hilfsaufgabe rundet den zweiten Operanden auf den nächsten Zehner
    (238 → +240, −2); steht dann eine volle Hunderterzahl da, ist das der Sprung
    (198 → +200, −2). Gezogen werden nur zweite Operanden mit Einer 7–9.
  - Zehnerstopp teilt einen Einersprung über den Zehner an dieser Stelle
    (77 + 8 → +3, +5). Ein Zehnersprung über den Hunderter wird nur geteilt, wenn
    er auf einem glatten Zehner beginnt (480 + 50 → +20, +30); sonst bleibt er ganz
    (477 + 30 → +30), damit keine holprigen Teile wie −12, −58 entstehen
    (Änderung vom 3. Dezember 2026).
  - Ergänzen: bis zum nächsten Zehner, bis zum nächsten Hunderter, Hunderter,
    Zehner, Rest (Sprünge mit 0 entfallen).
- Zehnerübergang „mit“/„ohne“ bezieht sich auf die Einer der ursprünglichen
  Aufgabe (wie bei den Rechenpäckchen). Ergebnis und Zwischenstationen bleiben im
  Zahlenraum und ≥ 0.
- Kein Endlosschleifen-Risiko: Ziehen über `attempt` mit Abbruch und
  `ImpossibleConfiguration`, wie die übrigen Generatoren.
- Zeilenhöhe 22 mm; `fitCount(capacity, 22)`.

### Darstellung (`packages/render/src/fields/math.tsx`)

Je Zeile:

```
 47 + 38 = ____            +30          +8
                      ╭──────────╮   ╭────╮
                      ●──────────────●──────●──────
                      47            ___    ___
```

- Links die Gleichung (etwa 40 mm), rechts der Strich bis zum rechten Rand, ohne
  Skalenstriche und ohne Pfeil am Ende.
- **Bögen** über dem Strich mit **Pfeilspitze am Ziel**; Beschriftung über dem
  Bogenscheitel. Bei Minus und bei Hilfsaufgaben laufen Bögen nach links, wenn der
  Sprung abzieht (der Strich wird dann von rechts nach links gelesen: Start rechts).
- **Breite** der Bögen „ungefähr nach Größe“: proportional zur Wurzel des Betrags,
  dann auf die Strichlänge verteilt; ein Mindestmaß sorgt dafür, dass die
  Beschriftung und die Kästchen der Stationen passen.
- **Stationen**: kurzer senkrechter Strich auf dem Strich, darunter die Zahl bzw.
  ein Platzhalter. Platzhalter wie bei anderen Aufgaben (`placeholder`:
  Kästchen, Linie, keiner; Vorgabe Kästchen).
- **Ausgleichsbogen** (Hilfsaufgabe): Der Rücksprung liegt **unter** dem Strich
  und zeigt zurück; die Station dazwischen (85 zwischen 47 und 87) steht unter
  dem Strich neben dem Bogen. Die Annahme „Stationen monoton“ gilt also nicht;
  Positionen werden über die Sprungbreiten mit Vorzeichen gerechnet.

  ```
           +40
     ╭────────────╮
     ●────────────●─●──
     47          85 87
                 ╰─╯
                 −2
  ```

- Leerer Strich: nur die Linie; der Raum über ihr bleibt frei zum Zeichnen.
  Im Lösungsblatt erscheint der ganze Weg in Lösungsfarbe.
- Zeichnet in Rahmen ÷ Größe (`contentScaleOf`), wie `NumberLineField`.
- Handgezeichneter Stil: Strich und Bögen dürfen krumm werden (nichts wird
  abgelesen); Zahlen bleiben Schrift.
- Jede Zahl trägt `data-slot`, damit Bearbeiten im Feld wie bei anderen
  Aufgaben funktioniert.

### Web (`apps/web`)

- `TASK_KINDS` in `state/factories.ts`: `{ kind: 'calcLine', label: 'Rechenstrich' }`,
  Vorgabe-Konfiguration und -Größe.
- Katalog und Federmäppchen: neben „Zahlenstrahl“.
- Eigenschaften (`components/properties/task.tsx`):
  - Rechenart: Plus, Minus, beides.
  - Rechenweg: Schrittweise, Zehnerstopp, Hilfsaufgabe, Ergänzen (nur mit Minus).
  - Bögen: vorgegeben / leerer Strich.
  - Zahlenraum: bis 20 / 100 / 1000.
  - Zweite Zahl (je Zahlenraum, siehe Aufgabenformen).
  - Zehnerübergang, bis 1000 auch Hunderterübergang: mit / ohne / egal.
  - Platzhalter wie gehabt.
- **Selbstkontrolle** (Entscheidung des Entwurfs): Nur die Ergebnisse
  (`r{i}.result`) erscheinen dort, keine Stationen und Sprünge – sonst gäbe die
  Selbstkontrolle doch wieder einen Weg als den richtigen vor. Dafür braucht
  `linkedAnswers` (`packages/render/src/fields/solutions.tsx`) eine Ausnahme für
  `calcLine`, die nur `*.result` nimmt.
- Differenzieren über die vorhandenen Lerngruppen: Feld duplizieren, einmal
  „vorgegeben“, einmal „leer“.

## Tests

- Generator: Für jeden Weg × Rechenart × Zahlenraum über viele Würfe: Sprünge
  ergeben das Ergebnis, alle Stationen im Zahlenraum und ≥ 0, Rollen je `arcs`,
  Hilfsaufgabe nur bei Einer 7–9, Ergänzen nur bei kleinem Unterschied,
  unmögliche Konfiguration wirft `ImpossibleConfiguration`. Beispiele aus der
  Tabelle oben exakt.
- Render: Bögen zeigen in die richtige Richtung, Pfeilspitze am Ziel, leerer Strich
  ohne Bögen im Arbeitsblatt und mit Bögen im Lösungsblatt, Hinweis „Auch andere
  Wege sind richtig.“, contentScale.
- E2E: Einfügen aus dem Katalog, Rechenweg umstellen, Würfeln, Lösungsblatt,
  Druckansicht.

## Dem Bauenden überlassen

- Genaue Maße (Schriftgröße, Bogenhöhe, Abstand Gleichung–Strich) im Rahmen der
  Zeilenhöhe 22 mm; an Zahlenstrahl und Rechenpäckchen orientieren.
- Anordnung der Einstellungen im Eigenschaftenfeld.
- Name des Symbols im Katalog.
