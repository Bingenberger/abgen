# Rechenstrich Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Neue Aufgabenart „Rechenstrich“ (`calcLine`) mit Generator für Plus/Minus, vier Rechenwegen, Bögen vorgegeben oder leerer Strich.

**Architecture:** Ein reiner Rechenweg-Baustein (`calcLinePath`) liefert Start, Sprünge und Ergebnis; der Generator zieht passende Aufgaben und schreibt Zellen je Zeile; der Renderer zeichnet Gleichung, Strich und Bögen aus den Zellen; die Web-App bekommt Katalog-Eintrag und Einstellungen.

**Tech Stack:** TypeScript, Zod, React/SVG, Vitest, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-02-rechenstrich-design.md`

## Global Constraints

- Nur Plus und Minus; keine Skala, Bögen „ungefähr nach Größe“ (Breite ∝ √|Sprung|), nicht maßstäblich.
- Jeder gezogene Weg hat **mindestens zwei Sprünge**.
- Zahlenräume 20 / 100 / 1000; Formen: bis 20 `units` (E ± E mit Zehnerübergang); bis 100 `tensUnits` (Vorgabe) oder `units` (immer mit Zehnerübergang); bis 1000 `tensUnits` oder `hundredsTensUnits`.
- Wege je Form: `units` → tensStop, compensate, complement; sonst alle vier. `complement` nur mit Minus.
- Hilfsaufgabe nur bei zweiter Zahl mit Einer 7–9; Ergänzen nur bei Unterschied ≤ range.max / 4.
- Selbstkontrolle zeigt bei `calcLine` nur `r{i}.result`.
- Lösungsblatt beim leeren Strich: Hinweis „Auch andere Wege sind richtig.“ (genau dieser Text, einmal je Feld, nur `mode === 'solution'`).
- Zeilenhöhe 22 mm; Vorgabefeld 170 × 66 mm.
- Ausgleichsbogen (Sprung entgegen der Richtung des ersten Sprungs) liegt unter dem Strich.
- Deutsche Texte, Commits enden mit `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`; kein Push.

## Review Focus

- Unerfüllbare Kombination (z. B. bis 20, Ergänzen, Zehnerübergang „ohne“) → `ImpossibleConfiguration`, kein Hänger, kein Absturz im Editor.
- Viele Sprünge (bis 1000, HZE ± HZE, Zehnerstopp: bis zu 5 Sprünge) auf 130 mm → Stationen nicht übereinander, Beschriftungen lesbar.
- Zahlenraum in den Eigenschaften wechseln, während Form/Weg nicht mehr passt → Konfiguration wird auf etwas Gültiges gezogen, nicht auf eine Warnung stehen gelassen.
- Alte/sparsame Konfiguration ohne `strategy`, `arcs`, `second` → Vorgaben greifen.
- Minus mit Ergänzen: Strich beginnt beim Subtrahenden, Ergebnis = Summe der Sprünge, nicht die Endstation.

---

### Task 1: Modell und Rechenweg

**Files:**

- Modify: `packages/model/src/task.ts` (TASK_KINDS, Schema, `TASK_CONFIG_SCHEMAS`, `taskConfigSchema`-Union)
- Create: `packages/generators/src/generators/calcLine.ts`
- Test: `packages/generators/src/generators/calcLine.test.ts`

**Interfaces:**

- Produces (model): `'calcLine'` am Ende von `TASK_KINDS`; `calcLineConfigSchema` mit `operations: ('add'|'sub')[]` (min 1), `strategy: 'stepwise'|'tensStop'|'compensate'|'complement'`, `arcs: 'given'|'empty'`, `second: 'units'|'tensUnits'|'hundredsTensUnits'`, `crossing?: { tens?, hundreds? }` (`crossingSchema`); Typ `CalcLineConfig`. Alle drei neuen Felder `.optional()` (Vorgaben im Generator).
- Produces (generators, `calcLine.ts`):
  - `type CalcLineStrategy`, `type CalcLineSecond`
  - `interface CalcLineJump { from: number; to: number; label: string }` (label `+30`, `−7` mit echtem Minuszeichen U+2212)
  - `calcLinePath(a: number, b: number, operation: 'add'|'sub', strategy: CalcLineStrategy): { start: number; jumps: CalcLineJump[]; result: number }`
  - `allowedSeconds(max: number): CalcLineSecond[]` (≤ 20: `['units']`; ≤ 100: `['tensUnits','units']`; sonst `['tensUnits','hundredsTensUnits']`)
  - `allowedStrategies(second: CalcLineSecond, operations: ('add'|'sub')[]): CalcLineStrategy[]` (Reihenfolge stepwise, tensStop, compensate, complement; ohne `sub` kein complement; `units` ohne stepwise)
  - `normalizeCalcLineConfig(config: CalcLineConfig): CalcLineConfig` – setzt Vorgaben (`operations ['add']`, `arcs 'given'`, `second` = erstes erlaubtes, `strategy` = erstes erlaubtes) und zieht unpassende Werte auf das erste erlaubte.

- [ ] **Step 1: Failing tests für `calcLinePath`** (Beispiele exakt aus der Spec)

```ts
const path = (a, b, op, s) => calcLinePath(a, b, op, s);
const stops = (p) => [p.start, ...p.jumps.map((j) => j.to)];
it('schrittweise', () => {
  expect(stops(path(47, 38, 'add', 'stepwise'))).toEqual([47, 77, 85]);
  expect(path(47, 38, 'add', 'stepwise').jumps.map((j) => j.label)).toEqual(['+30', '+8']);
  expect(stops(path(83, 47, 'sub', 'stepwise'))).toEqual([83, 43, 36]);
  expect(stops(path(347, 238, 'add', 'stepwise'))).toEqual([347, 547, 577, 585]);
});
it('Zehnerstopp, auch am Hunderter', () => {
  expect(stops(path(47, 38, 'add', 'tensStop'))).toEqual([47, 77, 80, 85]);
  expect(stops(path(83, 47, 'sub', 'tensStop'))).toEqual([83, 43, 40, 36]);
  expect(stops(path(477, 38, 'add', 'tensStop'))).toEqual([477, 500, 507, 515]);
  expect(stops(path(8, 7, 'add', 'tensStop'))).toEqual([8, 10, 15]);
});
it('Hilfsaufgabe', () => {
  expect(path(47, 38, 'add', 'compensate').jumps.map((j) => j.label)).toEqual(['+40', '−2']);
  expect(stops(path(83, 47, 'sub', 'compensate'))).toEqual([83, 33, 36]);
  expect(path(347, 238, 'add', 'compensate').jumps.map((j) => j.label)).toEqual(['+240', '−2']);
  expect(path(347, 198, 'add', 'compensate').jumps.map((j) => j.label)).toEqual(['+200', '−2']);
});
it('Ergänzen beginnt beim Subtrahenden; Ergebnis ist die Summe der Sprünge', () => {
  const p = path(83, 47, 'sub', 'complement');
  expect(stops(p)).toEqual([47, 50, 80, 83]);
  expect(p.result).toBe(36);
  expect(stops(path(612, 478, 'sub', 'complement'))).toEqual([478, 480, 500, 600, 612]);
});
```

Plus Tests für `allowedSeconds`, `allowedStrategies` (`units` + `['add']` → `['tensStop','compensate']`), `normalizeCalcLineConfig` (`{range:{min:0,max:20}, second:'tensUnits', strategy:'stepwise'}` → `second 'units'`, `strategy 'tensStop'`; leere Konfiguration bekommt alle Vorgaben).

Hinweis zu 477 + 38 im Zehnerstopp: der Zehnersprung +30 geht über den Hunderter → +23, +7; danach +8 von 507 ohne Übergang. Ergänzen bei 612 − 478: bis zum Zehner +2, bis zum Hunderter +20, Hunderter +100, Zehner entfällt (0), Rest +12 → Stationen wie im Test (Einer und Zehner des Rests werden als ein Sprung genommen, wenn nach den Hundertern nur noch weniger als ein Hunderter fehlt).

- [ ] **Step 2: Tests laufen lassen** – `pnpm --filter @abgen/generators exec vitest run src/generators/calcLine.test.ts` → FAIL (Modul fehlt).
- [ ] **Step 3: Model-Schema und `calcLine.ts` implementieren.** Schrittweise: Stellen der zweiten Zahl von groß nach klein, 0-Stellen entfallen. Zehnerstopp: jeden Sprung, der den nächsten Zehner (Einersprung) bzw. Hunderter (Zehnersprung) überschreitet, dort teilen. Hilfsaufgabe: `rounded = ceil(b/10)*10`; Sprünge `±rounded`, dann Ausgleich `∓(rounded − b)`. Ergänzen: von b bis a wie beschrieben; `result = a − b`.
- [ ] **Step 4: Tests grün** – gleicher Befehl → PASS. Außerdem `pnpm --filter @abgen/model build && pnpm --filter @abgen/model test` → PASS.
- [ ] **Step 5: Commit** – `Rechenstrich: Modell und Rechenwege`.

### Task 2: Generator

**Files:**

- Modify: `packages/generators/src/generators/calcLine.ts`, `packages/generators/src/tasks.ts` (Registrierung, `AVAILABLE_KINDS` nach `'numberLine'`), `packages/generators/src/tasks.test.ts` (32 → 33)
- Test: `packages/generators/src/generators/calcLine.test.ts`

**Interfaces:**

- Consumes: Task 1.
- Produces: `calcLineGenerator: TaskGenerator<CalcLineConfig>` (`kind 'calcLine'`, `version '1.0.0'`, `CALC_LINE_ROW_MM = 22`). Zellen je Zeile `r{i}`: `a`, `op` (`+`/`−`), `b`, `result`, `s{k}` (k = 0 … Sprünge), `j{k}` (Wert = Label). Rollen: `a/op/b` given; `result` solution; `arcs 'given'` → `s0` und alle `j{k}` given, übrige `s{k}` solution; `arcs 'empty'` → alle `s{k}`, `j{k}` solution. Bei Ergänzen ist `s0` = b.

- [ ] **Step 1: Failing tests**

```ts
const base = { range: { min: 0, max: 100 }, taskType: 'fill', operations: ['add', 'sub'] };
it('jede Zeile: Sprünge ergeben das Ergebnis, alles im Zahlenraum, ≥ 2 Sprünge', () => {
  for (const strategy of ['stepwise', 'tensStop', 'compensate', 'complement'])
    for (const [max, second] of [
      [100, 'tensUnits'],
      [100, 'units'],
      [1000, 'hundredsTensUnits'],
      [1000, 'tensUnits'],
      [20, 'units'],
    ])
      for (let seed = 1; seed <= 40; seed += 1) {
        /* generate mit normalizeCalcLineConfig, prüfen:
        Anzahl j ≥ 2; s{k+1} = s{k} ± Sprung; alle s im [0, max]; result = a ± b;
        compensate → b % 10 ∈ {7,8,9}; complement → a − b ≤ max / 4 und s0 = b;
        second units → b < 10 und Zehnerübergang; tensUnits → 10 ≤ b ≤ 99 */
      }
});
it('Rollen je Darstellung', () => {
  /* arcs given: s0, j* given, s1.. solution; arcs empty: alle s*, j* solution; result immer solution */
});
it('Anzahl Zeilen aus der Höhe', () => {
  /* capacity height 66 → 3 Zeilen; maxTasks 5 → 5 */
});
it('unerfüllbar wirft ImpossibleConfiguration', () => {
  expect(() =>
    generate({
      range: { min: 0, max: 20 },
      taskType: 'fill',
      operations: ['sub'],
      strategy: 'complement',
      second: 'units',
      crossing: { tens: 'without' },
    }),
  ).toThrow(ImpossibleConfiguration);
});
it('sparsame Konfiguration nutzt die Vorgaben', () => {
  /* nur range, taskType, operations → stepwise, given, tensUnits */
});
it('validate warnt bei Ergänzen ohne Minus', () => {
  /* operations ['add'], strategy complement → Warnung auf 'strategy' */
});
```

- [ ] **Step 2: FAIL bestätigen** (`calcLineGenerator` fehlt).
- [ ] **Step 3: Implementieren.** Zahl a: bis 20 bei Plus 2–9, bei Minus 11–19; bis 100 zweistellig; bis 1000 dreistellig. Zahl b nach `second` (Ziffernzahl 1/2/3, Einer ≠ 0). `units` erzwingt Zehnerübergang; sonst `matchesCrossings` mit `crossing`. Gemischte Rechenarten: je Zeile zufällig; bei `complement` lösen Plusaufgaben `stepwise` (bei `units` `tensStop`). Zeilen mit < 2 Sprüngen oder Station außerhalb [0, max] verwerfen. Ziehen über `attempt`. `validate`: `checkBaseConfig` + Warnungen für Ergänzen ohne Minus, Form nicht in `allowedSeconds`, Weg nicht in `allowedStrategies`.
- [ ] **Step 4: Grün** – `pnpm --filter @abgen/generators test` → PASS (alle, inkl. tasks.test).
- [ ] **Step 5: Commit** – `Rechenstrich: Generator`.

### Task 3: Darstellung und Selbstkontrolle

**Files:**

- Create: `packages/render/src/fields/calcLine.tsx`
- Modify: `packages/render/src/fields/math.tsx` (`MATH_FIELDS.calcLine`), `packages/render/src/fields/solutions.tsx` (`linkedAnswers`), `packages/render/src/styles.ts` falls Klassen nötig
- Test: `packages/render/src/fields/calcLine.test.tsx`, `packages/render/src/fields/fields.test.tsx` (Selbstkontrolle)

**Interfaces:**

- Consumes: Zellen aus Task 2.
- Produces: `CalcLineField({ item, context })`; exportierte reine Funktion `calcLineLayout(stations: number[], length: number, minGap: number): { x: number[]; below: boolean[] }` (x je Station in mm ab Strichanfang; `below[k]` für Sprung k). DOM: je Zeile `<g class="ab-calcline-row">`, Bögen `path.ab-calcline-arc` mit Pfeilspitze (`polygon.ab-calcline-head`), Stationen mit `data-slot`, Hinweis `.ab-calcline-hint`.

- [ ] **Step 1: Failing tests**

```ts
it('Plus: Stationen nach rechts, Breite wächst mit dem Sprung, nicht maßstäblich', () => {
  const { x } = calcLineLayout([47, 77, 85], 130, 8);
  expect(x[1]).toBeGreaterThan(x[0]);
  expect(x[2]).toBeGreaterThan(x[1]);
  expect(x[1] - x[0]).toBeGreaterThan(x[2] - x[1]);
  expect((x[1] - x[0]) / (x[2] - x[1])).toBeLessThan(30 / 8);
});
it('Minus: Start rechts', () => {
  const { x } = calcLineLayout([83, 43, 36], 130, 8);
  expect(x[0]).toBeGreaterThan(x[2]);
});
it('Ausgleich liegt unter dem Strich', () => {
  expect(calcLineLayout([47, 87, 85], 130, 8).below).toEqual([false, true]);
});
it('fünf Sprünge: Stationen mindestens minGap auseinander, alles im Strich', () => {
  const { x } = calcLineLayout([478, 480, 500, 600, 610, 612], 130, 8);
  const sorted = [...x].sort((p, q) => p - q);
  sorted.slice(1).forEach((v, i) => expect(v - sorted[i]).toBeGreaterThanOrEqual(8 - 1e-6));
  expect(Math.min(...x)).toBeGreaterThanOrEqual(0);
  expect(Math.max(...x)).toBeLessThanOrEqual(130);
});
it('leerer Strich: Arbeitsblatt ohne Bögen, Lösungsblatt mit Bögen und Hinweis', () => {
  /* render mode 'print' → 0 .ab-calcline-arc; mode 'solution' → Bögen > 0 und Text „Auch andere Wege sind richtig.“ genau einmal */
});
it('Bögen vorgegeben: Bögen mit Pfeilspitze im Arbeitsblatt, Stationen leer', () => {
  /* print: arcs = heads = Sprünge; s1 ohne Text */
});
it('zeichnet in Rahmen ÷ Größe', () => {
  /* contentScale 2 → viewBox-Breite = width/2 */
});
// fields.test.tsx
it('Selbstkontrolle nimmt beim Rechenstrich nur die Ergebnisse', () => {
  /* linkedAnswers → nur r*.result-Werte */
});
```

Den genauen `mode`-Namen für Druck/Arbeitsblatt aus `RenderContext` übernehmen (wie die vorhandenen Tests in `fields.test.tsx`).

- [ ] **Step 2: FAIL bestätigen.**
- [ ] **Step 3: Implementieren.** Layout: Rohbreiten √|Sprung| mit Vorzeichen; kumulierte Positionen; auf `length` skalieren; Abstände unter `minGap` auf `minGap` anheben und neu skalieren. `below[k]` = Richtung von Sprung k ≠ Richtung von Sprung 0. Zeile: Gleichung links (~40 mm, Platzhalter nach `cellLook(item).placeholder`), Strich rechts bis Rand; Breite/Höhe ÷ `contentScaleOf(item)`; Bögen nur, wenn `j{k}` sichtbar (`role !== 'solution'` oder Lösungsansicht), in Lösungsfarbe bei `role === 'solution'`. Zahlen mit `data-ab-exact` nicht nötig (Schrift); Strich/Bögen ohne `data-ab-exact` (dürfen krumm). `linkedAnswers`: Zweig `linked.kind === 'calcLine'` → nur Zellen mit Slot `/\.result$/`.
- [ ] **Step 4: Grün** – `pnpm --filter @abgen/render test` → PASS.
- [ ] **Step 5: Commit** – `Rechenstrich: Darstellung`.

### Task 4: Web-App, Browsertest, Doku

**Files:**

- Modify: `apps/web/src/state/factories.ts` (`TASK_KINDS` nach Zahlenstrahl: `{ kind: 'calcLine', label: 'Rechenstrich' }`; `defaultTaskConfig`: `{ range: {min:0,max:100}, taskType:'fill', operations:['add'], strategy:'stepwise', arcs:'given', second:'tensUnits', crossing:{ tens:'with' } }`; `defaultTaskSize`: 170 × 66), `apps/web/src/components/choices/catalog.tsx` und `apps/web/src/palette/palette.tsx` (nach `'numberLine'`), `apps/web/src/components/properties/task.tsx` (`case 'calcLine'`), `CHANGELOG.md`, `docs/entscheidungen.md`
- Test: `apps/web/src/state/factories.test.ts` (falls vorhanden, sonst palette.test deckt Katalog ab), `e2e/rechenstrich.spec.ts`

**Interfaces:**

- Consumes: `allowedSeconds`, `allowedStrategies`, `normalizeCalcLineConfig` (Task 1, über `@abgen/generators` exportiert).

- [ ] **Step 1: Failing E2E** `e2e/rechenstrich.spec.ts`:
  - `fügt einen Rechenstrich ein: drei Zeilen, Bögen mit Pfeil` – `insertExercise(page, 'calcLine')`; `.ab-calcline-row` = 3; `.ab-calcline-head` > 0.
  - `leerer Strich: Druckansicht ohne Bögen, Lösungsblatt mit Bögen und Hinweis` – Einstellung „Bögen“ → „leerer Strich“; Druckansicht Arbeitsblatt 0 Bögen; Lösungsblatt Bögen und Text „Auch andere Wege sind richtig.“.
  - `Zahlenraum bis 20 stellt Form und Rechenweg passend um` – Zahlenraum „bis 20“ → Rechenweg-Auswahl ohne „Schrittweise“, gewählt „Zehnerstopp“.
  - `Ergänzen nur mit Minus` – Rechenart „Plus“ → Option „Ergänzen“ fehlt; „Minus“ → vorhanden.
- [ ] **Step 2: FAIL bestätigen** – `$S/e2e.sh rs e2e/rechenstrich.spec.ts --project=desktop-chromium`.
- [ ] **Step 3: Implementieren.** Eigenschaften: Rechenart (Plus / Minus / beides), Zahlenraum (bis 20 / 100 / 1000 → `range.max`), Zweite Zahl (aus `allowedSeconds`; Beschriftung „Einer (E)“, „Zehner und Einer (ZE)“, „Hunderter, Zehner, Einer (HZE)“), Rechenweg (aus `allowedStrategies`; „Schrittweise“, „Zehnerstopp“, „Hilfsaufgabe“, „Ergänzen“), Bögen („vorgegeben“ / „leerer Strich“), Zehnerübergang und bis 1000 Hunderterübergang (mit / ohne / egal; bei `units` ausgeblendet). Jede Änderung läuft durch `normalizeCalcLineConfig` vor dem Setzen. CHANGELOG-Abschnitt „### Rechenstrich“; `docs/entscheidungen.md` Eintrag „E-Rechenstrich“ mit den Entscheidungen 1–6 der Spec-Übergabe (Selbstkontrolle, Regeln bis 1000, Ausgleichsbogen unten, Ergänzen ≤ ¼, gemischt mit Ergänzen, Bögen nach √).
- [ ] **Step 4: Grün** – Paket-Builds (`pnpm --filter @abgen/model --filter @abgen/generators --filter @abgen/render build`), `pnpm test`, `pnpm lint`, `pnpm typecheck`, E2E `e2e/rechenstrich.spec.ts` auf desktop-chromium, android-tablet, ipad (`--workers=1`) → PASS. Danach der komplette E2E-Lauf (bekannte Last-Hänger einzeln wiederholen).
- [ ] **Step 5: Commit** – `Rechenstrich: Eigenschaften, Katalog, Browsertest, Doku`.
