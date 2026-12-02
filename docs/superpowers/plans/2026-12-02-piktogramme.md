# Piktogramme für die Grundschule – Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 39 Piktogramme in Tabler-Optik (12 bisherige ersetzt, 27 neu), Auswahl als gruppiertes Bildraster, wahlweise farbige Kachel mit runden Ecken.

**Architecture:** Ein Skript kopiert die gewählten Tabler-Pfade einmalig in eine eingecheckte TS-Datei im Render-Paket; vier eigene Zeichnungen liegen daneben. Das Modell erweitert das `symbol`-Enum und bekommt `background?`. Die Web-Oberfläche ersetzt die Text-Chips durch einen `PictogramPicker` (eine Radiogruppe „Symbol“ mit vier Überschriften) und zwei `ColorField`s.

**Tech Stack:** TypeScript, React, Zod, Vitest (jsdom), Playwright, `@tabler/icons@3.55.0` (nur devDependency).

**Spec:** `docs/superpowers/specs/2026-12-02-piktogramme-design.md`

## Global Constraints

- Tabler Icons **3.55.0**, MIT, exakt festgelegt (`"@tabler/icons": "3.55.0"`), nur Entwicklungsabhängigkeit im Wurzel-`package.json`.
- Nichts wird zur Laufzeit aus dem Netz geladen; kein Lizenzhinweis auf dem Blatt.
- Alle 12 bisherigen Schlüssel bleiben gültig: `cut glue paint read write listen speak partner group think check computer`.
- `viewBox="0 0 24 24"`, `strokeWidth={1.6}`, runde Enden/Ecken, `fill="none"`.
- Kachel: Abstand ≈ 15 %, Eckenradius ≈ 22 % der Kachelseite, kein Rand, `print-color-adjust: exact`.
- Oberfläche Deutsch, Bezeichner Englisch. Nicht pushen. Kein Dark Mode.

## Review Focus

1. Altes Blatt mit jedem der 12 bisherigen Schlüssel und ohne `background` lädt und zeigt ein Symbol ohne Kachel → Task 1 Test „alte Schlüssel“ und Task 2 Test „ohne Hintergrund keine Kachel“.
2. Handgezeichneter Stil an: Piktogramm-Pfad bleibt exakt, Kachel bleibt glatt → Task 2 Test mit `roughenSvg` / `collectHtmlOutlines`.
3. Schmales oder flaches Feld (z. B. 30 × 12 mm): Kachel bleibt quadratisch und ragt nicht aus dem Feld → Task 2 Test (Kachel nutzt `aspect-ratio: 1` und `max-height: 100%`).
4. Beschriftung „mitziehen“ nur, wenn sie noch einer Vorgabe entspricht; eigene Beschriftung bleibt → Task 3 Test.
5. Tastatur: Pfeiltasten wandern durch alle 39 Symbole über Gruppengrenzen hinweg → Task 3 Test.

---

### Task 1: Symbole – Modell, Tabler-Übernahme, eigene Zeichnungen

**Files:**

- Modify: `package.json` (devDependency, Skript `"pictograms": "node scripts/pictograms.mjs"`)
- Create: `scripts/pictograms.mjs`
- Create: `packages/render/src/fields/pictograms.generated.ts` (Ausgabe des Skripts, eingecheckt)
- Create: `packages/render/src/fields/pictograms.own.ts`
- Modify: `packages/model/src/items.ts:463-483`
- Modify: `packages/render/src/fields/formats.tsx:440-462` (alte Pfadtabelle entfällt)
- Test: `packages/model/src/pictogram.test.ts` (neu), `packages/render/src/fields/pictograms.test.ts` (neu)

**Interfaces:**

- Produces: `PICTOGRAM_SYMBOLS` (readonly Tupel der 39 Schlüssel in der Reihenfolge der Spec-Tabellen) exportiert aus `@abgen/model`; `pictogramItemSchema.symbol = z.enum(PICTOGRAM_SYMBOLS)`; `PictogramItem['background']?: Color`.
- Produces: `PICTOGRAM_PATHS: Record<PictogramSymbol, string>` (weiter aus `formats.tsx` exportiert), zusammengesetzt aus `TABLER_PATHS` (generated) und `OWN_PATHS` (`circleTime glue encircle pencils`). Typ `PictogramSymbol = PictogramItem['symbol']`.

- [ ] **Step 1: Failing tests schreiben**

`packages/model/src/pictogram.test.ts`:

```ts
it('kennt 39 Symbole, darunter alle bisherigen', () => {
  expect(PICTOGRAM_SYMBOLS).toHaveLength(39);
  for (const old of [
    'cut',
    'glue',
    'paint',
    'read',
    'write',
    'listen',
    'speak',
    'partner',
    'group',
    'think',
    'check',
    'computer',
  ])
    expect(PICTOGRAM_SYMBOLS).toContain(old);
});
it('alte Schlüssel: Blatt ohne background ist gültig', () => {
  /* pictogramItemSchema.parse je alter Schlüssel ohne background → ok */
});
it('background nimmt Farbe oder Token, lehnt Unsinn ab', () => {
  // '#1f5fbf' ok, 'accent' ok, 'blau' → Fehler
});
```

`packages/render/src/fields/pictograms.test.ts`:

```ts
it('jedes Symbol hat einen Pfad ohne Tabler-Hintergrundrechteck', () => {
  for (const symbol of PICTOGRAM_SYMBOLS) {
    expect(PICTOGRAM_PATHS[symbol]).toMatch(/^M/);
    expect(PICTOGRAM_PATHS[symbol]).not.toContain('M0 0h24v24H0z');
  }
});
it('eigene Zeichnungen bleiben im Raster 0–24', () => {
  /* alle Zahlen in OWN_PATHS-Absolutkoordinaten zwischen 0 und 24 – grob per Regex auf Zahlen nach M/L */
});
```

- [ ] **Step 2: Tests laufen lassen**

Run: `pnpm --filter @abgen/model test -- pictogram && pnpm --filter @abgen/render test -- pictograms`
Expected: FAIL („PICTOGRAM_SYMBOLS is not exported“ bzw. Modul fehlt)

- [ ] **Step 3: Modell erweitern** – `PICTOGRAM_SYMBOLS` in `items.ts` (über dem Schema, Reihenfolge wie Spec), Enum daraus, `background: colorSchema.optional()` mit Kommentar „Kachelfarbe; ohne Angabe keine Kachel“. Export im Model-Index prüfen.

- [ ] **Step 4: Skript `scripts/pictograms.mjs`** – enthält die Zuordnung Schlüssel → Tabler-Name (35 Einträge laut Spec), liest `node_modules/@tabler/icons/icons/outline/<name>.svg`, verlangt, dass nur `<path …>`-Elemente vorkommen (sonst `process.exit(1)` mit Namen), wirft `M0 0h24v24H0z` weg, verbindet die übrigen `d` mit Leerzeichen, schreibt `TABLER_PATHS` sortiert nach Spec-Reihenfolge mit Kopfkommentar „Erzeugt von scripts/pictograms.mjs aus @tabler/icons 3.55.0 (MIT, © Paweł Kuna) – nicht von Hand ändern“. Liest die Version aus `node_modules/@tabler/icons/package.json` und bricht ab, wenn sie nicht 3.55.0 ist. Danach `pnpm install`, `pnpm pictograms`.

- [ ] **Step 5: Eigene Zeichnungen `pictograms.own.ts`** – `OWN_PATHS` für `circleTime`, `glue`, `encircle`, `pencils`; Ausgangspunkt sind die Skizzen aus der Vorschau (Kopie in Anhang A unten), Feinschliff erlaubt, Raster 24 × 24, nur Linien.

- [ ] **Step 6: `formats.tsx`** – alte Tabelle durch `PICTOGRAM_PATHS = { ...TABLER_PATHS, ...OWN_PATHS }` ersetzen, typisiert als `Record<PictogramSymbol, string>` (fehlt ein Schlüssel, scheitert `tsc`).

- [ ] **Step 7: Tests + Typprüfung**

Run: `pnpm --filter @abgen/model test && pnpm --filter @abgen/render test && pnpm typecheck && node scripts/pictograms.mjs && git diff --exit-code packages/render/src/fields/pictograms.generated.ts`
Expected: alles grün; zweiter Skriptlauf ändert nichts.

- [ ] **Step 8: Commit** – `Piktogramme: 39 Symbole aus Tabler und eigene Zeichnungen`

---

### Task 2: Darstellung – Kachel und Ausnahme im handgezeichneten Stil

**Files:**

- Modify: `packages/render/src/fields/formats.tsx` (`PictogramContent`)
- Modify: `packages/render/src/styles.ts:431-452`
- Test: `packages/render/src/fields/fields.test.tsx` (Block bei Zeile ~1490), `packages/render/src/handDrawn/exceptions.test.tsx`

**Interfaces:**

- Consumes: `PictogramItem.background`, `PICTOGRAM_PATHS` (Task 1), `resolveColor(color, setup)`, `EXACT`, `roughenSvg`, `collectHtmlOutlines` aus `handDrawn/collect.ts`.
- Produces: DOM `div.ab-pictogram > div.ab-pictogram-tile[style background] > svg[data-ab-exact]` (Kachel-`div` nur mit `background`), danach `span.ab-pictogram-label`.

- [ ] **Step 1: Failing tests**

In `fields.test.tsx`:

```ts
it('Piktogramm ohne Hintergrund: keine Kachel', () => {
  expect(html).not.toContain('ab-pictogram-tile');
});
it('Piktogramm mit Hintergrund: Kachel in Farbe, Beschriftung außerhalb', () => {
  // background '#1f5fbf', color '#ffffff'
  // .ab-pictogram-tile vorhanden, style background enthält #1f5fbf, svg stroke #ffffff,
  // .ab-pictogram-label ist kein Nachfahre von .ab-pictogram-tile
});
it('Kachel-Token wird aufgelöst', () => {
  /* background 'accent' → resolveColor-Ergebnis im style */
});
```

In `exceptions.test.tsx`:

```ts
it('Piktogramm bleibt exakt, Kachel bleibt glatt', () => {
  // render pictogram mit background
  // roughened(host).replaced → Länge 0
  // collectHtmlOutlines(host, offsetMeasure).outlines → Länge 0 (Kachel hat keinen Rand)
});
```

CSS-Test (in `fields.test.tsx` oder bestehendem Styles-Test): `FIELD_CSS` enthält `.ab-pictogram-tile` mit `aspect-ratio: 1`, `max-height: 100%`, `border-radius: 22%`, `padding: 15%`, `print-color-adjust: exact`.

- [ ] **Step 2: Run** `pnpm --filter @abgen/render test` → Expected: die neuen Tests FAIL.

- [ ] **Step 3: Umsetzen** – `PictogramContent`: `data-ab-exact` am `<path>`; mit `item.background` das `svg` in `div.ab-pictogram-tile` mit `style={{ background: resolveColor(item.background, setup) }}` packen. CSS: Kachel `flex: 1; min-height: 0; aspect-ratio: 1; max-height: 100%; max-width: 100%; box-sizing: border-box; padding: 15%; border-radius: 22%; display: flex; -webkit-print-color-adjust: exact; print-color-adjust: exact;`, darin `svg { width: 100%; height: 100%; }`.

- [ ] **Step 4: Run** `pnpm --filter @abgen/render test` → Expected: PASS (alle).

- [ ] **Step 5: Commit** – `Piktogramme: farbige Kachel, im handgezeichneten Stil exakt`

---

### Task 3: Auswahl im Eigenschaftenfeld

**Files:**

- Create: `apps/web/src/components/properties/pictograms.ts` (Gruppen und Beschriftungen)
- Create: `apps/web/src/components/properties/PictogramPicker.tsx`
- Modify: `apps/web/src/components/properties/media.tsx:23-70`
- Modify: CSS der Eigenschaften (dort, wo `.icon-choices` gestylt ist; Datei per `grep -rn "icon-choices" apps/web/src --include=*.css` finden)
- Test: `apps/web/src/components/properties/PictogramPicker.test.tsx`

**Interfaces:**

- Consumes: `PICTOGRAM_SYMBOLS`, `PictogramItem` (Task 1), `PICTOGRAM_PATHS` aus `@abgen/render` (Export ergänzen, falls `index.ts` ihn nicht weiterreicht), `ColorField` aus `shared.tsx`, `setItemProperty`.
- Produces: `PICTOGRAM_GROUPS: { title: string; symbols: { value: PictogramSymbol; label: string }[] }[]` (Titel: „Arbeitsformen“, „Tätigkeiten“, „Material“, „Organisation“; Beschriftungen exakt wie Spec-Tabellen); `pictogramLabel(symbol): string`; `<PictogramPicker value onChange />` – ein Element `role="radiogroup" aria-label="Symbol"`, darin je Gruppe `<h4>` und Buttons `role="radio" aria-checked data-choice-value={symbol}` mit kleinem SVG und Beschriftung; roving `tabIndex` wie `IconChoices`.

- [ ] **Step 1: Failing tests** (`PictogramPicker.test.tsx`, Stil wie `IconChoices.test.tsx`):

```ts
it('Gruppen decken alle 39 Symbole genau einmal ab', () => {
  expect(PICTOGRAM_GROUPS.flatMap((g) => g.symbols.map((s) => s.value)).sort()).toEqual(
    [...PICTOGRAM_SYMBOLS].sort(),
  );
  expect(PICTOGRAM_GROUPS.map((g) => g.title)).toEqual([
    'Arbeitsformen',
    'Tätigkeiten',
    'Material',
    'Organisation',
  ]);
});
it('zeigt Überschriften und markiert das gewählte Symbol', () => {
  /* value 'ruler' → [data-choice-value=ruler][aria-checked=true], Text „Material“ */
});
it('Klick meldet den Schlüssel', () => {
  /* click abacus → onChange('abacus') */
});
it('Pfeil rechts springt über die Gruppengrenze', () => {
  /* Fokus auf 'quiet' (letztes Arbeitsformen), ArrowRight → onChange('read') und Fokus dort */
});
```

In einem Test für `PictogramProperties` (gleiche Datei):

```ts
it('Beschriftung zieht nur mit, solange sie eine Vorgabe ist', () => {
  /* label 'Ausschneiden' → Wahl 'ruler' setzt 'Lineal'; label 'Mein Text' bleibt */
});
it('zeigt Symbolfarbe und Hintergrund, Hintergrund startet mit „ohne“', () => {
  /* radiogroups 'Symbolfarbe' und 'Hintergrund'; Hintergrund value '' checked */
});
```

Store-Aufrufe über `vi.mock('../../state/actions.js')` beobachten (`setItemProperty`).

- [ ] **Step 2: Run** `pnpm --filter @abgen/web test -- PictogramPicker` → Expected: FAIL (Module fehlen).

- [ ] **Step 3: Umsetzen** – `pictograms.ts`, `PictogramPicker.tsx`, `PictogramProperties` nutzt Picker; darunter Beschriftung (unverändert), dann `ColorField label="Symbolfarbe"` (`item.color`, „ohne“ = Textfarbe) und `ColorField label="Hintergrund"` (`item.background`, `null` → Feld löschen). Raster: 4 Spalten, Buttons ≥ 44 px hoch (Tablet).

- [ ] **Step 4: Run** `pnpm --filter @abgen/web test && pnpm typecheck && pnpm lint` → Expected: grün.

- [ ] **Step 5: Commit** – `Piktogramme: Auswahl als Bildraster, Symbol- und Hintergrundfarbe`

---

### Task 4: Browserprüfung, Doku, Lizenz

**Files:**

- Modify: `e2e/endausbau.spec.ts:118-124`
- Create: `e2e/piktogramme.spec.ts`
- Create: `docs/lizenzen/tabler-icons.txt` (MIT-Text aus `node_modules/@tabler/icons/LICENSE`)
- Modify: `README.md` (Abschnitt „Lizenzen“), `CHANGELOG.md`, `docs/entscheidungen.md` (neuer Eintrag „E-Piktogramme“: Tabler, alle ersetzt, Kachel, exakt im handgezeichneten Stil)

**Interfaces:**

- Consumes: `insertFromToolbar`, `chooseProperty`, `openPrintView`, `signInWithDocument` aus `e2e/helpers.ts`; DOM aus Task 2/3.

- [ ] **Step 1: E2E schreiben** (`piktogramme.spec.ts`):

```ts
test(
  'Lineal wählen, Beschriftung zieht mit' /* chooseProperty(props,'Symbol','ruler') → data-symbol=ruler, Text 'Lineal' */,
);
test(
  'Hintergrund Blau mit weißem Symbol erscheint in der Druckansicht' /* chooseProperty 'Hintergrund' '#1f5fbf', 'Symbolfarbe' '#ffffff', speichern, Druckansicht: .ab-pictogram-tile computed backgroundColor 'rgb(31, 95, 191)', border-radius > 0 */,
);
test(
  'handgezeichneter Stil: Piktogramm ohne krumme Linien' /* setHandDrawn an, .item-pictogram [data-ab-rough-gen] path → Anzahl 0 */,
);
test(
  'Sichtprobe aller 39 Symbole' /* nur bei SICHTPROBE=dir und desktop-chromium; je Symbol wählen und Feld-Screenshot */,
);
```

Bestehender Test in `endausbau.spec.ts` bleibt gültig (Radiogruppe heißt weiter „Symbol“); nur prüfen.

- [ ] **Step 2: Run** Pakete bauen, API-Server auf :3000 stoppen, dann `$S/e2e.sh piktogramme` und `$S/e2e.sh endausbau` (iPad mit `--workers=2`). Expected: grün in allen drei Projekten (Sichtprobe übersprungen).

- [ ] **Step 3: Doku und Lizenz** schreiben; `pnpm format:check && pnpm lint`.

- [ ] **Step 4: Sichtprobe** `SICHTPROBE=$S/pikto $S/e2e.sh piktogramme --project=desktop-chromium`, Bilder ansehen; eigene Zeichnungen bei Bedarf nachbessern (dann Task-1-Tests erneut).

- [ ] **Step 5: Volle Suite** `pnpm test` und alle E2E; API-Server wieder starten.

- [ ] **Step 6: Commit** – `Piktogramme: Browserprüfung, Doku, Lizenz`

---

## Anhang A – Skizzen der eigenen Zeichnungen

```ts
glue:       ['M9 10h6v10a1 1 0 0 1 -1 1h-4a1 1 0 0 1 -1 -1z', 'M10 10v-4a2 2 0 0 1 4 0v4', 'M9 14h6']
circleTime: Mitte Kreis r=3 um (12,12) + 6 Köpfe r=1.6 bei (19,12) (15.5,18.06) (8.5,18.06) (5,12) (8.5,5.94) (15.5,5.94)
encircle:   ['M5 9c2 -3 6 -4 10 -3.5s6 3 5.5 6s-4 6 -9 6s-8 -2.5 -8 -5.5c0 -1.5 1 -3 2.5 -4', 'M9 11h6', 'M9 14h4']
pencils:    je Stift 'M{x} 21v-12l1.5 -4l1.5 4v12' + 'M{x} 9h3' für x = 5, 10.5, 16
```

Kreise als zwei Bögen: `M{cx} {cy}m-{r} 0a{r} {r} 0 1 0 {2r} 0a{r} {r} 0 1 0 -{2r} 0`.
