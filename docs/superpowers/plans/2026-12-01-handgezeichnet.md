# Handgezeichneter Stil – Bauplan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Bei `setup.handDrawn` werden Rahmen, Kästchen und Formen aller Felder und des Seitenrahmens als krumme Vektorlinien (rough.js) gezeichnet; Lineatur, Schrift, Bilder, QR und Abgelesenes bleiben exakt.

**Architecture:** Ein Overlay-Baustein `RoughOverlay` in `@abgen/render` wird von `FieldContent` und `PageFrameView` als letztes Kind in den (positionierten) Feldkasten gesetzt. Nach dem Layout sammelt er die sichtbaren CSS-Rahmen (Lage über die `offset*`-Kette, unabhängig von Zoom und Drehung) und die SVG-Striche im Feld, blendet die Originale per Attribut + CSS aus und zeichnet krumme Pfade – HTML-Rahmen in einem eigenen Overlay-SVG mit `viewBox` in mm, SVG-Striche als Geschwister im selben SVG. Gerechnet wird immer in mm, damit das Wackeln unabhängig von Feldgröße und Zoom ist. Ein Zähler offener Durchgänge (`roughSettled()`) lässt die Druckansicht erst danach „fertig“ melden.

**Tech Stack:** React 19, TypeScript, rough.js 4.6 (MIT), Vitest (jsdom), Playwright.

**Spec:** `docs/superpowers/specs/2026-12-01-handgezeichnet-design.md`

## Global Constraints

- Stil aus → Darstellung exakt wie heute (kein zusätzliches DOM: `RoughOverlay` rendert `null`).
- PDF: Linien als Vektoren; Referenzblatt mit Stil ≤ 2× Dateigröße ohne Stil.
- Lineatur, Schreiblinien der Textaufgabe, Schrift, Bilder, QR, Formel bleiben glatt (`data-ab-straight`).
- Abgelesenes bleibt exakt (`data-ab-exact`): Uhrzeiger und Minutenstriche, Zahlenstrahl-Striche/Markierungen, Diagramm-Daten (Balken, Linien, Tortenstücke), Geobrett-Gummis, Pfeile/Pfeilspitzen, Lösungsstriche.
- Gleiches Feld, gleiche Größe → identische Pfade (Startwert aus Schlüssel + Index, kein `Math.random`).
- Ein Feld in `.is-editing` bekommt keine krummen Linien.
- Rahmen aus Pseudo-Elementen (`::before/::after`) bleiben glatt (Ruling im Plan: nicht messbar).
- Keine Daten nach außen; nie pushen; Commits auf Zweig `handgezeichnet`.
- Texte für Nutzer auf Deutsch.

## Review Focus

1. **Tabellen mit `border-collapse`:** Nachbarzellen melden dieselbe Kante → genau eine krumme Linie, keine Doppelstriche. (Test: Task 1 `mergeEdges`, Task 5 E2E Tabelle zählt Pfade.)
2. **Feld im Editor gezoomt oder gedreht:** krumme Linien liegen auf den (unsichtbaren) Originalrahmen. (Task 5 E2E: Zoom 150 % und Drehung 90°, Abstand Overlay-Bounding-Box zu Feldkasten < 1 mm.)
3. **Schrift lädt nach / Auto-Höhe ändert das Feld:** Overlay folgt; im PDF stimmt die Lage. (Task 4 `roughSettled` + E2E Druckansicht.)
4. **Kleine Kästchen (Zahlenmauer bei kleiner Feldgröße, Karo 5 mm):** Wackeln bleibt ≤ 0,6 mm von der Ideallinie. (Task 1 Test Abweichung.)
5. **Stil aus nach an:** alle Overlays und generierten Pfade verschwinden, Originalrahmen wieder sichtbar. (Task 5 E2E.)

---

### Task 1: Kern – Kanten, Startwert, krumme Pfade

**Files:**

- Create: `packages/render/src/handDrawn/geometry.ts`, `packages/render/src/handDrawn/rough.ts`
- Test: `packages/render/src/handDrawn/handDrawn.test.ts`
- Modify: `packages/render/package.json` (Abhängigkeit `roughjs@^4.6.6`)

**Interfaces:**

- Produces:
  - `interface Edge { x1: number; y1: number; x2: number; y2: number; width: number; color: string; dash?: string }` (mm)
  - `type Outline = { kind: 'edge'; edge: Edge } | { kind: 'ellipse'; cx: number; cy: number; rx: number; ry: number; width: number; color: string; dash?: string } | { kind: 'poly'; points: [number, number][]; closed: boolean; width: number; color: string; dash?: string } | { kind: 'path'; d: string; width: number; color: string; dash?: string }`
  - `mergeEdges(edges: Edge[], tolerance = 0.2): Edge[]` – nur waagrecht/senkrecht; gleiche Linie (Abstand ≤ tolerance) und überlappend/berührend → vereinigt; breitere Strichstärke gewinnt.
  - `seedFor(key: string, index: number): number` – FNV-1a über `key`, plus `index`, Ergebnis 1…2³¹−1.
  - `type RoughPreset = 'normal' | 'fine'`; `presetFor(outlineCount: number): RoughPreset` – `'fine'` ab 60 Umrissen.
  - `roughPaths(outline: Outline, seed: number, preset: RoughPreset): { d: string; width: number; color: string; dash?: string }[]` – nutzt `rough.generator()` + `toPaths`, `fill` nie gesetzt. Startwerte: normal `{ roughness: 1, bowing: 0.6, maxRandomnessOffset: 0.5 }`, fine `{ roughness: 0.5, bowing: 0.3, maxRandomnessOffset: 0.25, disableMultiStroke: true }`; Kreise/Ellipsen `curveStepCount` Standard.

- [ ] **Step 1: Tests schreiben**
  - `mergeEdges`: zwei identische Kanten → 1; `(0,0)-(10,0)` + `(10,0)-(20,0)` → `(0,0)-(20,0)`; `(0,0)-(10,0)` + `(0,0.1)-(10,0.1)` → 1; `(0,0)-(10,0)` + `(0,5)-(10,5)` → 2; Breiten 0.25/0.3 → 0.3; schräge Kanten bleiben unverändert.
  - `seedFor('a', 0) === seedFor('a', 0)`, `seedFor('a',0) !== seedFor('b',0)`, `seedFor('a',0) !== seedFor('a',1)`, Ergebnis > 0.
  - `roughPaths` gleiche Eingabe → gleiches `d`; anderer Seed → anderes `d`.
  - Abweichung: Kante `(0,0)-(30,0)` normal und `(0,0)-(5,0)` fine; alle Koordinaten aus `d` (Zahlenpaare parsen) haben `|y| ≤ 0.6` bzw. `≤ 0.3`, `x` in `[-0.6, 30.6]`.
  - normal liefert 2 Striche (ein `d` mit zwei `M` oder zwei Pfade), fine genau einen `M`.
  - `presetFor(59) === 'normal'`, `presetFor(60) === 'fine'`.
- [ ] **Step 2:** `pnpm --filter @abgen/render test -- handDrawn` → FAIL (Modul fehlt).
- [ ] **Step 3:** `pnpm --filter @abgen/render add roughjs@^4.6.6`, implementieren. Werte nachjustieren, bis der Abweichungstest hält (Ruling bei Abweichung von den Startwerten).
- [ ] **Step 4:** Test → PASS; `pnpm --filter @abgen/render typecheck` (bzw. `build`) grün.
- [ ] **Step 5:** Commit `Handgezeichnet: krumme Pfade, Kanten zusammenfassen, fester Startwert`.

### Task 2: Sammeln aus dem DOM und `RoughOverlay`

**Files:**

- Create: `packages/render/src/handDrawn/collect.ts`, `packages/render/src/handDrawn/RoughOverlay.tsx`, `packages/render/src/handDrawn/settle.ts`
- Modify: `packages/render/src/fields/index.tsx` (`FieldContent` → Fragment aus bisherigem Inhalt + `<RoughOverlay>`), `packages/render/src/components/PageFrameView.tsx` (Overlay im Rahmen), `packages/render/src/styles.ts`, `packages/render/src/index.ts` (Export `roughSettled`)
- Test: `packages/render/src/handDrawn/collect.test.ts`

**Interfaces:**

- Consumes: Task 1.
- Produces:
  - `type Measure = (el: HTMLElement, root: HTMLElement) => { x: number; y: number; width: number; height: number }` (mm, relativ zu `root`); Standard `offsetMeasure` über `offsetLeft/Top`-Kette bis `root`, px → mm mit `25.4/96`.
  - `collectHtmlOutlines(root: HTMLElement, measure: Measure): { outlines: Outline[]; sources: Element[] }` – je Element mit sichtbarem Rahmen (`border-*-style` nicht `none/hidden`, Breite > 0, Farbe nicht transparent): vier Seiten als `Edge`, `border-radius` ≥ 50 % beider Achsen → `ellipse`, sonstige Rundung > 0 → überspringen (bleibt glatt). Übersprungen: Teilbäume mit `data-ab-straight`, `img`, `svg` (eigener Weg), das Overlay selbst. Gestrichelt/gepunktet → `dash` (`'1 0.8'` bzw. `'0.2 0.6'` mm).
  - `roughenSvg(svg: SVGSVGElement, key: string, startIndex: number): number` – Striche von `line/rect/circle/ellipse/polyline/polygon/path` (berechnetes `stroke` ≠ none, nicht in `data-ab-exact`/`data-ab-straight`) als Pfade mit `data-ab-rough-gen` direkt hinter dem Original (gleiches `transform`), Original bekommt `data-ab-rough`. Koordinaten werden mit `unitsPerMm` (aus `viewBox` und `getBoundingClientRect`-freier Größe `svg.clientWidth` bzw. `width.baseVal`, `preserveAspectRatio meet` → Minimum) nach mm umgerechnet, Pfade in `<g transform="scale(unitsPerMm)">`. Kanten aus `line` und ungefüllten/gefüllten `rect` werden je SVG mit `mergeEdges` zusammengefasst. Gibt die Zahl der erzeugten Umrisse zurück.
  - `clearRough(root: HTMLElement): void` – entfernt `[data-ab-rough-gen]`, `data-ab-rough`.
  - `RoughOverlay({ enabled, seedKey }: { enabled: boolean; seedKey: string })` – `enabled=false` → `null`. Sonst `<svg class="ab-rough-overlay" aria-hidden data-ab-rough-gen>`; Wurzel = `parentElement`. `useLayoutEffect`: Durchgang (clear → collect → roughen → Overlay-Pfade setzen), danach `ResizeObserver` auf Wurzel und `MutationObserver` (subtree, childList, attributes `class|style|d|x|y|width|height|points|transform`, characterData) – Einträge, die nur `[data-ab-rough-gen]`/`data-ab-rough` betreffen, ignorieren; Neuberechnung höchstens einmal je `requestAnimationFrame`. Liegt die Wurzel in `.is-editing` → nur `clearRough`. Jeder Durchgang in `performance.measure('ab-rough')`. Beim Abbau `clearRough`.
  - `settle.ts`: `beginRough(): () => void` (Zähler), `roughSettled(): Promise<void>` – löst auf, wenn der Zähler nach zwei aufeinanderfolgenden Frames 0 ist.
  - CSS: `[data-ab-rough]:not(svg *) { border-color: transparent !important; }`, `svg [data-ab-rough] { stroke: transparent !important; }`, `.ab-rough-overlay { position:absolute; inset:0; width:100%; height:100%; overflow:visible; pointer-events:none; }`. Kein Layoutwechsel (Rahmenbreite bleibt).
  - `FieldContent`: `seedKey = item.id`, `enabled = context.document.setup.handDrawn`. `PageFrameView`: `seedKey = \`frame:${frameId}:${pageIndex}\``.

- [ ] **Step 1: Tests (jsdom, Fake-`measure`)**: `collectHtmlOutlines` – Element mit `border: 1px solid` → 4 Kanten; mit `border-bottom` nur → 1; Kind von `[data-ab-straight]` → 0; `border-radius: 50%` → 1 Ellipse; `border-style: dashed` → `dash` gesetzt; `img` mit Rahmen → 0. `roughenSvg` – `<line stroke>` → Original hat `data-ab-rough`, ein `path[data-ab-rough-gen]` folgt; `<line data-ab-exact>` → unverändert; `stroke="none"` → unverändert. `clearRough` stellt den Ausgangszustand her (innerHTML-Vergleich). `RoughOverlay enabled=false` rendert nichts (`container.innerHTML` gleich wie ohne). `roughSettled` löst nach Ende aller `beginRough`-Abschlüsse auf (Fake-Timer/rAF).
- [ ] **Step 2:** FAIL bestätigen.
- [ ] **Step 3:** Implementieren. Feldkästen ohne Positionierung (Tafel-Fokus in `apps/web/src/views/BoardView.tsx`, `ExercisePreview`) bekommen `position: relative`.
- [ ] **Step 4:** `pnpm --filter @abgen/render test` komplett grün; `pnpm -r typecheck` grün.
- [ ] **Step 5:** Commit `Handgezeichnet: Rahmen und Striche im Feld krumm zeichnen`.

### Task 3: Ausnahmen markieren

**Files:**

- Modify: `packages/render/src/fields/lineature.tsx` (Wurzel `.ab-lined`), `wordProblem.tsx` (Schreiblinien `.ab-wordproblem-line`), `media.tsx` (QR), `chart.tsx` (Formel-Wurzel `data-ab-straight`; Datenbalken/-linien/Tortenstücke `data-ab-exact`, Achsen nicht), `math.tsx` (Uhr: Zeiger + Striche `data-ab-exact`, Zifferblatt-Kreis nicht; Zahlenstrahl: Striche, Markierungen, Bögen/Sprünge `data-ab-exact`, Grundlinie + Pfeilspitze der Achse nicht; Pfeilbild/Kette: Pfeile `data-ab-exact`), `advanced.tsx` (Geobrett-Gummis `data-ab-exact`, Speichen des Operatorfelds/Rechenrads nicht), `image.tsx`/`phonicsPictures.tsx` (Bildwurzel `data-ab-straight`), Lineatur in anderen Feldern (Suche nach `LinedText`/Lineatur-Hilfen).
- Test: `packages/render/src/fields/fields.test.tsx`

**Interfaces:** Consumes Task 2 Attribute `data-ab-straight` / `data-ab-exact`.

- [ ] **Step 1: Tests**: je Feldart rendern und Attribute prüfen – Lineatur-Wurzel hat `data-ab-straight`; QR-Wurzel hat es; Uhr: alle Zeiger-`line` haben `data-ab-exact`, Zifferblatt-`circle` nicht; Zahlenstrahl: Grundlinie ohne, Teilstriche mit; Diagramm: Balken-`rect` mit, Achsen ohne; Geobrett: Gummi-Elemente mit; Textaufgabe: `.ab-wordproblem-line` in `[data-ab-straight]`.
- [ ] **Step 2:** FAIL bestätigen.
- [ ] **Step 3:** Attribute setzen.
- [ ] **Step 4:** `pnpm --filter @abgen/render test` grün.
- [ ] **Step 5:** Commit `Handgezeichnet: Lineatur, Bilder und Abgelesenes bleiben exakt`.

### Task 4: Druckansicht wartet auf krumme Linien

**Files:**

- Modify: `apps/web/src/views/PrintView.tsx`
- Test: `apps/web/src/views/PrintView.test.tsx` (falls vorhanden, sonst neue Datei)

**Interfaces:** Consumes `roughSettled` (Task 2).

- [ ] **Step 1: Test**: `data-print-ready` erscheint erst, nachdem `document.fonts.ready` und `roughSettled()` aufgelöst sind (beide als steuerbare Promises gemockt; vorher nicht im DOM, danach schon).
- [ ] **Step 2:** FAIL.
- [ ] **Step 3:** State `ready`; Effekt nach dem ersten Zeichnen: `await document.fonts.ready; await roughSettled(); setReady(true)`. Ohne Stil löst `roughSettled` sofort auf.
- [ ] **Step 4:** `pnpm --filter @abgen/web test` grün.
- [ ] **Step 5:** Commit `Handgezeichnet: Druck erst nach den krummen Linien`.

### Task 5: E2E, PDF, Vorschau, Doku

**Files:**

- Create: `e2e/handgezeichnet.spec.ts`
- Modify: `apps/web/src/components/editor/ExercisePreview.tsx` (Stil des aktuellen Blatts übernehmen), `CHANGELOG.md` („### Handgezeichnet“), `docs/entscheidungen.md` („E-Handgezeichnet“), `docs/phase-2-abschluss.md` Punkt 4 (erledigt-Vermerk), Hilfe-Text falls die Einstellung dort beschrieben ist.

- [ ] **Step 1: E2E-Tests schreiben** (Blatt per Helfer mit `handDrawn: true` und Feldern: Form Rechteck, Tabelle 3×3, Zahlenmauer, Lineatur, Uhr, Zahlenstrahl, QR):
  - `Stil an: Felder haben krumme Linien, Lineatur und QR nicht` – je Form/Tabelle/Zahlenmauer `[data-ab-rough-gen] path` > 0; in Lineatur und QR 0; Originalrahmen der Tabellenzelle hat berechnete `border-color` transparent.
  - `Tabelle 3×3 ohne Doppelstriche` – Overlay-Pfade = zusammengefasste Kanten (8 Linien × 2 Striche bzw. Zahl aus `mergeEdges`), nicht 36.
  - `Uhr: Zeiger exakt, Zifferblatt krumm`.
  - `Stil aus → keine krummen Linien, Rahmen sichtbar` (umschalten in „Seite einrichten“).
  - `gleiche Linien nach Neuladen` (`d`-Attribute vergleichen) und `Ziehen eines anderen Feldes ändert sie nicht`.
  - `Zoom 150 % und Drehung 90°: Overlay deckt den Feldkasten` (Bounding-Boxen < 1 mm Abweichung, umgerechnet).
  - `Druckansicht: krumme Linien vorhanden, print-ready gesetzt`.
  - `Leistung` – volles Blatt (30 Felder), `performance.getEntriesByName('ab-rough')` max < 30 ms.
  - PDF (nur desktop-chromium, nutzt `page.pdf` auf der Druckansicht): Datei mit Stil ≤ 2× ohne Stil; enthält kein `/Subtype /Image`, das ohne Stil nicht da ist.
- [ ] **Step 2:** Pakete bauen, `$S/e2e.sh handgezeichnet` → FAIL wo Verhalten fehlt; beheben (systematic-debugging), bis grün.
- [ ] **Step 3:** ExercisePreview: `previewDocument` mit `setup.handDrawn` des aktuellen Blatts (Prop oder Store); E2E-Fall `Vorschau zeigt Stil`.
- [ ] **Step 4:** Volle Suite: `pnpm -r test`, `pnpm -r typecheck`, `pnpm lint`, E2E alle drei Projekte.
- [ ] **Step 5:** Doku, Commit `Handgezeichnet: Prüfung im Browser, Vorschau, Doku`.
