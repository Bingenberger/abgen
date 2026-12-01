# Oberfläche Runde 2 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Kopfzeile abschaltbar, Seiten-Panel mit Reitern und Miniaturen, schlankes ☰-Menü,
„Alle Einstellungen“ mit Reitern (Text: Schrift, Lesehilfen, Effekt-Kacheln) und Lerngruppen
(★/★★/★★★) als eigene Blätter statt „Niveau“.

**Architecture:** Lerngruppen ändern Modell (Schema 4, `levels[]`), Render (Filter, Kennzeichen
im Rand) und Druck (Blattfolge je Lerngruppe; Server reicht die Wahl an die Druckansicht durch).
Alles andere ist Oberfläche in `apps/web`, aufgebaut auf vorhandenen Aktionen und Befehlen;
reine Logik (Blattfolge, Menü-Abdeckung, Seiten-Aktionen, Effekt-Gruppen) mit Vitest, Bedienung
mit Playwright (`e2e/oberflaeche2.spec.ts`).

**Tech Stack:** Zod 4, React 19, Zustand, Vite, Fastify, Vitest, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-02-oberflaeche-runde2-design.md`
(Entwurf: `docs/superpowers/specs/2026-12-02-oberflaeche-runde2-entwuerfe/runde2.html`)

## Global Constraints

- Begriffe: „Lerngruppe“ / „Erscheint für“ (neu); „Fassungen …“ = Versionsverlauf; „Gruppieren“ = `groupId`.
- Keine Funktion verschwindet: jeder Befehl bleibt über Tastenkürzel, Rechtsklick-Menü oder einen sichtbaren Platz erreichbar; jede Eigenschaft bleibt in „Alle Einstellungen“.
- Alte Dokumente mit `differentiation` werden verlustfrei migriert (Schema 3 → 4).
- Touch-Ziele ≥ 44 px, zugängliche Namen, Esc schließt Menüs; Farbwelt Pastell-Bunt, Schrift auf Farbflächen `--on-color`.
- iPad-Leistung: keine weichen Schatten auf großen Flächen, kein `:has()` für Layout.
- Kein Dunkelmodus. Texte deutsch; Commits deutsch mit `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`; Zweig `oberflaeche-runde2`, nicht pushen.

## Review Focus

1. Altes Dokument mit `differentiation: 'standard'` öffnen, drucken, speichern: Feld erscheint nur auf ★★, nichts geht verloren (Task 1, Task 2).
2. Druck „alle Lerngruppen“ zusammen mit Lösungsblatt, Varianten und „zwei auf A4“: Reihenfolge je Lerngruppe, keine leeren Lerngruppen (Task 2).
3. Kopfzeile aus/an bei mehreren Seiten mit verschiedenen Rahmen: nach „an“ hat jede Seite einen Rahmen, Rückgängig stellt den alten Zustand her (Task 5).
4. Seitenminiaturen bei vielen Seiten (≥ 10) und großen Blättern: Panel bleibt bedienbar, Tippen auf dem Blatt stockt nicht (Miniaturen nicht bei jedem Tastendruck neu) (Task 5).
5. Effekte: mehrfach derselbe Effekt und Reihenfolge bleiben bedienbar; Silbenfarben-Schalter schaltet genau den Silbenfarben-Effekt (Task 6).

---

## Gemeinsame Befehle

- Unit: `pnpm --filter <paket> test` bzw. `pnpm test`
- Bauen vor E2E: `pnpm -r --filter @abgen/model --filter @abgen/render --filter @abgen/server build` (Server/Render geändert) und `pnpm --filter @abgen/web build`
- E2E einzeln: `pnpm exec playwright test --project=desktop-chromium e2e/<datei>.spec.ts`
- E2E gesamt am Ende: desktop-chromium + android-tablet, iPad mit `--workers=2`

---

### Task 1: Lerngruppen im Modell und im Render

**Files:**

- Modify: `packages/model/src/items.ts` (`differentiation` → `levels`), `packages/model/src/document.ts` (`CURRENT_SCHEMA_VERSION = 4`), `packages/model/src/migrate.ts` (Schritt 3→4)
- Create: `packages/model/src/migrateLevels.ts`, Test in `packages/model/src/migrate.test.ts`
- Modify: `packages/render/src/context.ts` (`matchesLevel`, `levelsUsed`), `packages/render/src/components/PageView.tsx` (Sterne am Feld nur, wenn `showLevelMarks`), Tests in `packages/render`
- Modify: alle Verwender von `differentiation` (`migrateLineature.ts`, `migrateDigital.ts`, `apps/web/.../ItemView.tsx`, `properties/media.tsx` vorläufig, `PagePanel.tsx`, `viewStore.ts`, `App.tsx`, `PrintView.tsx`)

**Interfaces:**

- Produces (model):
  ```ts
  export const LEVELS = ['basic', 'standard', 'advanced'] as const;
  export type Level = (typeof LEVELS)[number];
  // Item: levels?: Level[]  (leer/fehlt = alle Lerngruppen)
  export function migrateLevels(doc: Record<string, unknown>): Record<string, unknown>; // 3→4
  ```
  `Differentiation` entfällt; wo die Oberfläche „alle“ braucht, `Level | 'all'`.
- Produces (render):

  ```ts
  export const LEVEL_MARK: Record<Level, string>; // ★ / ★★ / ★★★
  export function matchesLevel(item: Item, level: Level | undefined): boolean; // kein level → true; keine levels → true; sonst includes
  export function levelsUsed(doc: WorksheetDocument): Level[]; // in LEVELS-Reihenfolge, nur benutzte
  ```

  `RenderContext.level?: Level`. Am Feld gezeichnete Sterne nur bei `showLevelMarks` (Editor), jetzt mit allen Sternen der Liste (z. B. „★ ★★“).

- [ ] **Step 1: Failing tests** – `migrate.test.ts`:
  ```ts
  it('3→4: differentiation wird zu levels', () => {
    const v3 = {
      ...minimalV3,
      pages: [
        {
          id: 'p',
          guides: [],
          items: [
            { ...shape('a'), differentiation: 'standard' },
            { ...shape('b'), differentiation: 'none' },
            shape('c'),
          ],
        },
      ],
    };
    const { document, steps } = migrate(v3);
    expect(steps).toContain('3→4');
    const items = (document as any).pages[0].items;
    expect(items[0].levels).toEqual(['standard']);
    expect(items[0]).not.toHaveProperty('differentiation');
    expect(items[1]).not.toHaveProperty('levels');
    expect(items[2]).not.toHaveProperty('levels');
  });
  ```
  (`minimalV3`/`shape` aus vorhandenen Testhilfen ableiten; Felder in Gruppen/Tabellen sind normale Items.)
  Render-Test: `matchesLevel({levels:['basic','standard']}, 'standard') === true`, `… 'advanced' === false`, ohne `levels` immer true; `levelsUsed` liefert `['basic','advanced']` für ein Dokument mit Feldern `['advanced']` und `['basic']`.
- [ ] **Step 2:** `pnpm --filter @abgen/model test` und `pnpm --filter @abgen/render test` → FAIL.
- [ ] **Step 3:** Umsetzen; alle Verwender auf `levels` umstellen (Typecheck führt). Die bisherige Niveau-Auswahl in `properties/media.tsx` setzt vorläufig `levels: [wert]` bzw. entfernt sie (echte Oberfläche in Task 3).
- [ ] **Step 4:** `pnpm test && pnpm typecheck` → grün; `e2e/endausbau.spec.ts` „Niveau“-Tests laufen (desktop) weiter oder werden in Task 3 ersetzt (Ruling ins Ledger, falls sie hier schon brechen).
- [ ] **Step 5: Commit** – `Lerngruppen: levels statt differentiation (Schema 4)`

---

### Task 2: Druck je Lerngruppe

**Files:**

- Modify: `apps/web/src/views/PrintView.tsx` (`printSheets`, Kennzeichen), `apps/web/src/views/print.test.ts`, `apps/web/src/App.tsx` (URL `niveau`, `sterne`)
- Modify: `apps/server/src/routes/print.ts`, `apps/server/src/pdf/service.ts` (Schema + URL), Server-Test (`phase4.test.ts`)
- Modify: `apps/web/src/components/PrintDialog.tsx` (Auswahl „Lerngruppe“, Schalter „Sterne aufs Blatt“)

**Interfaces:**

- `printSheets(doc, { mode, variants, variantIndex?, jobSeed, levels?: Level[] })` → `Sheet[]` mit neuem Feld `level?: Level`. Reihenfolge: für jede Lerngruppe in `levels` (oder einmal ohne) → für jede Variante → je Modus.
- Druckauswahl: `level?: Level | 'all'`; `'all'` = `levelsUsed(doc)` (leer → wie ohne). URL-Parameter `niveau=alle|basic|standard|advanced`, `sterne=0` schaltet das Kennzeichen aus (Voreinstellung an).
- Server: `level: z.enum(['all','basic','standard','advanced']).optional()`, `stars: z.boolean().default(true)`; `printUrl` setzt `niveau`, und `sterne=0` nur wenn `stars === false`. Dateiname: unverändert.
- Kennzeichen: `PageView`-Overlay `<p className="ab-level-badge" data-testid="lerngruppe">★★</p>` oben rechts im Seitenrand (außerhalb `contentBox`), nur auf Blättern mit `sheet.level` und `stars`.
- PrintDialog: Feld „Lerngruppe“ (`aria-label="Lerngruppe"`), Optionen „alle Lerngruppen (eigene Blätter)“ (`all`, Voreinstellung, wenn `levelsUsed(doc).length > 0`), „★“, „★★“, „★★★“, „ohne Lerngruppen (alle Felder)“ (undefined); Checkbox „Sterne aufs Blatt“; beides nur sichtbar, wenn das Blatt Lerngruppen nutzt.

- [ ] **Step 1: Failing tests** – `print.test.ts`:
  ```ts
  it('druckt je Lerngruppe nacheinander, je mit Lösungsblatt', () => {
    const sheets = printSheets(docWithLevels(['basic', 'advanced']), {
      mode: 'both',
      variants: 1,
      jobSeed: 0,
      levels: ['basic', 'advanced'],
    });
    expect(sheets.map((s) => `${s.level}-${s.mode}`)).toEqual([
      'basic-print',
      'basic-solution',
      'advanced-print',
      'advanced-solution',
    ]);
  });
  it('ohne levels wie bisher', () => {
    /* level undefined, 2 Sheets bei mode both */
  });
  it('Varianten liegen innerhalb der Lerngruppe', () => {
    /* levels ['basic','standard'], variants 2, mode worksheet → basic-0, basic-1, standard-0, standard-1 */
  });
  ```
  Server (`phase4.test.ts`): `POST /api/documents/:id/pdf` mit `level: 'all', stars: false` → der aufgezeichnete Render-Aufruf (`renderCalls`) enthält `level: 'all'` und `stars: false`; `printUrl(...)` enthält `niveau=alle` und `sterne=0`.
- [ ] **Step 2:** Tests → FAIL. **Step 3:** umsetzen. **Step 4:** Tests → PASS; `pnpm typecheck`.
- [ ] **Step 5: E2E** (in `e2e/oberflaeche2.spec.ts`, Dokument per API mit Feldern `levels: ['basic']` und `['advanced']`): Druckansicht `/?druck=<id>&niveau=alle` zeigt zwei Blätter, `getByTestId('lerngruppe')` hat Texte `['★','★★★']`; mit `&sterne=0` keins. Bestehender Test „druckt eine Niveau-Variante“ auf die neue Auswahl umstellen.
- [ ] **Step 6: Commit** – `Lerngruppen: Druck aller Lerngruppen als eigene Blätter`

---

### Task 3: Lerngruppen im Editor

**Files:**

- Modify: `apps/web/src/components/properties/media.tsx` (`DifferentiationSection` → `LevelSection`), `apps/web/src/state/viewStore.ts` (`level: Level | 'all'`), `apps/web/src/components/editor/CanvasCorners.tsx` (Umschalter), `apps/web/src/components/editor/PagesPanel.tsx` (Niveau-Vorschau entfernen), `PagePanel.tsx` (`LevelPreview` entfernen), CSS
- Test: `e2e/oberflaeche2.spec.ts`, `e2e/endausbau.spec.ts` (Niveau-Test ersetzen)

**Interfaces:**

- `LevelSection`: `role="group" aria-label="Erscheint für"`, Knöpfe „allen Blättern“, „★“, „★★“, „★★★“ (`aria-pressed`); ★-Knöpfe sind Mehrfachauswahl; „allen Blättern“ leert `levels`; wird die letzte Lerngruppe abgewählt, gilt wieder „allen Blättern“. Kurzer Hinweis darunter: „Jede Lerngruppe bekommt beim Drucken ein eigenes Blatt.“
- Ecke unten rechts: `role="group" aria-label="Ansicht für"` mit „Alle“, „★“, „★★“, „★★★“ (`aria-pressed`), nur sichtbar, wenn `levelsUsed(document).length > 0`.

- [ ] **Step 1: Failing E2E:**
  ```ts
  test('Erscheint für: Mehrfachauswahl und Ansicht unten rechts', async ({ page }) => {
    // zwei Formen; erste ★ und ★★, zweite ★★★ (über settings → Erscheint für)
    // Ansicht für ★★★: nur 1 .item sichtbar; Ansicht für ★★: 1; Alle: 2
    // erste Form: ★ und ★★ abwählen → „allen Blättern“ aria-pressed true
  });
  test('ohne Lerngruppen keine Ansicht-Umschaltung', async ({ page }) => {
    /* group 'Ansicht für' count 0 */
  });
  ```
- [ ] **Step 2:** → FAIL. **Step 3:** umsetzen. **Step 4:** → PASS, Desktop-Suite grün.
- [ ] **Step 5: Commit** – `Lerngruppen: Erscheint für und Ansicht im Editor`

---

### Task 4: Schlankes ☰-Menü

**Files:**

- Modify: `apps/web/src/commands/menu.ts`, `menu.test.ts`, `apps/web/src/components/editor/MainMenu.tsx`, `e2e/helpers.ts` (`runCommand`), Specs mit Menüzugriffen auf entfallende Einträge

**Interfaces:**

- ```ts
  export const MAIN_MENU: readonly (readonly string[])[] = [
    ['file.save', 'file.revisions', 'file.template'],
    ['file.print', 'file.board'],
    ['edit.cut', 'edit.copy', 'edit.paste', 'edit.selectAll'],
    ['help.shortcuts'],
  ];
  /** Wo Befehle außerhalb des Menüs sichtbar stehen (für den Abdeckungstest). */
  export const VISIBLE_ELSEWHERE: Readonly<Record<string, string>>;
  ```
  (`file.print` = „Druckansicht öffnen“, `file.printDialog` = „Drucken …“ in der Kopfzeile; der Menüeintrag für `help.shortcuts` heißt „Tastenkürzel und Hilfe“.)
  `VISIBLE_ELSEWHERE` nennt für jeden übrigen Befehl seinen Platz, z. B. `'edit.undo': 'Kopfzeile'`, `'align.left': 'Karte (mehrere Felder)'`, `'file.pageSetup': 'Seiten → Blatt'`, `'arrange.front': 'Rechtsklick'`.
- Menü ohne Gruppenüberschriften, Trennlinien zwischen den Gruppen; Esc/außen/Ausführen schließt.

- [ ] **Step 1: Failing unit tests:**
  ```ts
  it('das ☰-Menü enthält nur seine zehn Befehle', () => {
    expect(MAIN_MENU.flat()).toEqual([
      'file.save',
      'file.revisions',
      'file.template',
      'file.print',
      'file.board',
      'edit.cut',
      'edit.copy',
      'edit.paste',
      'edit.selectAll',
      'help.shortcuts',
    ]);
  });
  it('jeder Befehl ist im Menü oder an einem genannten Platz', () => {
    for (const c of COMMANDS)
      expect(MAIN_MENU.flat().includes(c.id) || c.id in VISIBLE_ELSEWHERE, c.id).toBe(true);
  });
  it('was „Rechtsklick“ als Platz nennt, steht im Rechtsklick-Menü', () => {
    for (const [id, place] of Object.entries(VISIBLE_ELSEWHERE))
      if (place === 'Rechtsklick') expect(commandById(id)?.context, id).toBe(true);
  });
  ```
- [ ] **Step 2:** → FAIL. **Step 3:** umsetzen. Für jeden in `VISIBLE_ELSEWHERE` genannten sichtbaren Platz prüfen, dass er existiert; was dort fehlt (z. B. „Ganz nach vorne“), kommt ins Rechtsklick-Menü (`context: true`).
- [ ] **Step 4: E2E-Migration:** `runCommand` bleibt für Menübefehle; Zugriffe auf entfallende Einträge auf ihren Platz umstellen (Seiteneinrichtung/Seitenrahmen/Blatt neu würfeln → Seiten → Blatt (nach Task 5; bis dahin Seiten-Panel), Links ausrichten → Karte, An Lineatur einrasten → Ecke, Silbentrennung → Prüfen, Teilen/Drucken → Kopfzeile, Zur Übersicht → Logo). E2E: Menü hat genau diese Einträge (`getByRole('menuitem')` Texte).
- [ ] **Step 5:** Unit + Desktop-Suite grün. **Commit** – `Oberfläche: schlankes ☰-Menü`

---

### Task 5: Seiten-Panel mit Reitern und Miniaturen, Kopfzeile-Schalter

**Files:**

- Modify: `apps/web/src/components/editor/PagesPanel.tsx`, `PagePanel.tsx` (Teile), CSS
- Create: `apps/web/src/components/editor/PageThumbnails.tsx`, `apps/web/src/components/editor/SheetTab.tsx`
- Modify: `apps/web/src/state/actions.ts` (`duplicatePage`, `movePage`), `apps/web/src/state/documentActions.ts` (`setHeaderEnabled`), Tests in `actions.test.ts` / `documentActions.test.ts`

**Interfaces:**

- ```ts
  export function duplicatePage(index: number): void; // Kopie direkt dahinter, neue IDs (Feld-/Gruppen-/Layoutlinien-Verweise wie insertTemplatePages), ein Undo-Schritt, Seite = Kopie
  export function movePage(from: number, to: number): void; // ein Undo-Schritt, aktuelle Seite folgt
  export function headerEnabled(doc: WorksheetDocument): boolean; // irgendeine Seite hat frameId
  export function setHeaderEnabled(on: boolean): void; // aus: alle Seiten ohne frameId (zuletzt benutzten Rahmen in Modulvariable merken); an: gemerkter, sonst erster Rahmen aus doc.frames, sonst neuen Standardrahmen anlegen; für alle Seiten; ein Undo-Schritt
  export const MARGIN_PRESETS = { schmal: 10, normal: 15, breit: 20 } as const;
  ```
- Reiter als `role="tablist"` mit Tabs „Seiten“, „Ebenen“, „Blatt“.
  - **Seiten:** Liste der Miniaturen (`<button aria-label="Seite N" aria-current>` mit SVG aus `pagePreviewSvg(doc, index)`; Neuberechnung höchstens alle 500 ms nach Dokumentänderung), Kachel „Neue Seite“, je Miniatur Knopf „Seite N: weitere Aktionen“ → Menü „Duplizieren“, „Nach vorne“, „Nach hinten“, „Hinweis zur Seite …“, „Löschen“ (Ziehen zum Umordnen per HTML-Drag zusätzlich, Hauptweg sind die Menüeinträge, weil iPad-Ziehen unsicher ist). „Hinweis zur Seite …“ öffnet einen kleinen Dialog mit dem bisherigen Textfeld „Hinweis für Lehrkräfte“.
  - **Ebenen:** bisherige `LayerPanel`.
  - **Blatt:** Format-Chips A4/A5/A3 und Hoch/Quer (`setPageSetup`), Ränder-Chips schmal/normal/breit/„eigene …“ (öffnet Seiteneinrichtung), Schalter „Kopfzeile ‚Name / Datum‘“ (`role="switch"`), „Seitenrahmen bearbeiten …“, Layoutlinien (`<details>` mit bisheriger Liste), „Aufgaben neu würfeln“, Zufallszahl.

- [ ] **Step 1: Failing unit tests:** `duplicatePage` (3 Seiten, neue IDs, Gruppenverweise umgebogen, ein Undo), `movePage(0,2)` (Reihenfolge, aktuelle Seite folgt, Undo), `setHeaderEnabled(false)` → keine Seite mit `frameId`, Rahmen bleiben in `frames`; `setHeaderEnabled(true)` → alle Seiten mit dem vorher benutzten Rahmen; Dokument ohne Rahmen → Standardrahmen wird angelegt.
- [ ] **Step 2:** → FAIL. **Step 3:** Aktionen umsetzen → PASS.
- [ ] **Step 4: Failing E2E:**
  ```ts
  test('Seiten: Miniaturen, Duplizieren, Hinweis', …);   // 2 Miniaturen nach „Neue Seite“; Duplizieren → 3; „Seite 2“ antippen → Seite 2 / 3
  test('Blatt: Kopfzeile aus und wieder an', …);       // Schalter aus → .ab-frame count 0; an → 1; Strg+Z → 0
  test('Blatt: Format und Ränder per Chips', …);       // A5 → Blattbreite 148 mm; „breit“ → Rand 20 mm (Seiteneinrichtung zeigt 20)
  ```
- [ ] **Step 5:** UI umsetzen → PASS; bestehende Specs mit Seiten-Panel (`openPages`, „Seite hinzufügen“, „Hinweis für Lehrkräfte“, Layoutlinien, Niveau-Vorschau) über Helfer umstellen (`openPages(page, 'Blatt')` mit optionalem Reiter).
- [ ] **Step 6:** Desktop + Android grün. **Commit** – `Oberfläche: Seiten mit Miniaturen, Blatt-Reiter, Kopfzeile abschaltbar`

---

### Task 6: „Alle Einstellungen“ mit Reitern; Schrift, Lesehilfen, Effekt-Kacheln

**Files:**

- Modify: `apps/web/src/components/PropertiesPanel.tsx` (Reiter), `properties/fields.tsx` (`TextProperties` neu gegliedert), `properties/effects.tsx` (Kacheln + aktive Liste, ohne Lesehilfen), CSS
- Create: `apps/web/src/components/properties/readingAids.tsx`, `apps/web/src/components/properties/effectGroups.ts` + `effectGroups.test.ts`

**Interfaces:**

- ```ts
  export const READING_AIDS: readonly EffectType[] = [
    'syllableColors',
    'syllableArcs',
    'vowelDots',
  ];
  export const EFFECT_GROUPS: readonly {
    title: 'Übung daraus machen' | 'Verfremden';
    types: EffectType[];
  }[];
  // Übung: cloze, reverse, shuffle, wordSnake, case, shuffleSentences; Verfremden: mirror, eraser, strokesOnly, highlightChars
  export function toggleReadingAid(effects: TextEffect[], type: EffectType): TextEffect[]; // an: default anhängen; aus: alle dieses Typs entfernen
  ```
- Reiter `role="tablist"`: Text/Sprechblase → „Text“, „Effekte“, „Lage“; andere Typen → „Feld“, „Lage“. „Lage“ = X/Y/Breite/Höhe/Drehung, Gesperrt, „Erscheint für“, Tafelbild. Der zuletzt gewählte Reiter bleibt beim Auswahlwechsel (falls vorhanden), sonst der erste.
- Reiter **Text:** Zeile 1 Schrift (bestehende Auswahl), Zeile 2 Größe + Fett/Kursiv/Unterstrichen + Ausrichtung + Farbe (bestehende Werte/Aktionen der `TextProperties`), „Lesehilfen“ als `role="switch"` „Silbenfarben“, „Silbenbögen“, „Vokalpunkte“ (eingeschaltete Lesehilfe zeigt ihre bisherigen Einstellungen darunter), „Abstände“, Textfluss, Rechtschreibung.
- Reiter **Effekte:** Kacheln je `EFFECT_GROUPS` (`button` mit Name des Effekts, kleine Vorschau als Text, `aria-pressed` wenn aktiv); Antippen fügt hinzu; darunter „Aktiv“ mit der bisherigen Liste (aufklappbar je Eintrag, ↑ ↓, Entfernen) ohne Lesehilfen.
- E2E-Bestand: Zugriffe über `settings(page)` müssen ggf. erst den Reiter wählen – Helfer `settings(page, 'Lage')` ergänzen; `readShape`/`setShape`/`expectValue` wählen „Lage“ selbst.

- [ ] **Step 1: Failing unit tests** (`effectGroups.test.ts`): jede `EffectType` steht genau einmal in `READING_AIDS` oder `EFFECT_GROUPS`; `toggleReadingAid([], 'syllableColors')` → ein Silbenfarben-Effekt; erneut → `[]`; vorhandene andere Effekte bleiben in Reihenfolge.
- [ ] **Step 2:** → FAIL. **Step 3:** umsetzen → PASS.
- [ ] **Step 4: Failing E2E:**
  ```ts
  test('Text: Silbenfarben als Schalter, nicht unter Effekte', …);   // Schalter an → .ab-syllable (vorhandene Klasse prüfen) sichtbar; Reiter Effekte enthält keine Kachel „Silbenfarben“
  test('Effekte: Kachel fügt hinzu, aktiver Effekt mit Einstellungen', …); // „Lückentext“ → Liste „Aktiv“ hat „Lückentext“ mit „Was fehlt?“; zweimal „Rückwärts“ → zwei Einträge; ↑ ändert Reihenfolge
  test('Andere Felder: Reiter Feld und Lage', …); // Form: Tabs ['Feld','Lage']
  ```
- [ ] **Step 5:** UI umsetzen → PASS; Helfer `settings(page, tab?)`, `readShape` usw. anpassen; bestehende Specs zu Effekten (`sprache.spec.ts` „Effekt hinzufügen“) umstellen.
- [ ] **Step 6:** Desktop + Android grün. **Commit** – `Oberfläche: Alle Einstellungen mit Reitern, Lesehilfen, Effekt-Kacheln`

---

### Task 7: Doku, Hilfe, ganze Suite

**Files:** `CHANGELOG.md`, `docs/entscheidungen.md` (Lerngruppen, Schema 4, Menü), `HelpDialog.tsx` („Wo finde ich was?“ anpassen)

- [ ] **Step 1:** Texte anpassen.
- [ ] **Step 2:** `pnpm test`, `pnpm typecheck`, `pnpm lint`, `pnpm format:check` (ohne `.superpowers/`), E2E desktop + android, iPad `--workers=2` → grün (Lastausreißer einzeln nachprüfen und im Ledger vermerken).
- [ ] **Step 3: Commit** – `Oberfläche Runde 2: Doku und Hilfe`
