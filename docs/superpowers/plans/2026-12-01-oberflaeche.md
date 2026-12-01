# Neue Oberfläche („Federmäppchen“) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** abgen bekommt den Editor-Aufbau „Federmäppchen unten, Karte am Feld“ in der Farbwelt
Pastell-Bunt, eine Blatt-weite Rechtschreibprüfung und denselben Stil auf allen Seiten – ohne dass
eine Funktion verschwindet.

**Architecture:** Reine Logik (Themen-/Feldkatalog, Suche, Kartenlage, Blatt-Prüfung,
Menü-Abdeckung) liegt in kleinen, mit Vitest getesteten Modulen. Die Oberfläche baut darauf neue
Komponenten (Kopfzeile, Federmäppchen, Karte, Einstellungs-Seitenleiste, Seiten-Panel) und ersetzt
Menüleiste, linke Spalte und rechte Spalte. Oberflächenverhalten wird – wie im Projekt üblich – mit
Playwright geprüft (`e2e/oberflaeche.spec.ts` neu, bestehende Specs über `e2e/helpers.ts` migriert).

**Tech Stack:** React 19, Zustand, Vite, Phosphor-Icons, CSS (`styles.css`, `workspace.css`),
Vitest, Playwright (desktop-chromium, ipad, android-tablet).

**Spec:** `docs/superpowers/specs/2026-12-01-oberflaeche-design.md` (Entwürfe:
`docs/superpowers/specs/2026-12-01-oberflaeche-entwuerfe/`)

## Global Constraints

- Keine Funktion verschwindet; Rechtsklick-Menü und alle Tastenkürzel bleiben unverändert (`commands.ts` wird nicht umgebaut).
- Keine Änderungen am Dokumentmodell und an der Druck-/PDF-Ausgabe; das Arbeitsblatt bleibt weiß.
- Farbwerte: Hintergrund `#fdf8f0`, Text `#3a3340`, Linien `#eadfcf`; Schreiben `#ef6f6c`, Üben `#47b39d`, Gestalten `#f2a541`, Bilder `#6c8ef2`, Seiten `#b07cd8`; Hauptaktion (Drucken) Koralle.
- Federmäppchen hell (weiß), Themen in der Reihenfolge Schreiben, Üben, Gestalten, Bilder, Seiten.
- Themenfarben nur als Flächen/Punkte, Schrift dunkel; Text-Kontrast mindestens WCAG AA (4,5 : 1).
- Touch-Ziele ≥ 44 px (`--touch-target`); bedienbar auf iPad und Android-Tablet; Smartphones (< 800 px) bleiben bedienbar, aber kein Zielgerät.
- Dunkelmodus (`prefers-color-scheme: dark`) bleibt, als warme dunkle Variante.
- Keine externen Dienste/CDNs; Schrift wird lokal mitgeliefert.
- Texte der Oberfläche deutsch; Commit-Nachrichten deutsch mit `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
- Gearbeitet wird auf Zweig `oberflaeche`; nicht pushen.

## Review Focus

1. Karte am Feld bei Feldern am rechten Blattrand, bei starkem Zoom und bei sehr großen Feldern: sie darf das Feld nicht verdecken, solange daneben, darunter oder darüber Platz ist (Test in Task 2 + Task 6).
2. Ziehen aus der Auswahl aufs Blatt mit Touch (iPad): die Auswahl darf das Ablegen nicht blockieren und schließt nach dem Einfügen (Test in Task 3).
3. Esc-Reihenfolge und Tastenkürzel: Esc schließt zuerst die offene Auswahl/das Menü, erst dann wird die Feldauswahl aufgehoben; Strg+Z wirkt auch, während Auswahl oder Karte den Fokus haben (Test in Task 3 + Task 6).
4. Blatt-Prüfung bei vielen Feldern: Tippen darf nicht stocken; geprüft wird erst nach der Tipppause (Test in Task 8).
5. Gesperrte Felder: die Karte bietet nur Entsperren und „Alle Einstellungen …“, keine verändernden Aktionen (Test in Task 6).

---

## Datei-Überblick

| Datei                                                               | Aufgabe                                                                            |
| ------------------------------------------------------------------- | ---------------------------------------------------------------------------------- |
| `apps/web/src/palette/palette.tsx` (neu)                            | Themen, Feld-Einträge (heute `TOOLS` in `Toolbar.tsx`), Varianten, `searchPalette` |
| `apps/web/src/palette/palette.test.ts` (neu)                        | Abdeckung und Suche                                                                |
| `apps/web/src/commands/menu.ts` (neu) + `menu.test.ts`              | Gruppen des ☰-Menüs, Nachweis, dass jeder Einfügen-Befehl anderswo erreichbar ist |
| `apps/web/src/components/card/placeCard.ts` (neu) + `.test.ts`      | Lage der Karte                                                                     |
| `apps/web/src/text/documentSpellcheck.ts` (neu) + `.test.ts`        | Funde im ganzen Dokument; `itemText`/`hasText` ziehen hierher um                   |
| `apps/web/src/state/uiStore.ts` (neu)                               | offenes Thema, Seitenleiste offen, Seiten angeheftet, Prüfliste offen              |
| `apps/web/src/components/editor/EditorHeader.tsx` (neu)             | Kopfzeile inkl. ☰-Menü, Prüfen, Gemeinsam                                         |
| `apps/web/src/components/editor/MainMenu.tsx` (neu)                 | ☰-Menü (ersetzt `MenuBar.tsx`)                                                    |
| `apps/web/src/components/editor/PencilCase.tsx` (neu)               | Federmäppchen + Auswahl (ersetzt `Toolbar.tsx`)                                    |
| `apps/web/src/components/editor/FieldCard.tsx` (neu)                | Karte am Feld                                                                      |
| `apps/web/src/components/editor/SettingsDrawer.tsx` (neu)           | „Alle Einstellungen“ (enthält `PropertiesPanel`)                                   |
| `apps/web/src/components/editor/PagesPanel.tsx` (neu)               | Thema Seiten (enthält `PagePanel`, `LayerPanel`, Blatt-Aktionen)                   |
| `apps/web/src/components/editor/CanvasCorners.tsx` (neu)            | Ecken unten                                                                        |
| `apps/web/src/components/editor/SpellcheckList.tsx` (neu)           | Prüfliste                                                                          |
| `apps/web/src/components/editor/CollabMenu.tsx` (neu)               | ersetzt `CollabBar.tsx`                                                            |
| `apps/web/src/views/EditorView.tsx`                                 | neuer Aufbau                                                                       |
| `apps/web/src/App.tsx`                                              | App-Kopf nicht im Editor; neuer Logo-Kopf                                          |
| `apps/web/src/styles.css`, `workspace.css`                          | Tokens, Farbwelt, neue Komponenten; Altes entfernen                                |
| `e2e/oberflaeche.spec.ts` (neu), `e2e/helpers.ts`, bestehende Specs | Tests                                                                              |

Gelöscht werden am Ende: `Toolbar.tsx`, `MenuBar.tsx`, `CollabBar.tsx` (Inhalt ist umgezogen).

## Gemeinsame Befehle

- Unit: `pnpm --filter @abgen/web test`
- E2E einzeln: `pnpm exec playwright test --project=desktop-chromium e2e/<datei>.spec.ts`
- E2E alles (am Ende, iPad mit 2 Workern, siehe Hinweis im letzten Task): `pnpm exec playwright test --project=desktop-chromium --project=android-tablet` und `pnpm exec playwright test --project=ipad --workers=2`
- Prüfen: `pnpm typecheck && pnpm lint && pnpm format:check`

---

### Task 1: Farbwelt, Schrift und Grundbausteine

**Files:**

- Modify: `apps/web/src/styles.css` (`:root`, Dunkelmodus, Grundelemente: Knöpfe, Eingaben, Dialoge, Fokusring)
- Modify: `apps/web/src/main.tsx` (Schrift importieren)
- Modify: `apps/web/package.json` (Abhängigkeit `@fontsource-variable/nunito`)
- Test: `e2e/oberflaeche.spec.ts` (neu)

**Interfaces:**

- Produces: CSS-Variablen, die alle späteren Tasks benutzen:
  `--bg #fdf8f0`, `--surface #fff`, `--surface-muted #fbf1e4`, `--border #eadfcf`, `--text #3a3340`,
  `--text-muted`, `--accent` (Koralle `#ef6f6c`), `--theme-schreiben #ef6f6c`, `--theme-ueben #47b39d`,
  `--theme-gestalten #f2a541`, `--theme-bilder #6c8ef2`, `--theme-seiten #b07cd8`, je eine helle
  Tönung `--theme-<id>-soft`, `--radius-card 16px`, `--radius-tile 12px`, `--radius-pill 999px`,
  `--shadow-soft` (warmer Schatten), `--ui-font` mit `'Nunito Variable'` vorne. Bestehende
  Variablennamen (`--accent`, `--border` …) bleiben, damit vorhandenes CSS mitzieht.

- [ ] **Step 1: Failing test schreiben** – in `e2e/oberflaeche.spec.ts`:

```ts
test('Farbwelt Pastell-Bunt: cremefarbener Hintergrund, Drucken in Koralle', async ({ page }) => {
  await signInWithDocument(page);
  const bg = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  expect(bg).toBe('rgb(253, 248, 240)');
  const print = page.getByRole('button', { name: 'Drucken' });
  await expect(print).toHaveCSS('background-color', 'rgb(239, 111, 108)');
  const font = await page.evaluate(() => getComputedStyle(document.body).fontFamily);
  expect(font).toContain('Nunito');
});
```

- [ ] **Step 2: Test laufen lassen** – `pnpm exec playwright test --project=desktop-chromium e2e/oberflaeche.spec.ts` → FAIL (Hintergrund `rgb(244, 245, 247)`).
- [ ] **Step 3: Umsetzen** – `pnpm --filter @abgen/web add @fontsource-variable/nunito`, `import '@fontsource-variable/nunito';` in `main.tsx` vor `styles.css`; Tokens und Grundelemente in `styles.css` (Pillen-Knöpfe, `.primary` in `--accent` mit weißer Schrift, Eingaben `--surface-muted` mit 10 px Rundung, Dialoge 20 px Rundung + `--shadow-soft`, sichtbarer Fokusring). Dunkelmodus: warmes Dunkel (`--bg #1f1b22`, `--surface #2a252d`, `--text #f4eee6`, Themenfarben unverändert, Soft-Tönungen abgedunkelt).
- [ ] **Step 4: Test laufen lassen** → PASS. Danach `pnpm --filter @abgen/web build` → ok.
- [ ] **Step 5: Commit** – `git commit -m "Oberfläche: Farbwelt Pastell-Bunt und Schrift"`

---

### Task 2: Reine Logik – Katalog, Suche, Menü-Abdeckung, Kartenlage

**Files:**

- Create: `apps/web/src/palette/palette.tsx`, `apps/web/src/palette/palette.test.ts`
- Create: `apps/web/src/commands/menu.ts`, `apps/web/src/commands/menu.test.ts`
- Create: `apps/web/src/components/card/placeCard.ts`, `apps/web/src/components/card/placeCard.test.ts`
- Modify: `apps/web/src/components/Toolbar.tsx` (importiert `TOOLS` künftig aus `palette.tsx`; bleibt bis Task 3)

**Interfaces:**

- Produces (`palette.tsx`):
  ```ts
  export type ThemeId = 'schreiben' | 'ueben' | 'gestalten' | 'bilder' | 'seiten';
  export interface Theme {
    id: ThemeId;
    label: string;
    icon: ReactNode;
  }
  export const THEMES: readonly Theme[]; // Reihenfolge laut Spec
  export type PaletteAction =
    | { kind: 'insert'; type: ToolType; options?: CreateItemOptions }
    | { kind: 'catalog'; type: 'shape' | 'task' | 'grid' }
    | { kind: 'image'; tab: 'upload' | ImageSource } // ImageSource aus ImageUploadDialog
    | { kind: 'library' }
    | { kind: 'template' } // Task 11
    | { kind: 'recentImage'; assetId: string }; // Task 10, nur in Suchergebnissen/dynamisch
  export interface PaletteEntry {
    key: string;
    theme: ThemeId;
    label: string;
    hint: string;
    icon: ReactNode;
    action: PaletteAction;
    section?: string; // z. B. 'Fertige Bausteine'
    commandId?: string; // passender Befehl aus commands.ts
  }
  export const TOOLS: readonly Tool[]; // unverändert aus Toolbar.tsx umgezogen
  export function entriesFor(theme: Exclude<ThemeId, 'seiten'>): PaletteEntry[];
  export function searchPalette(query: string): PaletteEntry[];
  ```
- Produces (`menu.ts`):
  ```ts
  export const MAIN_MENU_GROUPS: CommandGroup[] = [
    'datei',
    'bearbeiten',
    'anordnen',
    'ausrichten',
    'ansicht',
    'hilfe',
  ];
  export const PAGES_PANEL_COMMANDS: readonly string[] = ['insert.page', 'insert.removePage'];
  ```
- Produces (`placeCard.ts`):
  ```ts
  export interface Box {
    left: number;
    top: number;
    width: number;
    height: number;
  }
  export type CardSide = 'right' | 'left' | 'below' | 'above' | 'inside';
  export function placeCard(
    target: Box,
    bounds: Box,
    card: { width: number; height: number },
    gap?: number /* default 12 */,
  ): { left: number; top: number; side: CardSide };
  ```
  Regel: rechts neben dem Ziel, wenn es ganz in `bounds` passt; sonst links; sonst darunter;
  sonst darüber; sonst `inside` (unten rechts in `bounds`, 12 px Abstand). Bei rechts/links wird
  `top = target.top` in `bounds` geklemmt; bei darunter/darüber `left = target.left` geklemmt.

Einträge (Labels exakt, `commandId` wo vorhanden):

| Thema     | Einträge (Label → Aktion)                                                                                                                                                                             |
| --------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| schreiben | Text → insert text (`insert.text`); Sprechblase → insert bubble (`insert.bubble`); Lineatur → insert linedText (`insert.linedText`); Karofeld → catalog grid (`insert.grid`); Formel → insert formula |
| ueben     | Aufgabe → catalog task (`insert.task`); Wortsuche; Schüttelwort; Textlösung; Selbstkontrolle; Nummer (`insert.numbering`); Abschnitt „Fertige Bausteine“: Bibliothek → library (`insert.library`)     |
| gestalten | Form → catalog shape (`insert.shape`); Tabelle (`insert.table`); Diagramm; Piktogramm; QR-Code                                                                                                        |
| bilder    | Bild suchen → image `arasaac` (erste Bildquelle); Hochladen → image `upload`; Vom Smartphone → image `upload`                                                                                         |

`hint` kommt aus den heutigen `TOOLS`-Hinweisen. Die Suche durchsucht Label + Hinweis aller
Einträge und zusätzlich die Varianten (`SHAPE_KINDS`, `GRID_DISPLAYS`, `TASK_KINDS`) als direkte
`insert`-Einträge (wie heute „Direkt einfügen“); ohne Groß-/Kleinschreibung (`toLocaleLowerCase('de')`),
leere Suche → `[]`.

- [ ] **Step 1: Failing tests schreiben**

`palette.test.ts`:

```ts
it('Themen in der Reihenfolge Schreiben, Üben, Gestalten, Bilder, Seiten', () => {
  expect(THEMES.map((t) => t.label)).toEqual([
    'Schreiben',
    'Üben',
    'Gestalten',
    'Bilder',
    'Seiten',
  ]);
});
it('jeder bisherige Feldtyp steht in genau einem Thema', () => {
  const all = (['schreiben', 'ueben', 'gestalten', 'bilder'] as const).flatMap(entriesFor);
  for (const tool of TOOLS) {
    const hits = all.filter((e) =>
      tool.type === 'image'
        ? e.action.kind === 'image'
        : 'type' in e.action && e.action.type === tool.type,
    );
    expect(hits.length, tool.label).toBeGreaterThanOrEqual(1);
    expect(new Set(hits.map((e) => e.theme)).size, tool.label).toBe(1);
  }
});
it('Schreiben enthält genau Text, Sprechblase, Lineatur, Karofeld, Formel', () => {
  expect(entriesFor('schreiben').map((e) => e.label)).toEqual([
    'Text',
    'Sprechblase',
    'Lineatur',
    'Karofeld',
    'Formel',
  ]);
});
// dasselbe für ueben (…, 'Nummer', 'Bibliothek'), gestalten, bilder laut Tabelle
it('Suche findet über alle Themen und Varianten', () => {
  expect(searchPalette('wort').map((e) => e.label)).toEqual(
    expect.arrayContaining(['Wortsuche', 'Schüttelwort']),
  );
  expect(
    searchPalette('KREIS').some((e) => e.action.kind === 'insert' && e.action.type === 'shape'),
  ).toBe(true);
  expect(searchPalette('  ')).toEqual([]);
});
```

`menu.test.ts`:

```ts
it('jeder Befehl außer „Einfügen“ steht im ☰-Menü', () => {
  for (const command of COMMANDS.filter((c) => c.group !== 'einfuegen'))
    expect(MAIN_MENU_GROUPS, command.id).toContain(command.group);
});
it('jeder Einfügen-Befehl ist im Federmäppchen oder im Seiten-Panel erreichbar', () => {
  const palette = (['schreiben', 'ueben', 'gestalten', 'bilder'] as const)
    .flatMap(entriesFor)
    .map((e) => e.commandId);
  for (const command of commandsByGroup('einfuegen'))
    expect([...palette, ...PAGES_PANEL_COMMANDS], command.id).toContain(command.id);
});
```

(`COMMANDS` ist in `commands.ts` exportiert.)

`placeCard.test.ts` (bounds `{0,0,1000,700}`, card `{200,240}`):

```ts
it('rechts neben dem Feld, oben bündig', () =>
  expect(placeCard({ left: 100, top: 100, width: 200, height: 100 }, B, C)).toEqual({
    left: 312,
    top: 100,
    side: 'right',
  }));
it('links, wenn rechts kein Platz ist', () =>
  expect(placeCard({ left: 700, top: 100, width: 200, height: 100 }, B, C).side).toBe('left'));
it('darunter, wenn das Feld fast die ganze Breite einnimmt', () =>
  expect(placeCard({ left: 50, top: 50, width: 900, height: 100 }, B, C)).toEqual({
    left: 50,
    top: 162,
    side: 'below',
  }));
it('darüber, wenn unten kein Platz ist', () =>
  expect(placeCard({ left: 50, top: 400, width: 900, height: 250 }, B, C).side).toBe('above'));
it('innen unten rechts, wenn das Feld alles füllt', () =>
  expect(placeCard({ left: 0, top: 0, width: 1000, height: 700 }, B, C)).toEqual({
    left: 788,
    top: 448,
    side: 'inside',
  }));
it('klemmt top in den sichtbaren Bereich', () =>
  expect(placeCard({ left: 100, top: 600, width: 200, height: 60 }, B, C).top).toBe(460));
```

- [ ] **Step 2: Tests laufen lassen** – `pnpm --filter @abgen/web test` → FAIL (Module fehlen).
- [ ] **Step 3: Umsetzen** – Module wie oben; `TOOLS` samt Icons aus `Toolbar.tsx` nach `palette.tsx` verschieben, `Toolbar.tsx` importiert sie.
- [ ] **Step 4: Tests laufen lassen** → PASS; `pnpm typecheck` ok.
- [ ] **Step 5: Commit** – `git commit -m "Oberfläche: Feldkatalog nach Themen, Suche, Menügruppen, Kartenlage"`

---

### Task 3: Federmäppchen ersetzt die Feldliste

**Files:**

- Create: `apps/web/src/state/uiStore.ts`, `apps/web/src/components/editor/PencilCase.tsx`
- Modify: `apps/web/src/views/EditorView.tsx` (Toolbar aus linker Spalte entfernen, `PencilCase` über der Zeichenfläche), `apps/web/src/components/ImageUploadDialog.tsx` (Prop `initialTab?: 'upload' | ImageSource`), CSS
- Delete: `apps/web/src/components/Toolbar.tsx`
- Modify: `e2e/helpers.ts` (`insertTool`, `insertFromToolbar`, `uploadTestImage`), betroffene Specs
- Test: `e2e/oberflaeche.spec.ts`

**Interfaces:**

- Consumes: `THEMES`, `entriesFor`, `searchPalette`, `PaletteAction` (Task 2).
- Produces (`uiStore.ts`):
  ```ts
  interface UiState {
    tray: ThemeId | null;
    openTray(id: ThemeId | null): void;
    settingsOpen: boolean;
    setSettingsOpen(open: boolean): void; // Task 5
    pagesPinned: boolean;
    setPagesPinned(pinned: boolean): void; // Task 7
    spellOpen: boolean;
    setSpellOpen(open: boolean): void; // Task 8
  }
  export const useUiStore: UseBoundStore<StoreApi<UiState>>;
  ```
- Produces (DOM, von Tests und späteren Tasks benutzt): `<nav aria-label="Federmäppchen">` mit
  Knöpfen „Schreiben“, „Üben“, „Gestalten“, „Bilder“, „Seiten“ (`aria-expanded`, `data-theme`);
  Auswahl `role="dialog"` mit `aria-label` = Themenname; Suchfeld `aria-label="Felder suchen"`;
  Kacheln als `button` mit Label als Namen, `title` = Hinweis, `draggable` wie heute (`TOOL_MIME`).
  Thema „Seiten“ öffnet in diesem Task einen Platzhalter mit dem bisherigen `PagePanel` und
  `LayerPanel` (richtig ausgebaut in Task 7), damit nichts verloren geht.

Verhalten: Klick auf Thema öffnet/schließt die Auswahl; Kachel-Klick führt die Aktion aus
(`insertItem`, Katalog-Dialog, `ImageUploadDialog` mit `initialTab`, `LibraryDialog`) und schließt
die Auswahl; Ziehen startet `dragstart` mit `TOOL_MIME` und schließt die Auswahl beim `dragstart`
(damit das Blatt frei zum Ablegen ist); Esc schließt die Auswahl und gibt den Fokus an den
Themenknopf zurück; Klick außerhalb schließt. Suche: Text im Suchfeld zeigt `searchPalette`-Treffer
statt der Themenkacheln; „Keine passenden Felder gefunden.“ bei 0 Treffern.

- [ ] **Step 1: Failing tests schreiben** (in `e2e/oberflaeche.spec.ts`, `describe('Federmäppchen')`):

```ts
test('Thema öffnen, Kachel einfügen, Auswahl schließt', async ({ page }) => {
  await signInWithDocument(page);
  await page
    .getByRole('navigation', { name: 'Federmäppchen' })
    .getByRole('button', { name: 'Schreiben' })
    .click();
  const tray = page.getByRole('dialog', { name: 'Schreiben' });
  await tray.getByRole('button', { name: 'Text', exact: true }).click();
  await expect(tray).toBeHidden();
  await expect(page.locator('.ab-item')).toHaveCount(1);
});
test('Suche findet Felder aus allen Themen', async ({ page }) => {
  await signInWithDocument(page);
  await page.getByRole('button', { name: 'Üben' }).click();
  await page.getByLabel('Felder suchen').fill('tabelle');
  await expect(
    page
      .getByRole('dialog', { name: 'Üben' })
      .getByRole('button', { name: 'Tabelle', exact: true }),
  ).toBeVisible();
});
test('Esc schließt die Auswahl, ohne die Feldauswahl aufzuheben', async ({ page }) => {
  await signInWithDocument(page);
  await insertField(page); // Form, ist danach ausgewählt
  await page.getByRole('button', { name: 'Gestalten' }).click();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog', { name: 'Gestalten' })).toBeHidden();
  await expect(page.locator('.editor')).toHaveAttribute('data-selection', '1');
  await expect(page.getByRole('button', { name: 'Gestalten' })).toBeFocused();
});
test('aus der Auswahl aufs Blatt ziehen', async ({ page }) => {
  /* dragTo von Kachel „Text“ auf .ab-sheet; 1 Feld; Auswahl zu */
});
test('Bilder → Hochladen öffnet den Dialog auf dem Reiter Hochladen', async ({ page }) => {
  /* role=tab "Hochladen" aria-selected=true */
});
```

- [ ] **Step 2: Tests laufen lassen** → FAIL (kein Federmäppchen).
- [ ] **Step 3: Umsetzen** – `uiStore.ts`, `PencilCase.tsx`, Einbau in `EditorView` (Toolbar-Import und `<Toolbar>` raus; linke Spalte enthält vorerst nur noch nichts → entfernen; `PagePanel`/`LayerPanel` stecken im Seiten-Platzhalter), `ImageUploadDialog` `initialTab`. CSS: weiße, schwebende Leiste unten mittig, Themenknöpfe mit Symbol in Themenfarbe, offenes Thema als Fläche in Themenfarbe mit weißer Schrift nur, wenn der Kontrast ≥ 4,5 : 1 ist – sonst dunkle Schrift auf `--theme-<id>-soft`; Kacheln in `--theme-<id>-soft`.
- [ ] **Step 4: Helfer migrieren** – `insertTool(page, label)` und `insertFromToolbar(page, label, variant?)`: Federmäppchen-Knopf „Schreiben“ öffnen, `Felder suchen` mit `label` füllen, Kachel mit exaktem Namen klicken, Katalog-Dialog wie bisher bedienen. Mobile-Reiter-Logik („Felder“) entfernen. Specs, die `.toolbar` direkt ansprechen (3 Stellen), auf die Helfer umstellen.
- [ ] **Step 5: Tests laufen lassen** – neue Tests PASS; dann alle Specs auf desktop-chromium → PASS (Fehlschläge durch alte Selektoren hier beheben).
- [ ] **Step 6: Commit** – `git commit -m "Oberfläche: Federmäppchen ersetzt die Feldliste"`

---

### Task 4: Kopfzeile, ☰-Menü, Ecken unten

**Files:**

- Create: `apps/web/src/components/editor/EditorHeader.tsx`, `MainMenu.tsx`, `CollabMenu.tsx`, `CanvasCorners.tsx`
- Modify: `apps/web/src/views/EditorView.tsx`, `apps/web/src/App.tsx` (App-Kopf auf `screen === 'editor'` nicht zeigen), CSS
- Delete: `apps/web/src/components/MenuBar.tsx`, `apps/web/src/components/CollabBar.tsx`
- Modify: `e2e/helpers.ts` (neu `runCommand`), Specs mit Menü-Zugriffen
- Test: `e2e/oberflaeche.spec.ts`

**Interfaces:**

- Consumes: `MAIN_MENU_GROUPS` (Task 2), `COMMAND_GROUP_LABEL`, `commandsByGroup`, `readCommandContext`, `formatShortcut`.
- Produces (DOM): `<header class="editor-header">` mit Knopf „Zur Übersicht“ (Logo „ab“ Koralle + „gen“ Mint),
  Eingabe „Titel“, Status `data-testid="save-state"` (Texte wie heute), „Rückgängig“, „Wiederholen“,
  Platz für „Prüfen“ (Task 8), Knopf „Gemeinsam bearbeiten“ (öffnet Popover mit der heutigen Checkbox
  „Gemeinsam bearbeiten“, „Mein Name“, Status, Liste; bei aktiver Sitzung zeigt der Knopf die
  Anfangsbuchstaben der Beteiligten als Kreise), „Teilen“, „Drucken“ (`.primary`), Knopf „Menü“
  (`aria-haspopup="menu"`). Menü: je Gruppe eine Überschrift, Einträge `role="menuitem"` mit
  Befehlsname und Tastenkürzel; schließt per Esc, Klick außerhalb und nach Ausführen.
- Ecken: links `role="group" aria-label="Hilfen"` mit Umschaltern (`aria-pressed`) „Einrasten“
  (`data-testid="snap-state"`), „An Lineatur einrasten“, „Raster“, „Layoutlinien“ (je über den
  vorhandenen Befehl `view.toggle*`); rechts „Verkleinern“, Zoom (`data-testid="zoom"`),
  „Vergrößern“, „Seite einpassen“ und die Seitenanzeige (Task 7 ergänzt Blättern).
- `e2e/helpers.ts`: `export async function runCommand(page: Page, label: string): Promise<void>` –
  öffnet „Menü“ und klickt `menuitem` mit exaktem Namen.

- [ ] **Step 1: Failing tests schreiben**

```ts
test('eine Kopfzeile: kein App-Kopf, keine Menüleiste im Editor', async ({ page }) => {
  await signInWithDocument(page);
  await expect(page.locator('.app-header')).toHaveCount(0);
  await expect(page.locator('.menubar')).toHaveCount(0);
  await expect(page.locator('.editor-header')).toHaveCount(1);
});
test('☰-Menü enthält alle Gruppen außer Einfügen und führt Befehle aus', async ({ page }) => {
  await signInWithDocument(page);
  await page.getByRole('button', { name: 'Menü' }).click();
  for (const heading of [
    'Datei',
    'Bearbeiten',
    'Anordnen',
    'Ausrichten und verteilen',
    'Ansicht',
    'Hilfe',
  ])
    await expect(page.getByRole('menu').getByText(heading, { exact: true })).toBeVisible();
  await page.getByRole('menuitem', { name: /Tastenkürzel anzeigen/ }).click();
  await expect(page.getByRole('dialog', { name: /Tastenkürzel/ })).toBeVisible();
});
test('Logo führt zur Übersicht', async ({ page }) => {
  /* Klick „Zur Übersicht“ → heading „Meine Arbeitsblätter“ */
});
test('Einrasten-Umschalter unten links', async ({ page }) => {
  /* aria-pressed wechselt; Strg+… nicht nötig */
});
test('Gemeinsam bearbeiten sitzt in der Kopfzeile', async ({ page }) => {
  /* Knopf → Popover → Checkbox sichtbar */
});
```

(Die Überschriften kommen aus `COMMAND_GROUP_LABEL`; Labels vorher dort nachsehen und exakt übernehmen.)

- [ ] **Step 2: Tests laufen lassen** → FAIL.
- [ ] **Step 3: Umsetzen** – Komponenten, Einbau, App-Kopf ausblenden. `EditorView` verliert `.editor-top`, `MenuBar`, `.canvas-controls`, `.mobile-panel-tabs` und `CollabBar`.
- [ ] **Step 4: Helfer/Specs migrieren** – Zugriffe auf `getByRole('button', { name: 'Einfügen'|'Datei'|'Ansicht'|… })` + `menuitem` auf `runCommand` umstellen; Einfügen-Menü-Zugriffe auf `insertTool`; „Gemeinsam bearbeiten“-Checkbox erst über den Kopfzeilen-Knopf öffnen.
- [ ] **Step 5: Tests laufen lassen** – neue Tests PASS; alle Specs desktop-chromium PASS.
- [ ] **Step 6: Commit** – `git commit -m "Oberfläche: eine Kopfzeile mit Menü, Hilfen und Zoom in den Ecken"`

---

### Task 5: Seitenleiste „Alle Einstellungen“

**Files:**

- Create: `apps/web/src/components/editor/SettingsDrawer.tsx`
- Modify: `apps/web/src/views/EditorView.tsx` (rechte Spalte raus), `apps/web/src/components/PropertiesPanel.tsx` (ohne Auswahl nichts rendern – `DocumentProperties` zieht in Task 7 ins Seiten-Panel; `TextTools` bleibt vorerst hier und zieht in Task 6 in die Karte), CSS
- Modify: `e2e/helpers.ts` (neu `settings`), alle Specs mit `.properties`
- Test: `e2e/oberflaeche.spec.ts`

**Interfaces:**

- Consumes: `useUiStore.settingsOpen/setSettingsOpen` (Task 3).
- Produces: `<aside aria-label="Alle Einstellungen" class="settings-drawer">` rechts, darin
  unverändert `<PropertiesPanel>` (Klasse `.properties` bleibt) und Knopf „Einstellungen schließen“.
  Offen bleibt sie über Auswahlwechsel hinweg, bis man sie schließt; ohne Auswahl ist sie
  ausgeblendet (Zustand bleibt erhalten). Bis Task 6 öffnet sie ein vorläufiger Knopf
  „Alle Einstellungen …“ in der Kopfzeile, der nur bei Auswahl sichtbar ist (Task 6 verlegt ihn in die Karte).
  Auf Tablets (≤ 1100 px) liegt die Leiste über dem Blatt.
- `e2e/helpers.ts`: `export async function settings(page: Page): Promise<Locator>` – öffnet die
  Leiste über „Alle Einstellungen …“, falls `.properties` nicht sichtbar ist, und gibt
  `page.locator('.properties')` zurück. `readShape`, `setShape`, `expectValue` benutzen sie.

- [ ] **Step 1: Failing tests schreiben**

```ts
test('Alle Einstellungen bleibt beim Auswahlwechsel offen und ist ohne Auswahl weg', async ({
  page,
}) => {
  await openDocumentWithItems(page, 2);
  await page.locator('.ab-item').first().click();
  await page.getByRole('button', { name: 'Alle Einstellungen …' }).click();
  const drawer = page.getByRole('complementary', { name: 'Alle Einstellungen' });
  await expect(drawer.getByLabel('X in mm')).toBeVisible();
  await page.locator('.ab-item').nth(1).click();
  await expect(drawer).toBeVisible();
  await page.keyboard.press('Escape'); // Auswahl aufheben
  await expect(drawer).toBeHidden();
});
test('ohne Auswahl keine technischen Blattwerte rechts', async ({ page }) => {
  await signInWithDocument(page);
  await expect(page.getByText('Seed', { exact: true })).toHaveCount(0);
});
```

- [ ] **Step 2: Tests laufen lassen** → FAIL.
- [ ] **Step 3: Umsetzen.**
- [ ] **Step 4: Helfer/Specs migrieren** – jede direkte Verwendung von `page.locator('.properties')` in Specs (≈ 60) durch `await settings(page)` ersetzen (mechanisch; vorher `grep -n "locator('.properties')" e2e/*.ts`).
- [ ] **Step 5: Tests laufen lassen** – neue PASS; alle Specs desktop-chromium PASS.
- [ ] **Step 6: Commit** – `git commit -m "Oberfläche: Seitenleiste „Alle Einstellungen“"`

---

### Task 6: Karte am Feld

**Files:**

- Create: `apps/web/src/components/editor/FieldCard.tsx`, `apps/web/src/components/editor/cardQuick.tsx`
- Modify: `apps/web/src/views/EditorView.tsx`, `apps/web/src/components/SelectionOverlay.tsx` (Hülle bekommt `data-testid="selection-hull"`, falls noch kein stabiler Selektor existiert), `PropertiesPanel.tsx` (Textwerkzeuge raus), CSS
- Test: `e2e/oberflaeche.spec.ts`

**Interfaces:**

- Consumes: `placeCard` (Task 2); `useUiStore.setSettingsOpen` (Task 5); Befehle aus `commands.ts` über `readCommandContext` (`edit.duplicate`, `arrange.forward`, `arrange.backward`, `edit.lock`, `edit.delete`, `task.reroll`, `align.*`, `arrange.group`, `arrange.ungroup`); `TextTools` (lazy, wie im Panel); `ITEM_TYPE_LABEL`; Thema je Feldtyp aus `palette.tsx` (neu: `export function themeOf(type: ItemType): ThemeId`, Bild → `bilder`, Gruppe gemischt → kein Punkt).
- Produces: `<section aria-label="Feld-Karte" class="field-card">`, fest positioniert in der
  Zeichenfläche per `placeCard(hülle.getBoundingClientRect(), zeichenfläche.getBoundingClientRect(), kartengröße)`;
  neu berechnet bei Auswahl, Zoom, Scrollen, Größenänderung, Ziehen-Ende. Während des Ziehens/Skalierens ausgeblendet.

Inhalt:

- **Ein Feld:** Kopf (Punkt in Themenfarbe + Feldtyp); Schnellbereich je Typ aus `cardQuick.tsx`:
  Übungen (`task`, `wordSearch`, `letterCloud`) „Neu würfeln“; Bild „Bild bearbeiten …“ (öffnet
  `useImageEditStore`); Text/Sprechblase/Lineatur: nichts zusätzlich (Schrift steckt in
  „Alle Einstellungen“ bzw. Textleiste); alle anderen: nichts. Aktionsreihe mit Symbolknöpfen
  „Duplizieren“, „Nach vorne“, „Nach hinten“, „Sperren“, „Löschen“; darunter „Alle Einstellungen …“.
- **Gesperrt:** nur „Entsperren“ und „Alle Einstellungen …“.
- **Mehrere Felder:** Kopf „N Felder“; Knöpfe „Links ausrichten“, „Waagerecht zentrieren“,
  „Rechts ausrichten“, „Oben ausrichten“, „Senkrecht zentrieren“, „Unten ausrichten“,
  „Waagerecht verteilen“, „Senkrecht verteilen“, „Größe angleichen“, „Gruppieren“ bzw.
  „Gruppierung aufheben“, „Löschen“, „Alle Einstellungen …“ (gesperrt/nicht verfügbar → `disabled` wie `command.enabled`).
- **Beim Schreiben im Textfeld:** statt der Karte die Textleiste (`TextTools`) an derselben Stelle,
  `aria-label="Textleiste"`.
- Keine Auswahl: keine Karte. Esc bei Fokus in der Karte hebt die Auswahl auf und setzt den Fokus
  auf die Zeichenfläche; Tastenkürzel (Strg+Z …) wirken weiter (die Karte fängt keine Tasten ab).
- Unter 800 px: Karte als Leiste am unteren Rand (CSS), über dem Federmäppchen.

- [ ] **Step 1: Failing tests schreiben**

```ts
test('Karte erscheint neben dem Feld und verdeckt es nicht', async ({ page }) => {
  await signInWithDocument(page);
  await insertField(page);
  const card = page.getByRole('region', { name: 'Feld-Karte' });
  const hull = await page.getByTestId('selection-hull').boundingBox();
  const box = await card.boundingBox();
  expect(
    box!.x >= hull!.x + hull!.width ||
      box!.x + box!.width <= hull!.x ||
      box!.y >= hull!.y + hull!.height ||
      box!.y + box!.height <= hull!.y,
  ).toBe(true);
});
test('Karte: Duplizieren, Löschen, Rückgängig per Tastatur', async ({ page }) => {
  await signInWithDocument(page);
  await insertField(page);
  await page
    .getByRole('region', { name: 'Feld-Karte' })
    .getByRole('button', { name: 'Duplizieren' })
    .click();
  await expect(page.locator('.ab-item')).toHaveCount(2);
  await page.keyboard.press('ControlOrMeta+z');
  await expect(page.locator('.ab-item')).toHaveCount(1);
});
test('Feld am rechten Rand: Karte weicht nach links aus', async ({ page }) => {
  /* Feld per setShape an x=180, Breite 25; Karte links der Hülle */
});
test('gesperrtes Feld: nur Entsperren und Alle Einstellungen', async ({ page }) => {
  /* Form einfügen, Karte „Sperren“; danach Karte hat Knöpfe exakt ['Entsperren', 'Alle Einstellungen …'] */
});
test('mehrere Felder: Ausrichten über die Karte', async ({ page }) => {
  /* openDocumentWithItems(2), Strg+A, „Links ausrichten“ → beide X gleich (über settings + Auswahl je Feld) */
});
test('Aufgabe: Neu würfeln in der Karte', async ({ page }) => {
  /* Aufgabe einfügen, Text der Aufgabe merken, Neu würfeln → anderer Text */
});
test('beim Schreiben zeigt die Karte die Textleiste', async ({ page }) => {
  /* Text einfügen, Doppelklick → region/toolbar „Textleiste“ mit Knopf „Fett“ */
});
```

(Namen der Knöpfe in `TextTools` vorher nachsehen und exakt verwenden.)

- [ ] **Step 2: Tests laufen lassen** → FAIL.
- [ ] **Step 3: Umsetzen**; vorläufigen Kopfzeilen-Knopf „Alle Einstellungen …“ aus Task 5 entfernen, `settings()`-Helfer klickt nun den Knopf in der Karte.
- [ ] **Step 4: Tests laufen lassen** – neue PASS; alle Specs desktop-chromium PASS.
- [ ] **Step 5: Commit** – `git commit -m "Oberfläche: Karte am Feld"`

---

### Task 7: Thema „Seiten“ – anheftbar, Seitenanzeige unten rechts

**Files:**

- Create: `apps/web/src/components/editor/PagesPanel.tsx`
- Modify: `apps/web/src/components/editor/PencilCase.tsx` (Seiten öffnet `PagesPanel` statt Kacheln), `CanvasCorners.tsx` (Seitenanzeige mit Blättern), `PagePanel.tsx`/`LayerPanel.tsx` (nur Stil/Überschriften, Verhalten bleibt), `PropertiesPanel.tsx` (`DocumentProperties` raus → hierher), CSS (Tablet: angeheftet = Überlagerung)
- Test: `e2e/oberflaeche.spec.ts`

**Interfaces:**

- Consumes: `useUiStore.pagesPinned/setPagesPinned`; Befehle `file.pageSetup`, `file.frame`, `task.rerollSheet` über `readCommandContext` (Kontext aus `EditorView` durchreichen).
- Produces: `PagesPanel` mit Abschnitten in dieser Reihenfolge: **Seiten** (Liste, „Seite hinzufügen“,
  „Seite löschen“), **Ebenen** (`LayerPanel`), **Blatt** (Format/Ränder als Kurzinfo, Knöpfe
  „Seiteneinrichtung …“, „Seitenrahmen …“, „Blatt neu würfeln“; Seed nur hier als kleine Info),
  **Hinweis zur Seite**, **Layoutlinien**, **Niveau-Vorschau**. Kopf mit Umschalter „Anheften“
  (`aria-pressed`). Nicht angeheftet: verhält sich wie eine Auswahl (Esc/außen schließt).
  Angeheftet: `<aside aria-label="Seiten">` links neben dem Blatt, bleibt offen, Klicks aufs Blatt
  schließen es nicht; Zustand bleibt in `localStorage` (`abgen.ui`) erhalten.
- Seitenanzeige unten rechts: Text „Seite 1 / 2“, Knöpfe „Vorige Seite“, „Nächste Seite“ (`setPage`).

- [ ] **Step 1: Failing tests schreiben**

```ts
test('Seiten anheften: Ebenen bleiben sichtbar, während man ein Feld wählt', async ({ page }) => {
  await openDocumentWithItems(page, 2);
  await page.getByRole('button', { name: 'Seiten' }).click();
  await page.getByRole('button', { name: 'Anheften' }).click();
  await page.locator('.ab-item').first().click();
  await expect(
    page.getByRole('complementary', { name: 'Seiten' }).getByRole('heading', { name: 'Ebenen' }),
  ).toBeVisible();
});
test('Seite hinzufügen im Seiten-Panel, Blättern unten rechts', async ({ page }) => {
  await signInWithDocument(page);
  await page.getByRole('button', { name: 'Seiten' }).click();
  await page.getByRole('button', { name: 'Seite hinzufügen' }).click();
  await expect(page.getByText('Seite 2 / 2')).toBeVisible();
  await page.getByRole('button', { name: 'Vorige Seite' }).click();
  await expect(page.getByText('Seite 1 / 2')).toBeVisible();
});
test('Seiteneinrichtung und Seitenrahmen sind im Seiten-Panel erreichbar', async ({ page }) => {
  /* je Dialog sichtbar */
});
```

- [ ] **Step 2: Tests laufen lassen** → FAIL.
- [ ] **Step 3: Umsetzen.** Bestehende Specs mit „Seite hinzufügen“, „Niveau-Vorschau“, „Hinweis für Lehrkräfte“, `.layer…` vorher das Seiten-Panel öffnen lassen (Helfer `openPages(page)` in `helpers.ts`).
- [ ] **Step 4: Tests laufen lassen** – neue PASS; alle Specs desktop-chromium und android-tablet PASS.
- [ ] **Step 5: Commit** – `git commit -m "Oberfläche: Seiten-Panel zum Anheften, Blättern unten rechts"`

---

### Task 8: „✓ Prüfen“ – Rechtschreibung für das ganze Blatt

**Files:**

- Create: `apps/web/src/text/documentSpellcheck.ts`, `apps/web/src/text/documentSpellcheck.test.ts`, `apps/web/src/components/editor/SpellcheckList.tsx`
- Modify: `apps/web/src/components/SpellcheckPanel.tsx` (`itemText`/`hasText` von dort importieren; Panel bleibt in „Alle Einstellungen“), `EditorHeader.tsx` (Knopf „Prüfen“), `EditorView.tsx` (Wörterbuch beim Öffnen laden), CSS
- Test: `e2e/oberflaeche.spec.ts`

**Interfaces:**

- Consumes: `unknownWords` (`text/spellcheck.ts`), `useSpellStore` (`checker`, `personal`, `load`, `addWord`), `replaceWord(itemId, word, replacement)` (`state/actions.ts`), `useSelectionStore.setPage/select`.
- Produces:
  ```ts
  export function itemText(item: Item): string; // umgezogen, unverändert
  export function hasText(item: Item): boolean; // umgezogen, unverändert
  export interface Finding {
    word: string;
    pageIndex: number;
    itemId: string;
    count: number;
  }
  export function documentFindings(
    document: AbDocument,
    checker: Pick<Speller, 'correct'>,
    personal: ReadonlySet<string>,
  ): Finding[];
  export function useDocumentFindings(): { findings: Finding[]; ready: boolean }; // in SpellcheckList.tsx oder eigener Hook-Datei
  ```
  `documentFindings`: ein Eintrag je (Feld, Wort), `count` = Vorkommen im Feld; Reihenfolge nach
  Seite, dann Feldreihenfolge auf der Seite, dann erstes Vorkommen; nur Felder mit `hasText`;
  persönliche Wörter zählen nicht. `useDocumentFindings` rechnet erst 700 ms nach der letzten
  Dokumentänderung neu (wie `TYPING_PAUSE_MS`), sonst sofort beim Laden des Wörterbuchs.
- DOM: Knopf „Prüfen“ in der Kopfzeile; zugänglicher Name „Prüfen, N Funde“ (bei 0: „Prüfen, keine Funde“;
  ohne Wörterbuch: „Prüfen“), sichtbares Abzeichen mit N bei N > 0. Klick öffnet
  `role="dialog" aria-label="Prüfen"`: je Fund Wort, „Seite S“, Feldtyp, Vorschläge als Knöpfe
  (ersetzen per `replaceWord`), „ins Wörterbuch“; Klick aufs Wort wechselt Seite und wählt das Feld.
  Unten Knopf „Silbentrennung korrigieren …“ (Befehl `edit.syllables`; ohne Auswahl deaktiviert mit Hinweis „Erst ein Textfeld wählen“).

- [ ] **Step 1: Failing unit tests schreiben** (`documentSpellcheck.test.ts`, mit Fake-Checker `correct: (w) => !['Fehlr', 'Tipfehler'].includes(w)`):

```ts
it('findet Fehler auf allen Seiten, in Text, Sprechblase und Tabellenzellen', () => {
  // Dokument: Seite 1 Text „Ein Fehlr hier“, Seite 2 Tabelle mit Zelle „Tipfehler“, Seite 2 Bubble „Fehlr Fehlr“
  expect(documentFindings(doc, checker, new Set())).toEqual([
    { word: 'Fehlr', pageIndex: 0, itemId: 't1', count: 1 },
    { word: 'Tipfehler', pageIndex: 1, itemId: 'tab', count: 1 },
    { word: 'Fehlr', pageIndex: 1, itemId: 'b1', count: 2 },
  ]);
});
it('ignoriert persönliche Wörter und Felder ohne Text', () => {
  expect(documentFindings(doc, checker, new Set(['Fehlr', 'Tipfehler']))).toEqual([]);
});
```

(Dokumente mit `createDocument` und den Fabriken aus `state/factories.ts` bauen.)

- [ ] **Step 2: Tests laufen lassen** → FAIL.
- [ ] **Step 3: `documentSpellcheck.ts` umsetzen** → Unit PASS.
- [ ] **Step 4: Failing E2E schreiben**

```ts
test('Prüfen zählt Fehler im ganzen Blatt und springt zum Feld', async ({ page }) => {
  // Dokument per createDocumentViaApi: Seite 1 Text „Hallo Welt“, Seite 2 Text „Ein Fehlr“
  await expect(page.getByRole('button', { name: 'Prüfen, 1 Fund' })).toBeVisible({
    timeout: 15000,
  });
  await page.getByRole('button', { name: /^Prüfen/ }).click();
  await page.getByRole('dialog', { name: 'Prüfen' }).getByRole('button', { name: 'Fehlr' }).click();
  await expect(page.getByText('Seite 2 / 2')).toBeVisible();
  await expect(page.locator('.editor')).toHaveAttribute('data-selection', '1');
});
test('Vorschlag übernehmen entfernt den Fund', async ({ page }) => {
  /* „Fehler“ klicken → „Prüfen, keine Funde“ */
});
```

(Singular/Plural: „1 Fund“, „N Funde“.)

- [ ] **Step 5: E2E laufen lassen** → FAIL; **Step 6: UI umsetzen** → PASS; alle Specs desktop-chromium PASS.
- [ ] **Step 7: Commit** – `git commit -m "Oberfläche: Prüfen über das ganze Blatt"`

---

### Task 9: Übersicht und alle anderen Seiten im neuen Stil

**Files:**

- Modify: `apps/web/src/App.tsx` (App-Kopf: Logo-Schriftzug statt Buch-Symbol + „Arbeitsblatt-Editor“, Navigation als Pillen), `apps/web/src/views/DocumentListView.tsx` (Banner `.workspace-intro` entfernen; freundlicher Kopf „Meine Arbeitsblätter“ mit den Aktionen; Karten mit Vorschaubild), `styles.css`/`workspace.css` (Übersicht, Schriften, Konten, Anmeldung, Dialoge, Bildeditor, Handy-Seite, Tafelbild-Steuerung, Teilen-Ansicht, Druckdialog); nicht mehr benutzte Regeln (`.menubar`, `.toolbar`, `.tool-list`, `.panel-left`, `.panel-right`, `.mobile-panel-tabs`, `.canvas-controls`, `.collab-bar`, `.editor-top`, `.workspace-intro`) löschen
- Test: `e2e/oberflaeche.spec.ts`

**Interfaces:** keine neuen; Rollen/Namen der vorhandenen Bedienelemente bleiben (Tests in `dokumente`, `konten`, `mvp` greifen darauf zu).

- [ ] **Step 1: Failing test schreiben**

```ts
test('Übersicht ohne großes Banner, Aktionen im Kopf', async ({ page }) => {
  await signIn(page);
  await expect(page.locator('.workspace-intro')).toHaveCount(0);
  await expect(page.getByRole('heading', { name: 'Meine Arbeitsblätter' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Neues Arbeitsblatt' })).toHaveCSS(
    'background-color',
    'rgb(239, 111, 108)',
  );
});
test('keine alten Oberflächenreste im Stylesheet', async ({ page }) => {
  await signIn(page);
  const selectors = await page.evaluate(() =>
    [...document.styleSheets].flatMap((s) => {
      try {
        return [...s.cssRules].map((r) => (r as CSSStyleRule).selectorText ?? '');
      } catch {
        return [];
      }
    }),
  );
  for (const old of ['.menubar', '.tool-list', '.mobile-panel-tabs', '.workspace-intro'])
    expect(
      selectors.some((s) => s.includes(old)),
      old,
    ).toBe(false);
});
```

- [ ] **Step 2: Test laufen lassen** → FAIL.
- [ ] **Step 3: Umsetzen**; jede Ansicht einmal im Browser ansehen (hell und dunkel, 1280 px und 1024 px Breite) und Screenshots in den Scratchpad legen.
- [ ] **Step 4: Tests laufen lassen** – neue PASS; alle Specs desktop-chromium PASS.
- [ ] **Step 5: Commit** – `git commit -m "Oberfläche: Übersicht und weitere Seiten im neuen Stil"`

---

### Task 10: Zuletzt benutzte Bilder

**Files:**

- Modify: `apps/web/src/palette/palette.tsx` (`recentImages(document: AbDocument, limit = 8): PaletteEntry[]`), `palette.test.ts`, `PencilCase.tsx` (Abschnitt „Zuletzt benutzt“ im Thema Bilder), `apps/web/src/state/actions.ts` falls nötig (`insertAssetImage(assetId: string): void` – Bildfeld mit vorhandenem Asset in die Blattmitte, Seitenverhältnis aus dem Asset)
- Test: `palette.test.ts`, `e2e/oberflaeche.spec.ts`

**Interfaces:**

- `recentImages`: Bilder aus `document.assets`, die von einem Bildfeld benutzt werden, neueste
  zuerst nach Reihenfolge des letzten Vorkommens (Seiten von hinten, Felder von hinten), ohne
  Doppelte, höchstens `limit`; Aktion `{ kind: 'recentImage', assetId }`, Label = Asset-Name.

- [ ] **Step 1: Failing tests** – Unit: Dokument mit drei Bildfeldern (zwei mit demselben Asset) → zwei Einträge, zuletzt eingefügtes zuerst. E2E: Bild hochladen (`uploadTestImage`), Bilder öffnen → Abschnitt „Zuletzt benutzt“ hat eine Kachel mit dem Bildnamen; Klick → 2 Bildfelder.
- [ ] **Step 2: laufen lassen** → FAIL. **Step 3: umsetzen.** **Step 4:** → PASS.
- [ ] **Step 5: Commit** – `git commit -m "Oberfläche: zuletzt benutzte Bilder"`

---

### Task 11: Vorlage als neue Seiten einfügen

**Files:**

- Modify: `apps/server/src/routes/templates.ts` (neu `GET /api/templates/:id` → `{ template: { id, title, document } }`, nur für Berechtigte wie die Liste), `apps/server/src/templates.test.ts` (oder die vorhandene Testdatei der Vorlagen-Routen)
- Modify: `apps/web/src/api/client.ts` (`template(id)`), `apps/web/src/state/documentActions.ts` (`insertTemplatePages`), Test in `apps/web/src/state/actions.test.ts`
- Create: `apps/web/src/components/editor/TemplatePicker.tsx` (Auswahl aus `api.templates()`, gleiche Karten wie `TemplateGallery`)
- Modify: `palette.tsx` (Eintrag „Vorlage einfügen“ unter Üben → Fertige Bausteine, Aktion `template`)

**Interfaces:**

- `export function insertTemplatePages(template: AbDocument, afterPageIndex: number): void` – fügt
  alle Seiten der Vorlage hinter `afterPageIndex` ein, mit neuen IDs für Seiten und Felder
  (`cloneWithNewIds` o. ä.), übernimmt fehlende Assets und Rahmen der Vorlage (bestehende gleichnamige
  IDs nicht überschreiben), ein Rückgängig-Schritt „Vorlage einfügen“, danach Seite = erste eingefügte.

- [ ] **Step 1: Failing tests** – Server: `GET /api/templates/:id` liefert das Dokument für den Besitzer, 404 für Fremde/unbekannt. Web-Unit: Dokument mit 2 Seiten + Vorlage mit 1 Seite, `insertTemplatePages(v, 0)` → 3 Seiten, neue Seite an Index 1, keine ID doppelt, Assets übernommen, ein `undo` stellt 2 Seiten her. E2E: als Vorlage speichern (`runCommand('Als Vorlage speichern …')`), neues Blatt, Üben → „Vorlage einfügen“ → Vorlage wählen → „Seite 2 / 2“.
- [ ] **Step 2: laufen lassen** → FAIL. **Step 3: umsetzen.** **Step 4:** → PASS.
- [ ] **Step 5: Commit** – `git commit -m "Oberfläche: Vorlage als neue Seiten einfügen"`

---

### Task 12: Tablets, Dunkelmodus, Doku, ganze Testsuite

**Files:**

- Modify: CSS (Tablet ≤ 1100 px, Smartphone < 800 px, Dunkelmodus-Feinschliff), `CHANGELOG.md` (Abschnitt „Neue Oberfläche“), `PLATFORM.md` falls Bedienung beschrieben, `apps/web/src/components/HelpDialog.tsx` (Texte, die Menüleiste/Felderliste erwähnen)
- Test: `e2e/oberflaeche.spec.ts`

- [ ] **Step 1: Failing tests schreiben**

```ts
test('Kontrast: Text auf Kacheln und im offenen Thema erfüllt WCAG AA', async ({ page }) => {
  // für jedes Thema: Kachel-Text- und Hintergrundfarbe auslesen, Kontrast berechnen (Hilfsfunktion im Test), ≥ 4.5
});
test.describe('dunkel', () => {
  test.use({ colorScheme: 'dark' });
  test('Dunkelmodus: warmer dunkler Hintergrund, Blatt bleibt weiß', async ({ page }) => {
    await signInWithDocument(page);
    expect(await page.evaluate(() => getComputedStyle(document.body).backgroundColor)).toBe(
      'rgb(31, 27, 34)',
    );
    await expect(page.locator('.ab-sheet').first()).toHaveCSS(
      'background-color',
      'rgb(255, 255, 255)',
    );
  });
});
```

- [ ] **Step 2: laufen lassen** → FAIL oder PASS (bei PASS als bestätigt notieren). **Step 3: umsetzen.**
- [ ] **Step 4: Ganze Suite** – `pnpm test`, `pnpm typecheck && pnpm lint && pnpm format:check`,
      `pnpm exec playwright test --project=desktop-chromium --project=android-tablet`,
      `pnpm exec playwright test --project=ipad --workers=2` (iPad läuft hier mit 8 parallelen
      WebKit-Instanzen zu langsam, siehe Bildbearbeitung) → alles grün.
- [ ] **Step 5: Commit** – `git commit -m "Oberfläche: Tablets, Dunkelmodus, Doku"`
