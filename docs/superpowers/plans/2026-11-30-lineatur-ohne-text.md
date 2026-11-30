# Lineatur ohne Text – Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** `linedText` trägt nur noch Linien; Text darauf ist ein eigenes Textfeld, das mit der Lineatur mitwandert; alte Dokumente werden verlustfrei umgewandelt.

**Architecture:** Schemaversion 2 mit Migration 1→2 in `packages/model` (Lineatur-Geometrie zieht dafür ins Modell). Server hebt jedes gelesene Dokument an, der Editor misst umgewandelte Textfelder beim Laden genau ein. Darstellung und Editor verlieren den Lineatur-Text; Verschieben nimmt Textfelder auf der Lineatur mit.

**Tech Stack:** TypeScript, Zod, React, Tiptap, Zustand/Immer, Fastify, Vitest, Playwright; pnpm-Workspace.

**Spec:** `docs/superpowers/specs/2026-11-30-lineatur-ohne-text-design.md`

## Global Constraints

- `CURRENT_SCHEMA_VERSION` wird `2`; `MIGRATIONS[1]` führt 1→2, Migrationen werden nie rückwirkend geändert.
- Längen in mm, Positionen auf 0,1 mm gerundet (`round1`), Schriftgrößen in pt.
- Neue Text-ID bei der Umwandlung: `` `${linedId}-text` ``.
- Kommentare, Bezeichner in der Oberfläche und Commit-Texte auf Deutsch, wie im Projekt.
- Jede Task endet mit `pnpm typecheck`, `pnpm lint`, `pnpm format:check` und den Tests ihres Pakets grün.
- E2E nur mit freiem Port 3000 (`npx playwright test`); der gebaute Stand ist Voraussetzung (`pnpm build`).

## Review Focus

- Lineatur mit Text **und** Textfluss-Verweis eines anderen Feldes auf sie → Verweis zeigt nach der Migration auf das neue Textfeld, `checkReferences` bleibt ohne Fund (Task 1).
- Lineatur mit `ratio: "font"` und eigener `fontSize` → Zeilenhöhe nach der Migration gleich (±0,1 mm) (Task 1).
- Gemeinsamer Bearbeitungsstand (Yjs-Snapshot) mit Version-1-Daten → Server liefert Version 2 aus (Task 2).
- Umgewandeltes Textfeld, dessen Schrift beim Öffnen noch nicht geladen ist → Grundlinie trotzdem auf der Schreiblinie, kein Undo-Eintrag (Task 5).
- Lineatur verschieben, auf der ein **gesperrtes** oder ein **schon mitgewähltes** Textfeld liegt → gesperrtes bleibt, mitgewähltes bewegt sich genau einmal (Task 6).

---

### Task 1: Modell – Geometrie ins Modell, Schema 2, Migration 1→2

**Files:**

- Create: `packages/model/src/lineature.ts`, `packages/model/src/lineature.test.ts`
- Modify: `packages/model/src/items.ts` (linedText ohne Text, `pendingLineatureFit` am Textfeld), `packages/model/src/document.ts` (`CURRENT_SCHEMA_VERSION = 2`), `packages/model/src/migrate.ts`, `packages/model/src/validate.ts:123` (Textfluss nur in `text`/`bubble`), `packages/model/src/starters.ts`, `packages/model/src/example.ts`, `packages/model/src/index.ts`, `docs/ARBEITSAUFTRAG.md:400`
- Test: `packages/model/src/migrate.test.ts`

**Interfaces:**

- Produces (in `@abgen/model`):
  - `GRADE_ROW_HEIGHT: Record<Grade, Mm>` (1:12, 2:10, 3:8, 4:6)
  - `interface LineatureRow { top; ascender; xHeight; baseline; descender; height }`, `interface LineatureGeometry { rows; rowHeight; zones: [number, number, number] }`
  - `lineatureGeometry(item: Pick<LinedTextItem, 'grade' | 'ratio' | 'lineHeightPercent' | 'height'>): LineatureGeometry` – ohne Schrift-Option; `ratio` nur noch `'auto' | '1:1:1' | '1:2:1'`
  - `lineatureFontSizePt(geometry: LineatureGeometry): number`
  - `lineHeightForRow(rowHeight: Mm, fontSizePt: number): number` (80–400, zwei Nachkommastellen)
  - `estimatedBaselineOffset(fontSizePt: number, lineHeightPercent: number, paddingMm: number): Mm` = `padding + (L − F)/2 + 0,8·F`
  - `upgradeDocument(raw: unknown): unknown` = `migrate(raw).document` (für Lesepfade)
  - Textfeld: `pendingLineatureFit?: true`
- `packages/render` exportiert die verschobenen Namen weiter (Task 3).

- [ ] **Step 1: Tests schreiben** in `migrate.test.ts`:
  - `wandelt eine Lineatur mit Text in Lineatur plus Textfeld`: v1-Dokument mit linedText `{id:'l1', x:10, y:50, width:170, height:48, grade:1, ratio:'1:2:1', lineHeightPercent:100, content:'Mama', effects:[], writingHouse:'left'}` → Seite enthält `['l1','l1-text']` in dieser Reihenfolge; `l1` hat keine Schlüssel `content|effects|font|fontSize|padding|autoHeight`; `l1-text` hat `type:'text'`, den Inhalt „Mama“, `autoHeight:true`, `pendingLineatureFit:true`, `fontSize === lineatureFontSizePt(geometry)`, `(ptToMm(fontSize)·lineHeightPercent/100) ≈ 12` (±0,05), `x` > 10 (Einzug wegen Haus), `|y + estimatedBaselineOffset(...) − (50 + rows[0].baseline)| < 0,05`.
  - `lässt leere Lineaturen ohne Textfeld`: leerer Inhalt → kein zusätzliches Feld.
  - `lenkt Textfluss auf das neue Textfeld um`: Feld `t0` mit `flowTo:'l1'` → danach `flowTo:'l1-text'`; `checkReferences` des Ergebnisses ist leer.
  - `rechnet ratio "font" in gleiche Zeilenhöhe um`: `ratio:'font', fontSize:20, lineHeightPercent:150` → `ratio:'auto'`, `lineatureGeometry(...).rowHeight` gleich der alten (`ptToMm(20)·2·1,5`) ±0,1, `lineHeightPercent` in 100–300.
  - `das Ergebnis besteht das Schema 2` (`documentSchema.safeParse(...).success`).
- [ ] **Step 2:** `pnpm --filter @abgen/model test` → neue Tests FAIL.
- [ ] **Step 3: Implementieren.** Geometrie aus `packages/render/src/fields/lineature.tsx` (Funktionen `zonesFor`, `lineatureGeometry`, `lineatureFontSizePt`, `GRADE_ROW_HEIGHT`) und `lineHeightForRow` aus `packages/render/src/lineatureSnap.ts` nach `lineature.ts` verschieben (pt↔mm: 25,4/72). Migration als `MIGRATIONS[1]` (arbeitet auf rohen Objekten): Einzug links/rechts je `1,5` bzw. `houseWidth + 1,5` mit `houseWidth = min(width·0,12, rowHeight·0,46)`; Textfeld-`x = l.x + einzugLinks − 1`, `width = l.width − einzugLinks − einzugRechts + 2`, `padding: 1`, Höhe = Lineaturhöhe; `fontSize = alt.fontSize ?? lineatureFontSizePt`; `font`, `effects`, `content` übernehmen. Starter und Beispiel ohne Text-Schlüssel.
- [ ] **Step 4:** `pnpm --filter @abgen/model test` → PASS.
- [ ] **Step 5: Commit** `Modell: Lineatur ohne Text, Schemaversion 2 mit Migration`

### Task 2: Server – Dokumente beim Lesen anheben

**Files:**

- Modify: `apps/server/src/repositories/postgres.ts` (Zeilen mit `row.body as WorksheetDocument` und `snapshotBody`), `apps/server/src/repositories/memory.ts:112,250`, `apps/server/src/platform/collab-state.ts` (`snapshotBody`)
- Test: `apps/server/src/documents.test.ts`

**Interfaces:**

- Consumes: `upgradeDocument(raw: unknown): unknown` (Task 1)
- Produces: alle Repository-Lesewege (`get`, Revisionen, Vorlagen, Schulbibliothek, Freigaben, Vorschaubild) liefern Version-2-Dokumente.

- [ ] **Step 1: Test** `liefert gespeicherte Version-1-Dokumente als Version 2 aus`: ein v1-Body mit beschriebener Lineatur direkt in die Speicher-Schicht legen (Memory-Repository), `GET /api/documents/:id` → `schemaVersion === 2`, Feld `<id>-text` vorhanden. Zweiter Test für eine Revision (`GET …/revisions/1`). Dritter Test: `snapshotBody` eines gemeinsamen Bearbeitungsstands mit v1-Daten liefert `schemaVersion === 2`.
- [ ] **Step 2:** `pnpm --filter @abgen/server test` → FAIL.
- [ ] **Step 3:** Eine Hilfsfunktion `storedDocument(raw: unknown): WorksheetDocument` im Repository-Paket (`upgradeDocument` + Cast) an jeder Lesestelle verwenden, auch für `pagePreviewSvg(...)`.
- [ ] **Step 4:** Server-Tests PASS.
- [ ] **Step 5: Commit** `Server: gespeicherte Dokumente beim Lesen anheben`

### Task 3: Darstellung – Lineatur zeichnet nur Linien

**Files:**

- Modify: `packages/render/src/fields/lineature.tsx` (Text, `useBaselineOffset`, Schrift-Option entfernen; Geometrie aus `@abgen/model` re-exportieren), `packages/render/src/lineatureSnap.ts` (`lineatureTargets` ohne `item.fontSize`, `lineHeightForRow` re-exportieren), `packages/render/src/fields/text.tsx` (`textBoxStyle` nur `TextItem | BubbleItem`), `packages/render/src/fields/placeholder.tsx`, `packages/render/src/fields/fields.test.tsx`, `packages/render/src/lineatureSnap.test.ts`

**Interfaces:**

- Consumes: Geometrie-API aus Task 1.
- Produces: `LinedTextContent({ item, context })` zeichnet nur SVG; `lineatureTargets(items, exclude?)` (Parameter `defaultFontSize` entfällt).

- [ ] **Step 1: Test** in `fields.test.tsx`: `zeichnet keinen Text in der Lineatur` – Markup einer Lineatur enthält kein `ab-lined-text`. Bestehende Lineatur-Tests an die neue Signatur anpassen.
- [ ] **Step 2:** `pnpm --filter @abgen/render test` → FAIL.
- [ ] **Step 3:** Umsetzen; Aufrufer von `lineatureTargets` in `apps/web` mitziehen.
- [ ] **Step 4:** `pnpm --filter @abgen/render test` und `pnpm typecheck` → PASS.
- [ ] **Step 5: Commit** `Darstellung: Lineatur zeichnet nur Linien`

### Task 4: Editor – kein Schreiben mehr in Lineaturen

**Files:**

- Modify: `apps/web/src/components/Canvas.tsx` (Bearbeiten nur `text`/`bubble`/`task`), `apps/web/src/components/TextEditor.tsx` (`EditableTextItem = TextItem | BubbleItem`), `apps/web/src/commands/commands.ts` (`writableSelection`), `apps/web/src/hooks/useCanvasInteraction.ts` (`WRITABLE`), `apps/web/src/components/SpellcheckPanel.tsx`, `apps/web/src/components/PropertiesPanel.tsx:172`, `apps/web/src/components/properties/fields.tsx` (Lineatur-Panel ohne Text-Abschnitt, Linienverhältnis ohne „nach Schriftgröße“), `apps/web/src/hooks/useAutoHeight.ts`, `apps/web/src/state/actions.ts` (`setItemContent`, `replaceWord`), `apps/web/src/state/factories.ts`, `apps/web/src/state/items.ts` (`baselineOf` für Lineatur = erste Schreiblinie aus der Geometrie), Textfluss-Auswahl („Textfluss weiter in“) ohne Lineaturen
- Test: `apps/web/src/state/textFlow.test.ts`, `apps/web/src/state/actions.test.ts`

- [ ] **Step 1: Tests:** `Eingabetaste öffnet keine Lineatur` (Lineatur gewählt → Befehl `edit.writeText` nicht verfügbar); `baselineOf liefert die erste Schreiblinie der Lineatur` (y 50, Klasse 1, 1:1:1 → 58).
- [ ] **Step 2:** `pnpm --filter @abgen/web test` → FAIL.
- [ ] **Step 3:** Umsetzen; Toolbar-Hinweis der Lineatur bleibt „Schreiblineatur Klasse 1–4“.
- [ ] **Step 4:** Web-Tests und `pnpm typecheck` → PASS.
- [ ] **Step 5: Commit** `Editor: Lineaturen sind keine Textfelder mehr`

### Task 5: Editor – umgewandelte Textfelder genau einmessen

**Files:**

- Create: `apps/web/src/state/settle.ts`
- Modify: `apps/web/src/App.tsx` (`openDocument`), `apps/web/src/state/collab.ts` (beide `load(...)`-Stellen), `apps/web/src/text/baseline.ts` (Schrift vor dem Messen laden)
- Test: `apps/web/src/state/settle.test.ts`

**Interfaces:**

- Consumes: `snapTextToLineature`, `lineatureTargets` (Task 3), `baselineOffsetFor` (`apps/web/src/text/baseline.ts`)
- Produces: `settlePendingTexts(document: WorksheetDocument): Promise<WorksheetDocument>` – lädt je betroffener Schrift `document.fonts.load(...)`, setzt `y`/`fontSize`/`lineHeightPercent` aus dem Einrasten, entfernt `pendingLineatureFit`; gibt dasselbe Objekt zurück, wenn nichts zu tun ist. Läuft **vor** `useEditorStore.load(...)`, also ohne Undo-Eintrag.

- [ ] **Step 1: Tests:** `entfernt die Markierung und rastet ein` (Text mit Markierung über Lineatur → ohne Markierung, `y` aus `snapTextToLineature`); `lässt Dokumente ohne Markierung unverändert` (`toBe` dasselbe Objekt); `entfernt die Markierung auch ohne passende Lineatur`.
- [ ] **Step 2:** `pnpm --filter @abgen/web test` → FAIL.
- [ ] **Step 3:** Umsetzen; in `App.openDocument` und `collab.ts` vor `load` aufrufen.
- [ ] **Step 4:** Web-Tests PASS.
- [ ] **Step 5: Commit** `Editor: umgewandelte Textfelder beim Öffnen einmessen`

### Task 6: Editor – Textfelder fahren mit der Lineatur mit

**Files:**

- Modify: `apps/web/src/state/items.ts` (neu `ridersOf`), `apps/web/src/hooks/useCanvasInteraction.ts` (Mitfahrer in `startRects` beim Verschieben), `apps/web/src/state/actions.ts` (`moveSelectionBy` nimmt Mitfahrer mit)
- Test: `apps/web/src/state/actions.test.ts`

**Interfaces:**

- Produces: `ridersOf(items: readonly Item[], movingIds: readonly string[]): string[]` – nicht gesperrte `text`-Felder, die in der Ebenenfolge über einer bewegten Lineatur liegen, nicht selbst bewegt werden und deren Rechteck in der Lineatur liegt (Toleranz 1 mm seitlich, 3 mm oben/unten, wie im Grundschulbuch).

- [ ] **Step 1: Tests:** `nimmt Text auf der Lineatur mit` (Pfeiltaste 5 mm → Text +5 mm); `lässt gesperrten Text liegen`; `bewegt mitgewählten Text nur einmal`; `lässt Text unter der Lineatur (Ebene darunter) liegen`.
- [ ] **Step 2:** FAIL.
- [ ] **Step 3:** Umsetzen (Ziehen: Mitfahrer zu `startRects` hinzufügen, sie gehören zum selben Undo-Schritt).
- [ ] **Step 4:** PASS.
- [ ] **Step 5: Commit** `Editor: Text fährt mit der Lineatur mit`

### Task 7: E2E, Dokumentation, Gesamtprüfung

**Files:**

- Modify: `e2e/unterricht.spec.ts:12-40`, `e2e/druckansicht.spec.ts:168-191` (Fixtures ohne Lineatur-Text; der beschriebene Fall wird ein Textfeld), `e2e/grundfelder.spec.ts` (neue Tests), `CHANGELOG.md`, `docs/architektur.md` (Absatz Migration)
- Screenshot `e2e/__screenshots__/druckansicht.spec.ts/lineatur.png` neu aufnehmen.

- [ ] **Step 1: E2E-Tests:** `wandelt ein altes Blatt mit Lineatur-Text um` (v1-Dokument per API mit beschriebener Lineatur anlegen, öffnen → `.item-text` enthält den Text, Grundlinie <0,4 mm neben einer Schreiblinie, „Rückgängig“ deaktiviert); `Text fährt beim Ziehen der Lineatur mit`; `Doppelklick auf eine Lineatur öffnet keinen Texteditor`.
- [ ] **Step 2:** `pnpm build && npx playwright test --project=desktop-chromium e2e/grundfelder.spec.ts` → neue Tests PASS.
- [ ] **Step 3:** `npx playwright test --project=desktop-chromium e2e/druckansicht.spec.ts -g "Lineaturen" --update-snapshots`, Bild ansehen.
- [ ] **Step 4:** Gesamt: `pnpm typecheck && pnpm lint && pnpm format:check && pnpm test && npx playwright test` → alles grün.
- [ ] **Step 5: Commit** `Lineatur ohne Text: E2E, Doku, Changelog`
