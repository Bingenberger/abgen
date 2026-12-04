# Fehlende Bausteine – Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Textaufgabe als vollwertige Aufgabenart (Vorlagen + eigene Texte), Bild als Lösung
einfügbar und druckbar, Pfeilbild „Beidseitig“ wirksam.

**Architecture:** Die Textaufgabe ist ein `task` mit `kind: 'wordProblem'`. Vorlagen (mitgeliefert
oder eigen) haben eine gemeinsame Form (Schema im Modell). Ein kleiner Ausdrucksparser mit
Formaten (Zahl/Euro/Uhrzeit/Dauer) im Erzeuger-Paket rechnet Rechnungen aus; der Erzeuger würfelt
Platzhalter per Verwerfen, bis alle Bedingungen stimmen, und legt Text, Frage, Rechnungen,
Ergebnisse und Antwortsatz als Zellen ab. Der Renderer entscheidet anhand von `item.display`, was
auf dem Arbeitsblatt steht. Bild als Lösung und Pfeilbild sind Erweiterungen bestehender
Renderer- und Web-Teile.

**Tech Stack:** Zod, TypeScript, React, Vitest, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-01-bausteine-design.md`

## Global Constraints

- Ein Feld = eine Textaufgabe. Kürzel „F:“, „R:“, „A:“.
- Anzeige-Standard: Frage vorgegeben, Rechnung Schreiblinie, Antwort Schreiblinie, Zeichenplatz aus, Rechenkaro an.
- Platzhalter `{a}`…`{f}`; Ergebnisse `{=1}`…`{=9}`, `{=}` = letztes. Operatoren Eingabe `+ - − * · × : / ÷`, Druck `+ − · :`.
- Formate: Zahl; Euro (Wert in Cent, „6 €“/„2,50 €“); Uhrzeit (Minuten seit Mitternacht, „15:30 Uhr“); Dauer (Minuten, „45 min“/„1 h 15 min“).
- Zahlenraum gilt in gedruckter Einheit (Euro in ganzen Euro, Dauer in Minuten); Uhrzeiten nur gegen eigenes Min/Max.
- Jedes Zwischen-/Endergebnis: nicht negativ, im Zahlenraum, höchstens `decimals` Nachkommastellen, Division geht auf.
- Zahl-Platzhalter bekommen Kommawerte nur mit `decimal: true` in der Vorlage.
- Neue Felder des Modells sind optional (keine neue Schemaversion); alte Blätter dürfen nicht abstürzen.
- Stil der Übungen gilt für Textaufgabe und Bild als Lösung; Lösungen in Lösungsfarbe.
- Touch ≥ 44 px, zugängliche Namen, Pastell-Bunt.
- Zweig `bausteine`, deutsch committen mit `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`, nicht pushen.

## Review Focus

1. Zahlenraum 20 (Klasse 1): „Zufällig passend“ findet mehrere Vorlagen und erzeugt nur sinnvolle Zahlen (Task 3).
2. Eigene Texte mit Tippfehlern (unbekannter Platzhalter, kaputte Klammer, `{=2}` in Schritt 1, leere Rechnung): Warnung am Feld, kein Absturz, Editor-Hinweis auf dem Blatt (Task 2/3/5).
3. 300 Würfe je mitgelieferter Vorlage: alle Bedingungen erfüllt (nicht negativ, im Zahlenraum, Division geht auf) (Task 3).
4. Selbstkontrolle mit verknüpfter Textaufgabe: nur das Endergebnis, Ablenker im gleichen Format (Task 4).
5. Alte Blätter: leeres `wordProblem` (`resolved: []`), Pfeilbild mit `twoWay`, Bild als Lösung ohne `reseed` (Task 4/6/7).

---

### Task 1: Modell – Vorlagenform und Bild-als-Lösung-Mischung

**Files:**

- Create: `packages/model/src/wordProblem.ts`, `packages/model/src/wordProblem.test.ts`
- Modify: `packages/model/src/index.ts` (export), `packages/model/src/items.ts` (`solutionImageItemSchema`)

**Interfaces:**

- Produces:
  - `WORD_PROBLEM_THEMES = ['sach', 'raetsel', 'zeit', 'geld'] as const`, `type WordProblemTheme`
  - `VALUE_FORMATS = ['number', 'euro', 'time', 'duration'] as const`, `type ValueFormat`
  - `wordProblemVarSchema = z.object({ min?: number, max?: number, step?: number (positive), format?: ValueFormat, decimal?: boolean })`
  - `wordProblemTemplateSchema = z.object({ id: string.min(1), theme: WordProblemTheme, title: string.min(1), text: string, question: string, calcs: z.array(z.string()).min(1).max(9), answer: string, vars: z.record(z.string().regex(/^[a-f]$/), wordProblemVarSchema).default({}) })`, `type WordProblemTemplate`
  - `type WordProblemConfig = BaseTaskConfig & { template?: 'random' | 'custom' | string; themes?: WordProblemTheme[]; operations?: Operation[]; steps?: 1 | 2 | 'any'; decimals?: 0 | 1 | 2; custom?: WordProblemTemplate }`
  - `type WordProblemDisplay = { question?: 'given' | 'line'; calc?: 'line' | 'noResult' | 'given'; answer?: 'line' | 'start' | 'given'; drawing?: boolean; grid?: boolean }` (liegt in `item.display`, lose)
  - `WORD_PROBLEM_DISPLAY_DEFAULTS: Required<WordProblemDisplay> = { question: 'given', calc: 'line', answer: 'line', drawing: false, grid: true }`
  - `solutionImageItemSchema` bekommt `reseed: z.number().int().nonnegative().optional()`

- [ ] **Step 1: Failing tests** in `wordProblem.test.ts`:
  - `wordProblemTemplateSchema.parse` akzeptiert `{ id:'t', theme:'geld', title:'Buch', text:'Mia hat {a}.', question:'?', calcs:['{a} - {b}'], answer:'Mia hat {=}.', vars:{ a:{format:'euro'} } }`.
  - lehnt `vars: { g: {} }` ab und `calcs: []` ab.
  - `solutionImageItemSchema` parst ein Item ohne `reseed` und eines mit `reseed: 2`.
- [ ] **Step 2:** `pnpm --filter @abgen/model test -- wordProblem` → FAIL (Modul fehlt).
- [ ] **Step 3:** Schemas/Typen anlegen, exportieren.
- [ ] **Step 4:** Test → PASS; `pnpm --filter @abgen/model build`.
- [ ] **Step 5:** Commit „Bausteine: Modell für Textaufgabe und Bild als Lösung“.

### Task 2: Ausdrücke und Formate

**Files:**

- Create: `packages/generators/src/wordProblems/expression.ts`, `packages/generators/src/wordProblems/format.ts`, `packages/generators/src/wordProblems/expression.test.ts`

**Interfaces:**

- Consumes: `ValueFormat` (Task 1).
- Produces:
  - `class ExpressionError extends Error { position: number }`
  - `type Expr = { kind:'num'; value:number } | { kind:'var'; name:string } | { kind:'ref'; step:number | 'last' } | { kind:'op'; op: Operation; left: Expr; right: Expr }`
  - `parseExpression(source: string): Expr` (wirft `ExpressionError`; Punkt vor Strich, Klammern, Zahlen mit Komma)
  - `evaluate(expr: Expr, vars: Record<string, number>, results: readonly number[]): number`
  - `varsOf(expr): string[]`, `refsOf(expr): (number | 'last')[]`, `operationsOf(expr): Operation[]`
  - `formatOf(expr, varFormats: Record<string, ValueFormat>, resultFormats: readonly ValueFormat[]): ValueFormat` (wirft `ExpressionError` „… passt nicht zusammen“ bei unzulässiger Kombination)
  - `printExpression(expr, vars, results, varFormats, resultFormats, decimals): string` – druckt mit `+ − · :` und formatierten Werten; Bezüge auf Ergebnisse bleiben als `{=k}` stehen (k 1-basiert, `last` aufgelöst).
  - `formatValue(value: number, format: ValueFormat, decimals: 0|1|2): string`
  - `toPrintedUnit(value, format): number` (Euro → value/100, sonst value)

Formatregeln (`formatOf`): number∘number → number; euro±euro → euro; euro·number, number·euro, euro:number → euro; euro:euro → number; time+duration, duration+time, time−duration → time; time−time → duration; duration±duration → duration; duration·number, number·duration, duration:number → duration; alles andere → Fehler. Literale sind `number`. Euro-Literale gibt es nicht (Werte immer über Platzhalter).

`formatValue`: number → deutsches Komma, höchstens `decimals` Stellen, keine überflüssigen Nullen („2,5“); euro → ganze Euro „6 €“, sonst „2,50 €“ (immer zwei Stellen, wenn Cent ≠ 0); time → „7:05 Uhr“ (Stunden ohne führende Null); duration → `<60`: „45 min“, glatt: „2 h“, sonst „1 h 15 min“.

- [ ] **Step 1: Failing tests:**
  - `evaluate(parseExpression('{a} - {b} * 2'), {a:10,b:3}, [])` → 4; `'({a} − {b}) · 2'` → 14; `'{a} : {b}'` mit 12/4 → 3; `'{=1} + {a}'` mit results `[5]` → 5+a; `'{=}'` mit results `[1,7]` → 7.
  - `parseExpression('{a} +')`, `'({a}'`, `'{a} § 2'` werfen `ExpressionError`.
  - `formatOf(parse('{a} - {b}'), {a:'euro',b:'euro'}, [])` → `'euro'`; `{a:'time',b:'duration'}` mit `+` → `'time'`; `{a:'time',b:'time'}` mit `-` → `'duration'`; `{a:'euro',b:'number'}` mit `+` → wirft.
  - `formatValue(600,'euro',0)` → `'6 €'`; `formatValue(250,'euro',2)` → `'2,50 €'`; `formatValue(930,'time',0)` → `'15:30 Uhr'`; `formatValue(75,'duration',0)` → `'1 h 15 min'`; `formatValue(45,'duration',0)` → `'45 min'`; `formatValue(2.5,'number',1)` → `'2,5'`.
  - `printExpression(parse('{a} - {b}'), {a:1400,b:600}, [], {a:'euro',b:'euro'}, [], 0)` → `'14 € − 6 €'`; `printExpression(parse('{=1} : {a}'), {a:2}, [8], {}, ['number'], 0)` → `'{=1} : 2'`.
- [ ] **Step 2:** `pnpm --filter @abgen/generators test -- expression` → FAIL.
- [ ] **Step 3:** Rekursiver Abstiegsparser (kein `eval`), Formatfunktionen.
- [ ] **Step 4:** → PASS.
- [ ] **Step 5:** Commit „Bausteine: Ausdrücke und Formate für Textaufgaben“.

### Task 3: Erzeuger und Vorlagen

**Files:**

- Create: `packages/generators/src/wordProblems/templates.ts`, `packages/generators/src/wordProblems/generator.ts`, `packages/generators/src/wordProblems/generator.test.ts`
- Modify: `packages/generators/src/tasks.ts` (registrieren, `AVAILABLE_KINDS` + `'wordProblem'`, export), `packages/generators/src/tasks.test.ts` (32 Arten, `hasGenerator('wordProblem')` true)

**Interfaces:**

- Consumes: Task 1, Task 2.
- Produces:
  - `WORD_PROBLEM_TEMPLATES: readonly WordProblemTemplate[]` (≥ 40; ids stabil, z. B. `geld-buch`)
  - `templateById(id: string): WordProblemTemplate | undefined`
  - `fitsFilter(template, config): boolean` (Thema, Schritte = `calcs.length`, `operationsOf` ⊆ `config.operations` falls gesetzt)
  - `wordProblemGenerator: TaskGenerator<WordProblemConfig>` mit `kind: 'wordProblem'`, `version: '1.0.0'`
  - `checkTemplate(template): Warning[]` (Pfad `custom.calcs.<i>`, `custom.text`, `custom.answer`)
  - Zellen (`resolved`), alle Werte Strings:
    - `template` (given) – Vorlagen-id oder `custom`
    - `text`, `question` (given) – Platzhalter ersetzt
    - `calc<i>.expr` (given) – `printExpression`, i 0-basiert, Ergebnisbezüge als `{=k}`
    - `calc<i>.result` (solution) – formatiertes Ergebnis
    - `answer` (given) – Platzhalter ersetzt, Ergebnisbezüge als `{=k}` (`{=}` → letzter Schritt)
    - `result` (solution) – formatiertes Endergebnis

Würfeln: `template: 'random'` (Standard) → passende Vorlagen per `rng.shuffle`, die erste, für die `attempt` gelingt; konkrete id → diese Vorlage; `'custom'` → `config.custom`. Je Platzhalter: `min = var.min ?? range.min`, `max = min(var.max ?? range.max, range.max)` jeweils in gedruckter Einheit (Euro ×100 nach Cent); Uhrzeit nutzt nur `var.min ?? 480`/`var.max ?? 1080`; Schrittweite `var.step` oder Standard (Euro: `decimals` 0 → 100, 1 → 10, 2 → 1 Cent; Uhrzeit/Dauer 5; Zahl 1, mit `decimal` 10^-decimals); kleinster Wert ≥ 1 Schritt. Bedingungen siehe Global Constraints. Ohne Platzhalter wird nichts gewürfelt. Fehlschlag → `ImpossibleConfiguration('Mit diesen Vorgaben lässt sich keine Textaufgabe bilden')`. Text/Frage dürfen nur `{a}`…`{f}` enthalten; Rechnung k darf nur `{=j}` mit j < k nutzen; unbekannte Platzhalter = Fehler.

Vorlagen (Inhalt): je Thema ≥ 10, davon ≥ 10 zweischrittig gesamt; mindestens 12 lösbar im Zahlenraum 0–20 ohne Mal/Geteilt; ≥ 6 mit Einmaleins; ≥ 4 mit `decimal`/Cent; Rätsel z. B. „Ich denke mir eine Zahl …“; Zeit mit Uhrzeit und Dauer; Vornamen verschiedener Herkunft, Rollen gemischt, keine Marken, kurze Sätze im Präsens.

- [ ] **Step 1: Failing tests** in `generator.test.ts`:
  - Jede mitgelieferte Vorlage besteht `checkTemplate` ohne Fehler und `wordProblemTemplateSchema.parse`.
  - Jede Vorlage: 300 Seeds im kleinsten Zahlenraum, in dem sie lösbar ist (aus {20, 100, 1000} der erste, der gelingt; Test schlägt fehl, wenn keiner), alle `calc<i>.result`-Rohwerte ≥ 0, im Zahlenraum, Division ganzzahlig bzw. ≤ `decimals` Stellen.
  - Zahlenraum 0–20, Rechenarten `['add','sub']`: mindestens 12 verschiedene Vorlagen werden über 200 Seeds gewählt.
  - Gleicher Seed → gleiche Zellen; `config.template = 'geld-buch'` → Zelle `template` = `'geld-buch'`.
  - Eigener Text `{ text:'Ali hat {a} Murmeln und bekommt {b} dazu.', question:'Wie viele …?', calcs:['{a} + {b}'], answer:'Ali hat {=} Murmeln.' }` bei Zahlenraum 0–20: `answer` enthält `{=1}`, `result` = Summe als String, `text` enthält keine `{`.
  - Ohne Platzhalter (`text:'Tom hat 3 Äpfel.'`, `calcs:['3 + 2']`): `result` = `'5'`.
  - `validate` mit `calcs:['{a} +']` → Warnung severity `error`, Pfad `custom.calcs.0`; `{g}` im Text → error; `calcs:['{=2}', '{a}']` → error; `generateTask` liefert dann `cells: []` und die Warnung.
  - Zweischrittig: Rechnung 2 nutzt `{=1}`; `calc1.expr` enthält `{=1}`.
  - Euro mit `decimals: 0`: alle Euro-Werte glatte Euro; mit `decimals: 2` kommt über 100 Seeds mindestens ein Cent-Betrag vor.
- [ ] **Step 2:** `pnpm --filter @abgen/generators test` → FAIL.
- [ ] **Step 3:** Erzeuger, Prüfung, Vorlagen schreiben; registrieren.
- [ ] **Step 4:** → PASS (ganzes Paket); `pnpm --filter @abgen/generators build`.
- [ ] **Step 5:** Commit „Bausteine: Textaufgaben-Erzeuger und Vorlagen“.

### Task 4: Darstellung der Textaufgabe und Selbstkontrolle

**Files:**

- Create: `packages/render/src/fields/wordProblem.tsx`
- Modify: `packages/render/src/fields/math.tsx` (`MATH_FIELDS.wordProblem`), `packages/render/src/styles.ts`, `packages/render/src/fields/solutions.tsx` (`linkedAnswers`, `distractorFor`), `packages/render/src/fields/fields.test.tsx`

**Interfaces:**

- Consumes: Zellen aus Task 3, `WORD_PROBLEM_DISPLAY_DEFAULTS` (Task 1).
- Produces: `WordProblemField({ item, context }: FieldProps)`; CSS-Klassen `.ab-wordproblem`, `-text`, `-row` (mit `-label` „F:“/„R:“/„A:“), `-line` (Schreiblinie), `-drawing`, `-grid` (5-mm-Karo).

Darstellung: Text; „F:“ Frage oder Schreiblinie (Lösung: Frage in Lösungsfarbe); Zeichenplatz (falls an) nimmt den Restplatz; Rechenkaro (falls an) mindestens 3 Kästchenzeilen; je Rechnung eine Zeile „R:“: `line` → Schreiblinie (Lösung: `expr` mit eingesetzten Ergebnissen „= result“ in Lösungsfarbe), `noResult` → `expr` mit leeren Lücken für jedes `{=k}` und „= ___“ (Lösung: Lücken gefüllt), `given` → alles; „A:“: `line` → Schreiblinie, `start` → `answer` bis vor das erste `{=`, dann Linie (Lösung: Rest in Lösungsfarbe), `given` → ganzer Satz. Ein Hilfsrenderer setzt `{=k}` aus `calc<k-1>.result` ein. Edit-Modus zeigt Lösungen wie bei allen Aufgaben. Inhalt bleibt in der Feldgröße (`overflow: hidden`, flex-Spalte). Linien/Rahmen nutzen die Stil-Variablen (`--ab-ex-line`, `--ab-ex-width`, `--ab-ex-radius`).

Selbstkontrolle: `linkedAnswers` nimmt bei `kind === 'wordProblem'` nur die Zelle `result`. `distractorFor` behält Einheit/Format: „8 €“ → anderer Euro-Betrag mit „ €“, „2,50 €“ → zwei Stellen, „15:30 Uhr“ → ±5·offset Minuten als Uhrzeit, „45 min“/„1 h 15 min“ → ±5·offset Minuten als Dauer, „2,5“ → ±offset·0,1 mit Komma. Nie negativ.

- [ ] **Step 1: Failing tests** in `fields.test.tsx` (Zellen von Hand gebaut):
  - Druck mit Standard-Anzeige: enthält Text und Frage, enthält **nicht** das Ergebnis und nicht `{=`; Lösungsblatt enthält `14 € − 6 € = 8 €` und den Antwortsatz mit „8 €“.
  - `display.calc = 'noResult'` zweischrittig: Druck enthält `expr` von Schritt 2 ohne Wert von Schritt 1.
  - `display.answer = 'start'` mit `answer:'Mia hat noch {=1} übrig.'`: Druck enthält „Mia hat noch“, nicht „übrig“.
  - `display.question = 'line'`: Druck enthält die Frage nicht, Lösungsblatt schon.
  - `display.drawing = true` → `.ab-wordproblem-drawing` vorhanden; `grid: false` → kein `-grid`.
  - Altes leeres `wordProblem` (bestehender Platzhalter-Test) bleibt grün.
  - `linkedAnswers` mit verknüpfter Textaufgabe → `['8 €']`.
  - `distractorFor('8 €', 3)` endet auf „ €“ und ≠ „8 €“; `distractorFor('15:30 Uhr', 2)` passt zu `/^\d{1,2}:\d{2} Uhr$/`; `distractorFor('1 h 15 min', 1)` passt zu `/min$|h$/`; `distractorFor('2,5', 1)` enthält Komma.
- [ ] **Step 2:** `pnpm --filter @abgen/render test` → FAIL.
- [ ] **Step 3:** Umsetzen.
- [ ] **Step 4:** → PASS; `pnpm --filter @abgen/render build`.
- [ ] **Step 5:** Commit „Bausteine: Textaufgabe zeichnen, Selbstkontrolle mit Einheiten“.

### Task 5: Textaufgabe im Editor

**Files:**

- Create: `apps/web/src/components/properties/wordProblem.tsx`
- Modify: `apps/web/src/state/factories.ts` (`TASK_KINDS` + `{ kind:'wordProblem', label:'Textaufgabe' }`, `defaultTaskConfig` → `{ range:{min:0,max:100}, taskType:'text', template:'random', themes:[...alle], steps:'any', decimals:0 }`, `defaultTaskSize` → `{ width:170, height:80 }`), `apps/web/src/palette/palette.tsx` (Thema „Rechnen“ + `'wordProblem'` am Ende), `apps/web/src/components/properties/task.tsx` (Abzweig auf `WordProblemFields`; „Lücken“/Zellmaße bei `wordProblem` ausblenden), Tests `palette.test.ts`, `e2e/bausteine.spec.ts` (neu)

**Interfaces:**

- Consumes: `WORD_PROBLEM_TEMPLATES`, `templateById`, `checkTemplate` (Task 3); Display-Typen (Task 1); `setTaskConfig`, `setTaskDisplay`, `regenerateTask`.
- Produces: `WordProblemFields({ item }: { item: TaskItem })`.

Einstellungen (Reihenfolge): Vorlage (Select: „Zufällig passend“, dann je Thema gruppiert die Titel; bei eigener Fassung „Eigener Text“); bei „Zufällig passend“: Themen (Checkboxen Sachaufgabe/Rätsel/Zeit/Geld), Rechenarten (wie Rechenpäckchen), Schritte (1 · 2 · beliebig); Zahlenraum (vorhandene Felder); Kommastellen (0/1/2); Schaltfläche „Text bearbeiten“ → `config.custom` = gewählte Vorlage (aus Zelle `template`), `template: 'custom'`; bei eigener Fassung: Eingaben Text, Frage, Rechnung 1…n (+ „Schritt hinzufügen“/„entfernen“), Antwortsatz, je benutztem Platzhalter Min/Max/Schritt/Format, „Zur Vorlage zurück“ (entfernt `custom`, `template:'random'`); Fehler aus `taskWarnings` mit Pfad `custom.*` erscheinen direkt unter dem jeweiligen Eingabefeld; Anzeige: Frage/Rechnung/Antwort (Selects mit den Bezeichnungen der Spec), Zeichenplatz, Rechenkaro. Eingaben übernehmen beim Verlassen (ein Rückgängig-Schritt je Änderung), kein Neuwürfeln bei Anzeige-Änderungen.

Editor-Hinweis auf dem Blatt, wenn `resolved` leer und Warnungen vorhanden: bestehender Text „Aufgabe noch nicht erzeugt“ reicht (Druck leer).

- [ ] **Step 1: Failing tests:**
  - `palette.test.ts`: Thema „Rechnen“ enthält Kachel „Textaufgabe“.
  - `e2e/bausteine.spec.ts` › „Textaufgabe einfügen“: Kachel Rechnen → Textaufgabe; Feld zeigt „F:“ und „A:“; Inhalt innerhalb des Feldes (gleiche Messung wie `ueben.spec.ts` Überlauf-Test); „Neu würfeln“ ändert den Text oder die Zahlen.
  - › „Text bearbeiten“: Text auf „Ali hat {a} Murmeln.“, Rechnung „{a} +“ → Fehlermeldung unter der Rechnung sichtbar; Rechnung „{a} + 3“ → Meldung weg, Blatt zeigt „Ali hat“.
  - › „Anzeige“: Antwort „Satzanfang“ → Druckvorschau (PDF-HTML über vorhandenen Helfer) enthält Satzanfang, nicht das Ergebnis.
- [ ] **Step 2:** `pnpm --filter @abgen/web test -- palette` und `$S/e2e.sh bausteine --project=desktop-chromium` → FAIL.
- [ ] **Step 3:** Umsetzen.
- [ ] **Step 4:** → PASS; `pnpm --filter @abgen/web test`, `pnpm lint`, `pnpm typecheck`.
- [ ] **Step 5:** Commit „Bausteine: Textaufgabe im Federmäppchen und in den Einstellungen“.

### Task 6: Pfeilbild beidseitig

**Files:**

- Modify: `packages/render/src/fields/math.tsx` (`ChainField`), `packages/render/src/styles.ts`, `packages/render/src/fields/fields.test.tsx`, `e2e/bausteine.spec.ts`

**Interfaces:**

- Consumes: Zelle `direction` = `'both'` (vorhanden), `op<i>`.
- Produces: `inverseOperator(op: string): string` (exportiert aus `math.tsx`): tauscht `+`↔`−`, `·`↔`:` am Anfang, Zahl bleibt.

Bei `direction = both` zeigt jeder Pfeil zwei Zeilen: oben „op →“, unten „← inverse“; die untere hat dieselbe Rolle wie `op<i>` (Lösung → nur Lösungsblatt/Editor). Feldgröße bleibt; der Pfeilbereich wird zweizeilig und kleiner gesetzt.

- [ ] **Step 1: Failing tests:** `inverseOperator('+3')` → `'−3'`, `('·4')` → `':4'`; Render mit `direction: both` enthält „←“ und „−3“ zu `op0 = '+3'`; ohne `direction` kein „←“; E2E: Pfeilbild einfügen, „Beidseitig“ an, Inhalt bleibt im Feld (Überlaufmessung).
- [ ] **Step 2:** → FAIL. **Step 3:** umsetzen. **Step 4:** → PASS (`render`-Tests, E2E desktop).
- [ ] **Step 5:** Commit „Bausteine: Pfeilbild beidseitig zeichnen“.

### Task 7: Bild als Lösung

**Files:**

- Modify: `packages/render/src/fields/solutions.tsx` (`SolutionImageContent`), `packages/render/src/styles.ts`, `apps/web/src/palette/palette.tsx` (`TOOLS` + `solutionImage`, Thema „Lösen & Prüfen“, `themeOf` → `'ueben'`), `apps/web/src/state/factories.ts` (Größe 80×40), `apps/web/src/state/actions.ts` (`addAssets`), `apps/web/src/components/properties/solutions.tsx` (`SolutionImageProperties`), `apps/web/src/components/PropertiesPanel.tsx`, Tests `fields.test.tsx`, `palette.test.ts`, `e2e/bausteine.spec.ts`
- Command: `insert.solutionImage` nur falls `COMMAND_OF` es für Kacheln verlangt; dann in `VISIBLE_ELSEWHERE` als „Federmäppchen (Üben)“.

**Interfaces:**

- Consumes: `solutionImageItemSchema.reseed` (Task 1), `ImageUploadDialog` (`onUploaded(assets)`), `seedFor`.
- Produces: `addAssets(assets: readonly Asset[]): void` (ein Rückgängig-Schritt, legt in `document.assets` ab); `SolutionImageProperties({ item }: { item: SolutionImageItem })`.

Darstellung: ohne falsche Bilder wie heute (Rahmen leer / Lösungsblatt Bild); `correctAssetId` leer → im Editor Hinweis „Bild wählen: Einstellungen“. Mit falschen Bildern: alle Bilder (fehlende Assets übersprungen) per `seedFor({documentSeed, itemId, reseed: reseed ?? 0}).shuffle` in einer Reihe, gleich hohe Kacheln mit `object-fit: contain`, darunter Ankreuzkästchen; Lösungsblatt: Kreuz im richtigen Kästchen und Umrandung in Lösungsfarbe. Einstellungen: „Richtiges Bild“ und „Falsche Bilder“ als Raster der Bilder des Blatts (Vorschaubild-Schaltflächen mit `aria-pressed`, ≥ 44 px), „Bild holen …“ öffnet `ImageUploadDialog` → `addAssets`, erstes neues Bild wird richtiges Bild, falls noch keins; „Neu mischen“ erhöht `reseed`.

- [ ] **Step 1: Failing tests:** Render: zwei falsche + ein richtiges Bild → Druck 3 `img`, 3 Kästchen, kein Kreuz; Lösungsblatt genau ein Kreuz; gleiche Reihenfolge bei gleichem `reseed`, andere bei `reseed: 1` (Seed so gewählt, dass sie sich unterscheidet); fehlendes Asset → kein Absturz, 2 Bilder. `palette.test.ts`: „Lösen & Prüfen“ enthält „Bild als Lösung“. E2E: Kachel einfügen, Bild hochladen über Einstellungen (Fixture-PNG wie in bestehenden Bild-Tests), als richtiges gesetzt, Feld zeigt im Editor das Bild.
- [ ] **Step 2:** → FAIL. **Step 3:** umsetzen. **Step 4:** → PASS (render, web, E2E desktop).
- [ ] **Step 5:** Commit „Bausteine: Bild als Lösung einfügbar, mit falschen Bildern zum Ankreuzen“.

### Task 8: Doku, Hilfe, Gesamtlauf

**Files:**

- Modify: `CHANGELOG.md` („### Bausteine“), `docs/entscheidungen.md` („E-Bausteine“ mit den Planer-Entscheidungen der Spec), Hilfe-Text (`HelpDialog`) für Textaufgabe-Platzhalter.

- [ ] **Step 1:** Doku schreiben.
- [ ] **Step 2:** `pnpm test`, `pnpm lint`, `pnpm typecheck`, render bauen, `$S/e2e.sh` für alle drei Projekte (`--workers=2`). Expected: alles grün.
- [ ] **Step 3:** Commit „Bausteine: Doku und Hilfe“.
