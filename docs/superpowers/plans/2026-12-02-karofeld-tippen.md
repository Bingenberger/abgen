# Karofeld tippen – Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans.

**Goal:** Zeichen direkt ins Karofeld tippen, Umschalter Schreiben/Ausmalen in der Feld-Karte.

**Spec:** `docs/superpowers/specs/2026-12-02-karofeld-tippen-design.md`

## Global Constraints

Oberfläche Deutsch, Bezeichner Englisch. Nicht pushen. Tablet-tauglich (Bildschirmtastatur).

## Review Focus

1. Globale Kürzel (Entf löscht Feld, Pfeile verschieben Feld) dürfen beim Tippen nicht greifen → Task 2 Test.
2. Ausgemaltes Kästchen behält beim Beschriften seinen Zustand und umgekehrt → Task 1 Test.
3. Cursor am Rasterende (letzte Zelle) bleibt im Raster → Task 1 Test.
4. Eigenschaften-Textfeld zeigt nach dem Tippen den neuen Stand → Task 2 Test.
5. Raster mit schmalen Spalten (Komma) → Navigation zählt Spalten, nicht mm → Task 1 Test.

### Task 1: Aktionen und Navigation

**Files:** `apps/web/src/state/tableActions.ts`, neu `apps/web/src/state/gridCursor.ts`; Tests `apps/web/src/state/gridTyping.test.ts`.

**Produces:** `gridSetCellLabel(id, row, col, label: string | null): void` (behält `state`/`color`; leeres Kästchen ohne Zeichen und Zustand `empty` wird entfernt); `moveGridCursor(cursor: {row, col}, key: 'right'|'left'|'up'|'down'|'next'|'back'|'newline', size: {rows, cols}): {row, col}` (rechts am Zeilenende → nächste Zeile Anfang; am Rasterende bleiben; links am Anfang → vorige Zeile Ende).

- [ ] Tests (RED): Zeichen setzen/ersetzen/löschen; Zustand bleibt; Navigation inkl. Rasterende und Zeilenumbruch.
- [ ] Umsetzen, GREEN, Commit „Karofeld: Zeichen je Kästchen setzen, Cursor bewegen“.

### Task 2: Schreiben im Raster, Umschalter, Eigenschaften

**Files:** `apps/web/src/components/GridOverlay.tsx`, neu `apps/web/src/state/gridModeStore.ts` (`mode: 'write'|'paint'`, `cursor: {itemId,row,col}|null`), `apps/web/src/components/editor/cardQuick.tsx` (Knöpfe „Schreiben“/„Ausmalen“, `aria-pressed`), `apps/web/src/components/properties/fields.tsx` (Textfeld folgt `cells`), CSS `apps/web/src/workspace.css` (`.grid-cursor`); Test `apps/web/src/components/GridOverlay.test.tsx`.

- [ ] Tests (RED): im Modus Schreiben setzt Klick den Cursor (kein Ausmalen); Tippen „12+3“ ruft `gridSetCellLabel` für 0:0…0:3; ArrowDown bewegt Cursor; Backspace löscht; Esc entfernt Cursor; keydown-Ereignisse aus dem Eingabefeld erreichen `window` als Texteingabe (`isTextEntry`) – Entf löscht nicht das Feld; Modus Ausmalen schaltet wie bisher; Eigenschaften-Textfeld zeigt neue Zeichen nach Änderung des Items.
- [ ] Umsetzen, GREEN, Commit „Karofeld: direkt ins Kästchen tippen“.

### Task 3: Browserprüfung, Doku

**Files:** `e2e/grundfelder.spec.ts` (Block 2.8), `CHANGELOG.md`, `docs/entscheidungen.md`.

- [ ] E2E: Karofeld einfügen, Kästchen 0:0 klicken, „12+3“ tippen → 4 Zeichen im SVG; Pfeil runter, „4“ → Zeile 2; Rücktaste; Feld bleibt erhalten (Entf im Kästchen löscht nicht das Feld); „Ausmalen“ → Klick malt aus. Bestehender Test „setzt Punkte mit einem Klick“ wählt vorher „Ausmalen“.
- [ ] Alle Projekte (iPad mit 2 Workern), Doku, Commit „Karofeld: Browserprüfung und Doku“.
